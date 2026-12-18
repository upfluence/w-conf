/// <reference types="node" />
import { RuleTester } from 'eslint';
import { describe, it } from 'node:test';
import tseslint from 'typescript-eslint';

import upfluence from '../../src/eslint/plugin/index.mjs';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({ languageOptions: { parser: tseslint.parser } });
const storedTranslation = { messageId: 'storedTranslation' };

ruleTester.run('upfluence/no-intl-assignation', upfluence.rules!['no-intl-assignation']!, {
  valid: [
    {
      name: 'getter',
      code: `class A { get label() { return this.intl.t('a.label'); } }`
    },
    {
      name: 'cached getter building options',
      code: `class A { @cached get options() { return OPTIONS.map((option) => ({ label: this.intl.t(option.key) })); } }`
    },
    {
      name: 'assignment to this inside a getter',
      code: `class A { get label() { this.lastLabel = this.intl.t('a.label'); return this.lastLabel; } }`
    },
    {
      name: 'assignment inside a getter callback',
      code: `class A { get statuses() { return STATUSES.map((status) => { STATUS_LABELS[status.key] = this.intl.t(status.key); return status; }); } }`
    },
    {
      name: 'object literal getter',
      code: `class A { setup() { this.option = { get label() { return this.intl.t('a.label'); } }; } }`
    },
    {
      name: 'arrow function class field',
      code: `class A { onSave = () => this.toast.success(this.intl.t('a.saved')); }`
    },
    {
      name: 'helper class field',
      code: `class A { getLabel = helper(([key]) => this.intl.t(key)); }`
    },
    {
      name: 'task class field',
      code: `class A { saveTask = task(async () => { this.toast.error(this.intl.t('a.error')); }); }`
    },
    {
      name: 'function stored in a property',
      code: `class A { setup() { this.format = (key) => this.intl.t(key); } }`
    },
    {
      name: 'call argument',
      code: `class A { save() { this.toast.success(this.intl.t('a.saved')); } }`
    },
    {
      name: 'call argument whose result is stored',
      code: `class A { setup() { this.note = this.store.createRecord('note', { content: this.intl.t('a.content') }); } }`
    },
    {
      name: 'value returned by a method',
      code: `class A { buildOptions() { return [{ label: this.intl.t('a.label') }]; } }`
    },
    {
      name: 'callback whose return value is not kept',
      code: `class A { setup() { this.items = ITEMS.filter(() => this.intl.t('a.label')); } }`
    },
    {
      name: 'local variable (not followed)',
      code: `class A { setup() { const label = this.intl.t('a.label'); this.label = label; } }`
    },
    {
      name: 'classic set() (not followed)',
      code: `class A { setup() { set(this, 'label', this.intl.t('a.label')); } }`
    },
    {
      name: 'comparison',
      code: `class A { check(item) { this.isSecurity = item.label === this.intl.t('a.security'); } }`
    },
    {
      name: 'condition of a ternary',
      code: `class A { setup() { this.label = this.intl.t('a.label') ? 'a' : 'b'; } }`
    },
    {
      name: 'computed key',
      code: `class A { setup() { this.labels = { [this.intl.t('a.key')]: true }; } }`
    },
    {
      name: 'property of a parameter',
      code: `class A { compute(summary) { summary.max = this.intl.t('a.max'); return summary; } }`
    },
    {
      name: 'property of a local variable',
      code: `class A { build() { const summary = {}; summary.max = this.intl.t('a.max'); return summary; } }`
    },
    {
      name: 'other intl method',
      code: `class A { setup() { this.hasLabel = this.intl.exists('a.label'); } }`
    },
    {
      name: 'bound t',
      code: `class A { setup() { this.translate = this.intl.t.bind(this.intl); } }`
    },
    {
      name: 'service not in serviceNames',
      code: `class A { setup() { this.label = this.i18n.t('a.label'); } }`
    },
    {
      name: 'serviceNames replaces the default',
      code: `class A { setup() { this.label = this.intl.t('a.label'); } }`,
      options: [{ serviceNames: ['i18n'] }]
    }
  ],
  invalid: [
    {
      name: 'assignment in a method',
      code: `class A { onEmpty() { this.feedbackContent = this.intl.t('a.feedback.empty'); } }`,
      errors: [{ ...storedTranslation, line: 1, column: 46, endColumn: 77 }]
    },
    {
      name: 'assignment in a constructor',
      code: `class A { constructor(owner, args) { super(owner, args); this.title = this.intl.t('a.title'); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'assignment in a setter',
      code: `class A { set value(key) { this.label = this.intl.t(key); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'assignment in a classic init()',
      code: `export default Component.extend({ init() { this._super(...arguments); this.label = this.intl.t('a.label'); } });`,
      errors: [storedTranslation]
    },
    {
      name: 'tracked class field',
      code: `class A { @tracked regexError = this.intl.t('a.regex_error'); }`,
      errors: [storedTranslation]
    },
    {
      name: 'accessor class field',
      code: `class A { accessor label = this.intl.t('a.label'); }`,
      errors: [storedTranslation]
    },
    {
      name: 'options in a class field, one error per call',
      code: `class A {
  options = [
    { value: 'a', label: this.intl.t('a.a') },
    { value: 'b', label: this.intl.t('a.b') }
  ];
}`,
      errors: [
        { ...storedTranslation, line: 3, column: 26 },
        { ...storedTranslation, line: 4, column: 26 }
      ]
    },
    {
      name: 'map with an expression body',
      code: `class A { setup(data) { this.items = data.map((item) => ({ label: this.intl.t(item.key) })); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'map with a block body',
      code: `class A { setup(data) { this.items = data.map((item) => { const value = item.id; return { value, label: this.intl.t(item.key) }; }); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'map with a function expression',
      code: `class A { setup(data) { this.items = data.map(function (item) { return this.intl.t(item.key); }, this); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'flatMap chained with filter',
      code: `class A { setup(data) { this.items = data.flatMap((item) => [this.intl.t(item.key)]).filter(Boolean); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'Array.from',
      code: `class A { setup(keys) { this.labels = Array.from(keys, (key) => this.intl.t(key)); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'reduce with a spread and a computed key',
      code: `class A { setup() { this.labels = KEYS.reduce((labels, key) => ({ ...labels, [key]: this.intl.t(key) }), {}); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'ternary branches',
      code: `class A { onChange(value) { this.errorMessage = isBlank(value) ? this.intl.t('a.empty') : this.intl.t('a.invalid'); } }`,
      errors: [storedTranslation, storedTranslation]
    },
    {
      name: 'logical fallback',
      code: `class A { constructor(owner, args) { super(owner, args); this.companyName = args.name || this.intl.t('a.default_name'); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'logical assignment',
      code: `class A { setup() { this.label ??= this.intl.t('a.label'); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'template literal',
      code: "class A { setup(count) { this.title = `${this.intl.t('a.title')} (${count})`; } }",
      errors: [storedTranslation]
    },
    {
      name: 'string concatenation',
      code: `class A { setup(suffix) { this.title = this.intl.t('a.title') + suffix; } }`,
      errors: [storedTranslation]
    },
    {
      name: 'object spread with a computed key',
      code: `class A { onError(slug) { this.inputsErrors = { ...this.inputsErrors, [slug]: this.intl.t('a.required') }; } }`,
      errors: [storedTranslation]
    },
    {
      name: 'nested property of this',
      code: `class A { setup() { this.form.label = this.intl.t('a.label'); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'module-level object',
      code: `const BUTTON_LABEL = {}; class A { setup() { BUTTON_LABEL.onSelect = this.intl.t('a.select'); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'imported object',
      code: `import LABELS from './labels'; class A { setup() { LABELS.select = this.intl.t('a.select'); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'optional chaining',
      code: `class A { setup() { this.label = this.intl?.t('a.label'); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'non-null assertion and type assertion',
      code: `class A { setup() { this.label = this.intl!.t('a.label') as string; } }`,
      errors: [storedTranslation]
    },
    {
      name: 'method called on the result',
      code: `class A { setup() { this.label = this.intl.t('a.label').toUpperCase(); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'destructured service',
      code: `class A { setup() { const { intl } = this; this.label = intl.t('a.label'); } }`,
      errors: [storedTranslation]
    },
    {
      name: 'translation passed to a stored translation',
      code: `class A { setup() { this.label = this.intl.t('a.label', { name: this.intl.t('a.name') }); } }`,
      errors: [{ ...storedTranslation, column: 34 }]
    },
    {
      name: 'service listed in serviceNames',
      code: `class A { setup() { this.label = this.i18n.t('a.label'); } }`,
      options: [{ serviceNames: ['i18n'] }],
      errors: [storedTranslation]
    }
  ]
});
