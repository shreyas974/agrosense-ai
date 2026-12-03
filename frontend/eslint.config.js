import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import hooks from 'eslint-plugin-react-hooks';
export default tseslint.config(
 {ignores:['dist/**','node_modules/**']},
 js.configs.recommended,
 ...tseslint.configs.recommended,
 {files:['src/**/*.{ts,tsx}'],languageOptions:{globals:globals.browser},plugins:{'react-hooks':hooks},rules:{'react-hooks/rules-of-hooks':'error','@typescript-eslint/no-explicit-any':'error','@typescript-eslint/no-unused-vars':['error',{argsIgnorePattern:'^_',varsIgnorePattern:'^_'}]}},
 {files:['*.js','tests/*.mjs'],languageOptions:{globals:globals.node}}
);
