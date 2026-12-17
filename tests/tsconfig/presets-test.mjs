#!/usr/bin/env node

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

assert.match(
  pkg.dependencies?.typescript ?? '',
  /^\d+\.\d+\.\d+$/,
  'package.json should pin an exact typescript version in dependencies'
);
assert.equal(
  pkg.dependencies.typescript,
  ts.version,
  'installed TypeScript version should match package.json dependencies.typescript'
);
assert.equal(pkg.devDependencies?.typescript, undefined, 'typescript should not be duplicated in devDependencies');
assert.equal(pkg.peerDependencies?.typescript, undefined, 'typescript should not be duplicated in peerDependencies');

const BASE_EXPECTED = {
  allowJs: undefined,
  allowUnreachableCode: false,
  allowUnusedLabels: false,
  checkJs: undefined,
  erasableSyntaxOnly: true,
  isolatedModules: true,
  noEmit: true,
  noFallthroughCasesInSwitch: true,
  noImplicitOverride: true,
  noImplicitReturns: true,
  noPropertyAccessFromIndexSignature: undefined,
  noUncheckedIndexedAccess: true,
  noUnusedLocals: true,
  noUnusedParameters: true,
  resolveJsonModule: undefined,
  skipLibCheck: true,
  strict: true,
  target: ts.ScriptTarget.ESNext,
  types: [],
  verbatimModuleSyntax: true
};

const EMBER_EXPECTED = {
  ...BASE_EXPECTED,
  allowImportingTsExtensions: true,
  allowJs: false,
  allowSyntheticDefaultImports: true,
  experimentalDecorators: true,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  noEmitOnError: false,
  resolveJsonModule: true,
  target: ts.ScriptTarget.ES2024,
  types: ['ember-source/types']
};

const PRESETS = [
  {
    exportKey: './tsconfig/base.json',
    file: 'src/tsconfig/tsconfig.base.json',
    expected: BASE_EXPECTED
  },
  {
    exportKey: './tsconfig/ember.json',
    file: 'src/tsconfig/tsconfig.ember.json',
    expected: EMBER_EXPECTED
  },
  {
    exportKey: './tsconfig/ember-library.json',
    file: 'src/tsconfig/tsconfig.ember-library.json',
    expected: {
      ...EMBER_EXPECTED,
      declaration: true,
      declarationMap: true,
      emitDeclarationOnly: true,
      noEmit: false
    }
  },
  {
    exportKey: './tsconfig/node.json',
    file: 'src/tsconfig/tsconfig.node.json',
    expected: {
      ...BASE_EXPECTED,
      allowJs: true,
      checkJs: true,
      esModuleInterop: true,
      lib: ['lib.esnext.d.ts'],
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      resolveJsonModule: true,
      types: ['node']
    }
  }
];

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'w-conf-tsconfig-test-'));

try {
  // Stub declared global type libraries and link @upfluence/w-conf in an isolated directory
  // (without @ember/app-tsconfig) to verify presets resolve via package exports and produce
  // zero diagnostics.
  const emberTypesDir = path.join(tmpDir, 'node_modules/ember-source/types');
  const nodeTypesDir = path.join(tmpDir, 'node_modules/@types/node');
  const wConfScopeDir = path.join(tmpDir, 'node_modules/@upfluence');
  fs.mkdirSync(emberTypesDir, { recursive: true });
  fs.mkdirSync(nodeTypesDir, { recursive: true });
  fs.mkdirSync(wConfScopeDir, { recursive: true });
  fs.symlinkSync(root, path.join(wConfScopeDir, 'w-conf'));
  fs.writeFileSync(path.join(emberTypesDir, 'index.d.ts'), 'export {};\n');
  fs.writeFileSync(path.join(nodeTypesDir, 'index.d.ts'), 'export {};\n');
  fs.writeFileSync(path.join(tmpDir, 'sample.ts'), 'export const value: number = 1;\n');

  for (const preset of PRESETS) {
    assert.equal(pkg.exports[preset.exportKey], `./${preset.file}`, `package.json should export ${preset.exportKey}`);

    const packageSpecifier = `${pkg.name}/${preset.exportKey.slice(2)}`;
    const consumerConfigPath = path.join(tmpDir, path.basename(preset.file));
    fs.writeFileSync(
      consumerConfigPath,
      JSON.stringify(
        {
          extends: packageSpecifier,
          include: ['sample.ts']
        },
        null,
        2
      )
    );

    const read = ts.readConfigFile(consumerConfigPath, ts.sys.readFile);
    assert.equal(read.error, undefined, `${preset.file}: unexpected config read error`);

    const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, tmpDir, undefined, consumerConfigPath);
    const program = ts.createProgram(parsed.fileNames, parsed.options);
    const diagnostics = [...parsed.errors, ...program.getOptionsDiagnostics(), ...program.getGlobalDiagnostics()];

    assert.deepEqual(
      diagnostics.map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`),
      [],
      `${preset.file}: expected zero diagnostics on TypeScript ${ts.version}`
    );

    for (const [option, expectedValue] of Object.entries(preset.expected)) {
      assert.deepEqual(parsed.options[option], expectedValue, `${preset.file}: compilerOptions.${option} mismatch`);
    }
  }

  // Verify the Node preset does not expose browser DOM globals (e.g. `document`).
  const domProbePath = path.join(tmpDir, 'dom-probe.ts');
  const nodeDomConfigPath = path.join(tmpDir, 'tsconfig.node-dom.json');
  fs.writeFileSync(domProbePath, 'const title = document.title;\nvoid title;\n');
  fs.writeFileSync(
    nodeDomConfigPath,
    JSON.stringify({ extends: `${pkg.name}/tsconfig/node.json`, include: ['dom-probe.ts'] }, null, 2)
  );
  const domRead = ts.readConfigFile(nodeDomConfigPath, ts.sys.readFile);
  const domParsed = ts.parseJsonConfigFileContent(domRead.config, ts.sys, tmpDir, undefined, nodeDomConfigPath);
  const domProgram = ts.createProgram(domParsed.fileNames, domParsed.options);
  const domSemanticCodes = domProgram.getSemanticDiagnostics().map((d) => d.code);
  assert.ok(
    domSemanticCodes.includes(2584),
    `src/tsconfig/tsconfig.node.json: expected TS2584 for browser global \`document\`, got ${JSON.stringify(domSemanticCodes)}`
  );

  console.log(`All ${PRESETS.length} TypeScript preset checks passed (TypeScript ${ts.version}).`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
