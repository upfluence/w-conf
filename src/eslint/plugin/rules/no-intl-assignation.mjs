// @ts-check

/**
 * @typedef {import('eslint').Rule.RuleModule} RuleModule
 * @typedef {import('eslint').Rule.Node} Node
 * @typedef {import('eslint').Scope.Scope} Scope
 * @typedef {import('eslint').SourceCode} SourceCode
 */

const TYPE_WRAPPERS = new Set([
  'ChainExpression',
  'TSAsExpression',
  'TSNonNullExpression',
  'TSSatisfiesExpression',
  'TSTypeAssertion'
]);
const VALUE_CONTAINERS = new Set([
  ...TYPE_WRAPPERS,
  'ArrayExpression',
  'AwaitExpression',
  'LogicalExpression',
  'ObjectExpression',
  'SpreadElement',
  'TemplateLiteral'
]);
const CLASS_FIELDS = new Set(['AccessorProperty', 'PropertyDefinition']);
const FUNCTIONS = new Set(['ArrowFunctionExpression', 'FunctionDeclaration', 'FunctionExpression']);
const CALLBACKS_RETURNING_VALUES = new Set(['flatMap', 'from', 'map', 'reduce', 'reduceRight']);
const MODULE_SCOPES = new Set(['global', 'module']);

/**
 * @param {Node} node
 * @returns {Node}
 */
const unwrapTypes = (node) => {
  let current = node;
  while (TYPE_WRAPPERS.has(current.type))
    current = /** @type {{ expression: Node }} */ (/** @type {unknown} */ (current)).expression;
  return current;
};

/**
 * @param {Node} node
 * @returns {string | undefined}
 */
const memberName = (node) => {
  if (node.type !== 'MemberExpression') return undefined;
  const { property } = node;
  if (!node.computed)
    return property.type === 'Identifier' || property.type === 'PrivateIdentifier' ? property.name : undefined;
  return property.type === 'Literal' && typeof property.value === 'string' ? property.value : undefined;
};

/**
 * @param {Node} node
 * @param {Set<string>} serviceNames
 * @returns {boolean}
 */
const isTranslation = (node, serviceNames) => {
  if (node.type !== 'CallExpression') return false;
  const callee = unwrapTypes(/** @type {Node} */ (node.callee));
  if (callee.type !== 'MemberExpression' || memberName(callee) !== 't') return false;
  const service = unwrapTypes(/** @type {Node} */ (callee.object));
  const serviceName = service.type === 'Identifier' ? service.name : memberName(service);
  return serviceName !== undefined && serviceNames.has(serviceName);
};

/**
 * @param {Node} parent
 * @param {Node} child
 * @returns {boolean}
 */
const passesValueUp = (parent, child) => {
  if (VALUE_CONTAINERS.has(parent.type)) return true;

  switch (parent.type) {
    case 'Property':
      return parent.value === child && parent.kind === 'init';
    case 'ConditionalExpression':
      return parent.test !== child;
    case 'BinaryExpression':
      return parent.operator === '+';
    case 'SequenceExpression':
      return parent.expressions.at(-1) === child;
    case 'MemberExpression':
      return parent.object === child;
    case 'CallExpression':
      return parent.callee === child;
    default:
      return false;
  }
};

/**
 * @param {Node} node
 * @returns {Node | undefined}
 */
const enclosingFunction = (node) => {
  let current = node.parent;
  while (current && !FUNCTIONS.has(current.type)) current = current.parent;
  return current ?? undefined;
};

/**
 * @param {Node} fn
 * @returns {Node | undefined}
 */
const callRunningCallback = (fn) => {
  const call = fn.parent;
  if (call?.type !== 'CallExpression' || !call.arguments.some((argument) => argument === fn)) return undefined;
  const name = memberName(unwrapTypes(/** @type {Node} */ (call.callee)));
  return name !== undefined && CALLBACKS_RETURNING_VALUES.has(name) ? call : undefined;
};

/**
 * @param {SourceCode} sourceCode
 * @param {Node} identifier
 * @returns {boolean}
 */
const isFunctionLocal = (sourceCode, identifier) => {
  if (identifier.type !== 'Identifier') return false;
  for (let scope = /** @type {Scope | null} */ (sourceCode.getScope(identifier)); scope; scope = scope.upper) {
    const variable = scope.set.get(identifier.name);
    if (variable) return !MODULE_SCOPES.has(variable.scope.variableScope.type);
  }
  return false;
};

/**
 * @param {SourceCode} sourceCode
 * @param {Node} target
 * @returns {boolean}
 */
const outlivesFunction = (sourceCode, target) => {
  let root = unwrapTypes(target);
  if (root.type !== 'MemberExpression') return false;
  while (root.type === 'MemberExpression') root = unwrapTypes(/** @type {Node} */ (root.object));
  return !isFunctionLocal(sourceCode, root);
};

/**
 * @param {SourceCode} sourceCode
 * @param {Node} value
 * @returns {Node | undefined}
 */
const findStore = (sourceCode, value) => {
  let node = value;

  while (node.parent) {
    const { parent } = node;

    if (passesValueUp(parent, node)) {
      node = parent;
      continue;
    }

    if (parent.type === 'ReturnStatement' || (parent.type === 'ArrowFunctionExpression' && parent.body === node)) {
      const fn = parent.type === 'ReturnStatement' ? enclosingFunction(parent) : parent;
      const call = fn && callRunningCallback(fn);
      if (!call) return undefined;
      node = call;
      continue;
    }

    if (parent.type === 'AssignmentExpression')
      return parent.right === node && outlivesFunction(sourceCode, /** @type {Node} */ (parent.left))
        ? parent
        : undefined;

    if (CLASS_FIELDS.has(parent.type))
      return /** @type {{ value: unknown }} */ (/** @type {unknown} */ (parent)).value === node ? parent : undefined;

    return undefined;
  }

  return undefined;
};

/**
 * @param {SourceCode} sourceCode
 * @param {Node} node
 * @returns {boolean}
 */
const isInGetter = (sourceCode, node) =>
  sourceCode
    .getAncestors(node)
    .some(
      (ancestor) => (ancestor.type === 'MethodDefinition' || ancestor.type === 'Property') && ancestor.kind === 'get'
    );

/** @type {RuleModule} */
const rule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow storing the result of `intl.t()`, which keeps its language when the locale changes',
      url: 'https://github.com/upfluence/w-conf#upfluenceno-intl-assignation'
    },
    schema: [
      {
        type: 'object',
        properties: {
          serviceNames: {
            type: 'array',
            items: { type: 'string', minLength: 1 },
            uniqueItems: true
          }
        },
        additionalProperties: false
      }
    ],
    defaultOptions: [{ serviceNames: ['intl'] }],
    messages: {
      storedTranslation:
        "This translated string is stored, so it won't follow a locale change. Store the key and translate it in a getter or in the template."
    }
  },

  create(context) {
    const { sourceCode } = context;
    const serviceNames = new Set(/** @type {{ serviceNames: string[] }} */ (context.options[0]).serviceNames);

    return {
      CallExpression(node) {
        if (!isTranslation(node, serviceNames)) return;
        const store = findStore(sourceCode, node);
        if (!store || isInGetter(sourceCode, store)) return;
        context.report({ node, messageId: 'storedTranslation' });
      }
    };
  }
};

export default rule;
