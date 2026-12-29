// @ts-check

/**
 * @typedef {import('eslint').Rule.Node} Node
 * @typedef {import('eslint').SourceCode} SourceCode
 */

const INTL_T_CALL =
  'CallExpression[callee.property.name="t"]:matches([callee.object.name="intl"], [callee.object.property.name="intl"])';
const CLASS_FIELDS = new Set(['AccessorProperty', 'PropertyDefinition']);
const FUNCTIONS = new Set(['ArrowFunctionExpression', 'FunctionDeclaration', 'FunctionExpression']);
const MAPPING_METHODS = new Set(['flatMap', 'map', 'reduce']);
const PASS_THROUGH = new Set([
  'ArrayExpression',
  'ChainExpression',
  'LogicalExpression',
  'ObjectExpression',
  'SpreadElement',
  'TemplateLiteral',
  'TSAsExpression',
  'TSNonNullExpression'
]);

/**
 * @param {SourceCode} sourceCode
 * @param {any} target
 */
const outlivesFunction = (sourceCode, target) => {
  let root = target;
  while (root.type === 'MemberExpression') root = root.object;
  if (root === target) return false;
  if (root.type === 'ThisExpression') return true;
  const reference = sourceCode.getScope(root).references.find(({ identifier }) => identifier === root);
  return reference?.resolved?.scope.type === 'module';
};

/**
 * @param {SourceCode} sourceCode
 * @param {any} node
 * @returns {boolean}
 */
const isStored = (sourceCode, node) => {
  const { parent } = node;
  const isParentStored = () => isStored(sourceCode, parent);
  /** @param {any} callback */
  const isMappedAndStored = (callback) =>
    callback?.parent.type === 'CallExpression' &&
    callback.parent.arguments[0] === callback &&
    MAPPING_METHODS.has(callback.parent.callee.property?.name) &&
    isStored(sourceCode, callback.parent);

  if (PASS_THROUGH.has(parent.type)) return isParentStored();
  if (CLASS_FIELDS.has(parent.type)) return parent.value === node;

  switch (parent.type) {
    case 'AssignmentExpression':
      return parent.right === node && outlivesFunction(sourceCode, parent.left);
    case 'Property':
      return parent.value === node && isParentStored();
    case 'ConditionalExpression':
      return parent.test !== node && isParentStored();
    case 'BinaryExpression':
      return parent.operator === '+' && isParentStored();
    case 'MemberExpression':
      return parent.object === node && isParentStored();
    case 'CallExpression':
      return parent.callee === node && isParentStored();
    case 'ArrowFunctionExpression':
      return isMappedAndStored(parent);
    case 'ReturnStatement':
      return isMappedAndStored(sourceCode.getAncestors(parent).findLast(({ type }) => FUNCTIONS.has(type)));
    default:
      return false;
  }
};

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow storing the result of `intl.t()`, which keeps its language when the locale changes',
      url: 'https://github.com/upfluence/w-conf#upfluenceno-intl-assignation'
    },
    schema: [],
    messages: {
      storedTranslation:
        "This translated string is stored, so it won't follow a locale change. Store the key and translate it in a getter or in the template."
    }
  },

  create({ report, sourceCode }) {
    return {
      /** @param {Node} node */
      [INTL_T_CALL](node) {
        if (isStored(sourceCode, node)) report({ node, messageId: 'storedTranslation' });
      }
    };
  }
};

export default rule;
