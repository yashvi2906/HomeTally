import { defineConfig, devices } from '@playwright/test'

// PostgreSQL must already be running. These ports leave the everyday app (8000, 5173) alone.
const api = 'http://127.0.0.1:8010'
const web = 'http://127.0.0.1:5183'
const python = process.platform === 'win32' ? '..\\.venv\\Scripts\\python.exe' : '../.venv/bin/python'
// HOMETALLY_E2E makes each server stop when its input closes, so a killed run leaves none behind.
const env = { HOMETALLY_E2E: '1', HOMETALLY_API: api }

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: { baseURL: web },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
  // Never reuse a server that is already there: it could be an API on a real database.
  webServer: [
    { command: `${python} ../backend/tests/serve_e2e.py`, url: api + '/api/v1/groups', env, reuseExistingServer: false },
    { command: 'npm run dev -- --port 5183 --strictPort', url: web, env, reuseExistingServer: false },
  ],
})
