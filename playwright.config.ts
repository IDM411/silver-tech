import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';
import { parse } from 'yaml';

// Tests may import a case that is written in YAML, as the game does.
registerHooks({ load: (url, context, next) => (url.endsWith('.yaml') ? { format: 'module', shortCircuit: true, source: `export default ${JSON.stringify(parse(readFileSync(fileURLToPath(url), 'utf8')))}` } : next(url, context)) });
export default defineConfig({
  testDir: 'e2e',
  timeout: 60000,
  fullyParallel: true,
  use: { actionTimeout: 5000, baseURL: 'http://localhost:4173', viewport: { width: 1440, height: 900 }, launchOptions: process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {} },
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', port: 4173, reuseExistingServer: true },
});
