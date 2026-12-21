import globals from 'globals';

export default [
  {
    rules: {
      'no-undef':'error', 'no-redeclare':'error', 'no-unused-vars':'error',
      'no-unreachable':'error', 'no-dupe-keys':'error', 'no-dupe-args':'error',
      'no-constant-condition':'error', 'no-cond-assign':'error',
      'no-eval':'error', 'no-implied-eval':'error', 'no-new-func':'error'
    }
  },
  {files:['*.js'],languageOptions:{globals:globals.browser}},
  {files:['sw.js'],languageOptions:{globals:globals.serviceworker,sourceType:'script'}},
  {files:['supabase/functions/**/*.js'],languageOptions:{globals:globals.worker}},
  {files:['tests/**/*.cjs','scripts/**/*.mjs'],languageOptions:{globals:globals.node}}
];
