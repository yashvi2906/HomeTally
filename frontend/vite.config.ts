/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
// Vite stops when its input ends, but only notices while something reads it (browser tests only).
if (process.env.HOMETALLY_E2E) process.stdin.resume()
export default defineConfig({
  server: { proxy: { '/api': process.env.HOMETALLY_API || 'http://127.0.0.1:8000' } },
  // Vitest's default pattern would also run the browser tests (*.spec.ts) in e2e/.
  test: { include: ['src/**/*.test.{ts,tsx}'] }
})
