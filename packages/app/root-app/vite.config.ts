import {resolve} from 'node:path'
import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import {apartmentAssets} from '../../../tools/vite/build'
import {testFixture} from '../../../tools/vite/test'

const root=import.meta.dirname
const pages=['index','library','viewer','storage06','walk/index','demo/index','demo/plan','demo/kettle','demo/assets','demo/kitchen','demo/apartment','proposals/entry-fastenings']

export default defineConfig(({mode})=>({
  root,
  base:'./',
  appType:'mpa',
  publicDir:false,
  plugins:[vue(),apartmentAssets(),mode==='test'&&testFixture()],
  resolve:{
    alias:Object.fromEntries(['design-engine','viewer','expressions','furniture-lib','architectural-plan'].map(pkg=>[
      pkg==='architectural-plan'?pkg:'@apartments/'+pkg, resolve(root,'../../'+pkg+'/index.ts')
    ])),
    dedupe:['three','vue']
  },
  server:{
    host:'127.0.0.1',port:8766,strictPort:true,
    watch:{ignored:['**/dist-test/**']},
    fs:{allow:[resolve(root,'../..'),resolve(root,'../../../node_modules')]}
  },
  build:{target:'es2022',rollupOptions:{input:pages.map(name=>resolve(root,name+'.html'))}}
}))
