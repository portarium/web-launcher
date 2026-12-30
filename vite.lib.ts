import { defineConfig } from 'vite'
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'lib',
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
      fileName: 'launcher',
      cssFileName: 'launcher',
    },
  },
})
