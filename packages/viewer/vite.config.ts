import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins:[vue()],
  build:{
    lib:{entry:'index.ts',formats:['es'],fileName:'index',cssFileName:'style'},
    rollupOptions:{external:['vue','@apartments/design-engine']}
  }
})
