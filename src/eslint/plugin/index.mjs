// @ts-check
import { createRequire } from 'node:module';

import noIntlAssignation from './rules/no-intl-assignation.mjs';

const { name, version } = createRequire(import.meta.url)('../../../package.json');

/** @type {import('eslint').ESLint.Plugin} */
const plugin = {
  meta: { name, version, namespace: 'upfluence' },
  rules: {
    'no-intl-assignation': noIntlAssignation
  }
};

export default plugin;
