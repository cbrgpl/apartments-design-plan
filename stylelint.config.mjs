export default {
  ignoreFiles:['**/node_modules/**','**/dist/**','**/dist-test/**'],
  overrides:[{files:['**/*.vue'],customSyntax:'postcss-html'}],
  rules:{
    'block-no-empty':true,'color-no-invalid-hex':true,'comment-no-empty':true,
    'declaration-block-no-duplicate-properties':[true,{ignore:['consecutive-duplicates-with-different-values']}],
    'declaration-block-no-shorthand-property-overrides':true,
    'font-family-no-duplicate-names':true,'keyframe-declaration-no-important':true,
    'property-no-unknown':true,'selector-pseudo-element-no-unknown':true,'unit-no-unknown':true
  }
}
