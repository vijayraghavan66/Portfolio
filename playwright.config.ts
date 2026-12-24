import { defineConfig, devices } from '@playwright/test'

const gpu = { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }
export default defineConfig({
  testDir: 'tests',
  timeout: 30_000,
  workers: 3,
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4174/Portfolio/', launchOptions: process.platform === 'darwin' ? gpu : {} },
  webServer: { command: 'npm run preview', url: 'http://localhost:4174/Portfolio/', reuseExistingServer: true },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
})
