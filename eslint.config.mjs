import ts from 'typescript-eslint'
import vue from 'eslint-plugin-vue'
import parser from 'vue-eslint-parser'

const rules = {
  'no-debugger':'error', 'no-unreachable':'error', 'no-dupe-keys':'error',
  'no-constant-condition':['error', {checkLoops:false}],
  'no-duplicate-imports':['error',{allowSeparateTypeImports:true}],
  'no-unsafe-finally':'error', 'no-promise-executor-return':'error',
  'no-async-promise-executor':'error', 'no-self-assign':'error',
  'no-fallthrough':'error', 'no-dupe-else-if':'error',
  '@typescript-eslint/ban-ts-comment':'error',
  '@typescript-eslint/no-explicit-any':'error',
  '@typescript-eslint/no-unused-vars':['error',{args:'none',caughtErrors:'none',varsIgnorePattern:'^_'}]
}
export default [
  {ignores:['**/node_modules/**','**/dist/**','**/dist-test/**']},
  {files:['**/*.ts','**/*.vue'], plugins:{'@typescript-eslint':ts.plugin},languageOptions:{parser:ts.parser},rules},
  {files:['**/*.vue'], plugins:{vue},languageOptions:{parser,parserOptions:{parser:ts.parser,extraFileExtensions:['.vue']}},
    rules:{'vue/no-dupe-keys':'error','vue/no-mutating-props':'error','vue/valid-v-for':'error','vue/require-v-for-key':'error','vue/no-parsing-error':'error','vue/valid-template-root':'error'}}
]
