# @upfluence/w-conf

This package provides shared configuration for web projects at Upfluence.

## Installation

```bash
pnpm add -D @upfluence/w-conf
```

## Usage

You can extend your project's configuration files with the shared configurations provided by `@upfluence/w-conf`.

### TypeScript

`@upfluence/w-conf` bundles a pinned `typescript` version (currently `5.9.3`) as
a package dependency so it serves as the single source of truth for the
TypeScript version across projects. Consuming repositories do not need to
declare `typescript` in their own `package.json`; upgrading `@upfluence/w-conf`
upgrades TypeScript consistently across the platform.

If a repository needs to override the bundled TypeScript version, declare
`typescript` directly in that repository's `devDependencies` (and optionally
set `pnpm.overrides.typescript` to also deduplicate transitive dependencies).

> **pnpm note**: `tsc` is available out of the box, but in repositories that do
> not enable `shamefully-hoist=true`, add `public-hoist-pattern[]=*typescript*`
> to `.npmrc` if tools such as Glint or your editor's TypeScript SDK need to
> resolve `node_modules/typescript` at the workspace root.

The package exports four TypeScript 6+ ready configurations: a shared baseline,
plus Node, Ember app/engine/v1-addon, and Ember v2-addon library presets.

Extend the preset that matches the project environment:

```json
{
  "extends": "@upfluence/w-conf/tsconfig/ember.json"
}
```

```json
{
  "extends": "@upfluence/w-conf/tsconfig/ember-library.json"
}
```

```json
{
  "extends": "@upfluence/w-conf/tsconfig/node.json"
}
```

The exported configurations are:

- `base.json` provides strict checking (`strict`, `noUncheckedIndexedAccess`),
  unused-code and control-flow checks, `noImplicitOverride`, and
  `erasableSyntaxOnly`. It also sets `target` to `ESNext`, enables
  `isolatedModules`, `verbatimModuleSyntax`, `skipLibCheck`, `noEmit`, and
  explicit global types (`"types": []`). It intentionally omits
  `allowJs`/`checkJs` and `noPropertyAccessFromIndexSignature`.
- `ember.json` extends `base.json` and inlines `@ember/app-tsconfig` (v2.1.0)
  directly — no extra `@ember/app-tsconfig` or `@tsconfig/ember` dependency is
  required in consuming projects. It sets `target` to `es2024`, `module` to
  `esnext`, `moduleResolution` to `bundler`, `resolveJsonModule`,
  `allowImportingTsExtensions`, `allowJs: false`,
  `allowSyntheticDefaultImports`, `experimentalDecorators`,
  `noEmitOnError: false`, and `"types": ["ember-source/types"]`.
- `ember-library.json` extends `ember.json` and inlines
  `@ember/library-tsconfig` (v3.0.0) declaration-emit settings for Ember v2
  addons (`declaration`, `declarationMap`, `emitDeclarationOnly`, and
  `noEmit: false`). Keep addon-specific settings such as `declarationDir` and
  `rootDir` in the addon's own `tsconfig.json`.
- `node.json` extends `base.json` with `allowJs`, `checkJs`, `esModuleInterop`,
  `"lib": ["ESNext"]` (excluding browser DOM globals), `NodeNext` module and
  module-resolution settings, `resolveJsonModule`, and `"types": ["node"]`.

Projects that need only the shared baseline can extend
`@upfluence/w-conf/tsconfig/base.json` directly. Keep project-specific settings
such as `module`, `moduleResolution`, `paths`, and `include` in the project's
own `tsconfig.json`.

#### Notes & TypeScript 6+ Readiness

All exported presets are validated against the bundled TypeScript version
(`5.9.3`) with zero diagnostics and avoid deprecated options so they remain
ready for TypeScript 6.0+ across both `w-conf` (Node) and Upfluence Ember repos:

- **Explicit `types` (TS 6.0 default)**: `base.json` (`[]`),
  `ember.json` (`["ember-source/types"]`), and `node.json` (`["node"]`) disable
  automatic loading of all `@types/*` packages. Repos that rely on ambient
  globals without explicit imports (e.g. `qunit`, `sinon`, `vite/client`,
  `@embroider/core/virtual`, or `google.maps`) should declare them in their own
  `compilerOptions.types` while keeping the preset's entries (such as
  `"ember-source/types"` unless referenced via `types/global.d.ts`, or `"node"`
  for Node projects).
- **Avoid deprecated `baseUrl` (`TS5101`)**: Do not set `"baseUrl": "."` in
  consuming `tsconfig.json` files. Prefix `paths` entries with `./` (for
  example, `"my-app/*": ["./app/*"]`) so path aliases work cleanly in TypeScript
  6.0 and 7.0.
- **Avoid legacy `moduleResolution: "node"` (`TS5107`)**: Remove any local
  `moduleResolution` / `module` overrides when adopting `ember.json`
  (`bundler` / `esnext`) or `node.json` (`NodeNext`).
- **Legacy `.js` files in Ember repos**: `ember.json` sets `"allowJs": false`
  per Ember's upstream recommendation. Repos still migrating `.js` files may
  temporarily override `"allowJs": true` locally.
- **`erasableSyntaxOnly`**: Rejects TypeScript syntax that requires runtime
  transformation, including enums, runtime namespaces, constructor parameter
  properties, and angle-bracket type assertions. Use `as` assertions and
  erasable TypeScript syntax instead.
- **Glint v1 addons**: Addons still on `@glint/core` v1 should stay on
  TypeScript 5.9 until Glint is upgraded; all presets remain compatible with
  TypeScript 5.9+.

### Browsers

The shared browser target is exported as JSON. It is intended for use with Ember `config/targets.js` files:

````js
// config/targets.js
'use strict';

const browsers = require('@upfluence/w-conf/browsers/web-baseline.json');

module.exports = { browsers };

The current baseline uses Web Platform Baseline Widely Available, including
compatible downstream browsers, with an explicit iOS Safari safety floor:

```json
["baseline widely available with downstream", "last 5 ios_saf major versions"]
````

`baseline widely available with downstream` tracks features that are broadly
available across the Baseline core browser set and includes compatible
downstream browsers, such as browsers derived from Chromium or Gecko.

`last 5 ios_saf major versions` is intentionally added as a mobile safety rail. Based on our
traffic analysis, older iOS/Safari versions are the main unsupported pocket, and
mobile Safari traffic is important enough for us to keep this explicit floor.

This removes legacy targets such as IE 11 while keeping a stable, shared target
set across Ember apps, addons, engines, and host apps.

Consumer projects need a Browserslist toolchain that supports Baseline queries.
If a build fails with `Unknown browser query`, update the consumer's
Browserslist-related dependencies before using this shared target.

`pnpm dlx update-browserslist-db latest`

#### Web Baseline Coverage Check

`w-conf` also ships a repository-level check that compares the shared browser
target against real Google Analytics traffic:

```bash
pnpm web-baseline:check
```

The GA-backed check uses a 180-day window, `Sessions` as the primary metric, and
fails when known-session coverage drops below 95% or unknown traffic rises above
1%.

For local CSV exports matching the GA browser export shape:

```bash
pnpm web-baseline:check:csv /path/to/analytics-export.csv
```

To validate that the configured target can be parsed by the bundled Browserslist
version:

```bash
pnpm web-baseline:check:target
```

GA4 mode requires a property ID and a base64-encoded service-account JSON value:

```bash
export GA_PROPERTY_ID=123456789
export GOOGLE_APPLICATION_CREDENTIALS_JSON_BASE64="$(base64 -i service-account.json)"
```

### Prettier

The base Prettier configuration includes sensible defaults for code formatting that align with Upfluence's coding standards, including settings for Handlebars files and import sorting.

The Prettier configuration exports a `buildConfiguration` function that you can use to create your own Prettier configuration. It takes the following options:

```ts
interface PrettierConfigurationOptions {
  sortImport?: {
    enabled?: boolean; // default: true
    globPatterns?: string[]; // default: ['**/*.(js|ts)']
    packages?: string[]; // default: []
  };
}
```

To use, create a `prettier.config.mjs` file in the root of your project with the following content:

```js
import { buildConfiguration } from '@upfluence/w-conf/prettier';

export default buildConfiguration();
```

#### Prettier — Incremental adoption of import sorting

```js
import { buildConfiguration } from '@upfluence/w-conf/prettier';

export default buildConfiguration({
  sortImport: {
    globPatterns: ['packages/(settings-web|affiliates-web)/**/*.(ts)'],
    packages: ['@upfluence/settings-web', '@upfluence/affiliates-web']
  }
});
```

#### Prettier — Ensure local package grouping

```js
import { buildConfiguration } from '@upfluence/w-conf/prettier';

export default buildConfiguration({
  sortImport: {
    packages: ['@upfluence/my-local-package']
  }
});
```

This configuration will ensure that imports from `@upfluence/my-local-package` are grouped together in your import statements, separately from other external packages.

#### Prettier — Extending the configuration

If for some reason, you need to extend the base Prettier configuration to either add or override specific settings, you can do so by importing the base configuration and modifying it as needed:

```js
import { buildConfiguration } from '@upfluence/w-conf/prettier';

export default {
  ...buildConfiguration(),
  printWidth: 80 // Override the print width setting
};
```

### ESLint

A shared flat ESLint config (ESLint ≥ 10) for Upfluence Ember apps/addons.
It includes:

- `eslint:recommended`
- code-quality rules (`codeQuality`): core rules plus `eslint-plugin-unicorn` and
  `eslint-plugin-sonarjs` picks, mostly auto-fixable
- `eslint-plugin-ember` (+ `emberCompatibilityDisables`)
- `typescript-eslint` (`recommended`, untyped)
- `eslint-plugin-qunit` for tests
- `eslint-plugin-n` recommended rules for node/config files
- w-conf's own rules (`customRules`): [`upfluence/no-intl-assignation`](#upfluenceno-intl-assignation)
- `eslint-config-prettier`

References:

- [`eslint-phase1-rule-matrix.md`](https://linear.app/upfluence/issue/CD-205/introduce-shared-eslint-configuration#comment-09e0d01c)
- [`audit.md`](https://linear.app/upfluence/issue/CD-249/w-conf-package-ships-with-a-shared-eslint-config-projectsaddons-can#comment-74f1dbec)

#### Requirements

Node ≥ 22.13 (required by `eslint-plugin-unicorn`).

The ESLint export bundles its plugins and presets as package dependencies.
In consumer repositories, the minimal install is:

```bash
pnpm add -D @upfluence/w-conf eslint
```

#### Legacy Package Removal

When migrating from legacy `.eslintrc`, you can remove:

```bash
pnpm remove @typescript-eslint/parser @typescript-eslint/eslint-plugin
```

#### Usage

Create an `eslint.config.mjs` at the root of your project.

By default, the package exports a standard, zero-config resolved array:

```js
// @ts-check
import { defineConfig } from 'eslint/config';
import upfluence from '@upfluence/w-conf/eslint';

export default defineConfig(...upfluence);
```

To customize globs/ignores, use `buildConfiguration`:

```js
import { defineConfig } from 'eslint/config';
import { buildConfiguration } from '@upfluence/w-conf/eslint';

export default defineConfig(
  ...buildConfiguration({
    ignores: ['my-custom-unlinted-folder/'],
    testFiles: ['packages/*/tests/**/*-test.{js,ts}'],
    nodeFiles: ['eslint.config.mjs', 'ember-cli-build.js', 'config/**/*.js', 'scripts/**/*.mjs']
  })
);
```

Custom `ignores` are added to the default ignore patterns. To replace the
defaults entirely, set `replaceDefaultIgnores: true`:

```js
buildConfiguration({
  ignores: ['generated/'],
  replaceDefaultIgnores: true
});
```

Pass `testFiles: []` or `nodeFiles: []` to disable the corresponding config
block. Node configuration files use CommonJS semantics for `.js` and `.cjs`,
and ES module semantics for `.mjs`.

> Unlike the legacy `.eslintrc.js` setup, flat config lints `.ts` files by
> default — no `--ext` flag needed.

> Note: `.ts` files are linted via `typescript-eslint` with its `recommended`
> (untyped) preset. Type-aware linting (`recommendedTypeChecked`) is intentionally
> deferred.

For advanced composition (monorepos, custom blocks), use named exports and keep
`eslintConfigPrettierPlaceLast` last:

```js
import { defineConfig } from 'eslint/config';
import {
  core,
  codeQuality,
  emberConfig,
  javascript,
  typescript,
  qunitTests,
  nodeFiles,
  customRules,
  DEFAULT_IGNORES,
  DEFAULT_NODE_FILES,
  eslintConfigPrettierPlaceLast
} from '@upfluence/w-conf/eslint';

const testFiles = ['packages/*/tests/**/*-test.{js,ts}'];

export default defineConfig(
  ...DEFAULT_IGNORES,
  ...core,
  ...codeQuality,
  ...emberConfig,
  ...javascript,
  ...typescript,
  ...qunitTests(testFiles),
  ...nodeFiles(),
  ...customRules([...testFiles, ...DEFAULT_NODE_FILES]),
  eslintConfigPrettierPlaceLast
);
```

`customRules(excludedFiles)` turns w-conf's own rules on for `.js` and `.ts` files,
except `excludedFiles` (test and node files by default).

#### `upfluence/no-intl-assignation`

The apps switch language without a reload. ember-intl then re-renders `{{t}}` and
the getters that call `intl.t()`, but a translated string stored in a property, a
class field or a constructor keeps the previous language until the component is
created again. This rule reports each `intl.t()` call whose result is stored:

```ts
// reported
this.feedbackContent = this.intl.t('…');
@tracked regexError = this.intl.t('…');
options = [{ label: this.intl.t('…') }];
this.items = data.map((item) => ({ label: this.intl.t(item.key) }));

// allowed
get feedbackContent() {
  return this.intl.t(this.feedbackKey);
}
onSave = () => this.toast.success(this.intl.t('…'));
this.toast.success(this.intl.t('…'));
```

The fix is to store the key, not the text, and translate it in a getter or in the
template ([Strings stored in state](https://github.com/upfluence/RFCs/blob/de66866745acec16c7529876457b2ea23e55f91a/rfcs/multi-language-support/frontend.md#strings-stored-in-state)).
There is no autofix.

What counts as stored: a value assigned to a property of `this` or of an object
that outlives the function (a module-level constant, an import), and class field
values. The rule follows the value through object and array literals, spreads,
`?:`, `||`/`??`, `+`, template literals, TypeScript assertions, and the callbacks
of `map`, `flatMap` and `reduce`. It doesn't report values returned by a getter,
values that are functions, call arguments, or properties of a parameter or a local
variable. It can't follow a value through a local variable, a function
call or a classic `set()`, so code review covers those:

```ts
const label = this.intl.t('…');
this.label = label; // not reported
```

A repo that still has violations when it bumps w-conf can record them with
`eslint . --suppress-rule upfluence/no-intl-assignation`, so only new ones fail
([bulk suppressions](https://eslint.org/docs/latest/use/suppressions)).
