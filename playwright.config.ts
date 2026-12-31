import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

if (existsSync('e2e/.env')) process.loadEnvFile('e2e/.env');

const baseURL = process.env['E2E_WEB_URL'] ?? 'http://localhost:4200';

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/support/global-setup.ts',
  outputDir: 'test-results',
  // Cada prueba crea su propio evento o servicio, así que pueden ir a la vez.
  fullyParallel: true,
  workers: 3,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    channel: process.env['E2E_BROWSER'] ?? 'msedge',
    locale: 'es-PE',
    timezoneId: 'America/Lima',
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run start:local',
    url: baseURL,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
