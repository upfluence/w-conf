import cfg from '@upfluence/w-conf/prettier';

export default {
  ...cfg,
  overrides: [
    ...cfg.overrides,
    {
      files: 'src/tsconfig/*.json',
      options: {
        parser: 'jsonc'
      }
    }
  ]
};
