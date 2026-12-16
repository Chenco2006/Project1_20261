const path = require('node:path');
const fs = require('node:fs');
const { defineConfig } = require('@playwright/test');

const e2eDbPath = path.join(__dirname, 'server', 'tests', 'e2e_run.db');
for (const suffix of ['', '-wal', '-shm']) {
  const p = e2eDbPath + suffix;
  if (fs.existsSync(p)) {
    try {
      fs.unlinkSync(p);
    } catch {}
  }
}

module.exports = defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5183',
    channel: 'chrome',
    headless: true,
    viewport: { width: 1280, height: 800 },
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'node server/src/index.js',
      url: 'http://127.0.0.1:4101/api/health',
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        PORT: '4101',
        DB_PATH: e2eDbPath,
      },
    },
    {
      command: 'node node_modules/vite/bin/vite.js --port 5183 --host 127.0.0.1',
      cwd: path.join(__dirname, 'client'),
      url: 'http://127.0.0.1:5183',
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        VITE_PORT: '5183',
        VITE_API_TARGET: 'http://127.0.0.1:4101',
      },
    },
  ],
});
