import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'

export default defineConfig({
  base: './',
  plugins: [tailwindcss(), {
    name:'sift-offline-cache',
    writeBundle(options) {
      const dir=resolve(options.dir??'dist')
      const files=['./index.html',...readdirSync(join(dir,'assets')).map(file=>'./assets/'+file)]
      const version=createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0,12)
      const template=readFileSync('public/offline-worker.js','utf8')
      writeFileSync(join(dir,'offline-worker.js'),template.replace('__SIFT_STATIC_FILES__',JSON.stringify(files)).replace('__SIFT_CACHE_NAME__',version))
    },
  }],
  worker: { format: 'es' },
})
