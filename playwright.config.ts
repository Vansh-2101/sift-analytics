import { defineConfig } from '@playwright/test'

const port=Number(process.env.SIFT_TEST_PORT??4173)
const url='http://localhost:'+port
export default defineConfig({
  testDir:'./tests',
  workers:1,
  timeout:90_000,
  use:{baseURL:url, channel:process.env.SIFT_BROWSER || undefined, viewport:{width:1440,height:900}, actionTimeout:10000},
  webServer:{command:'npm run preview -- --outDir dist-test --port '+port+' --strictPort',url,reuseExistingServer:false},
})
