import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';

const port = 4321;
const origin = `http://127.0.0.1:${port}`;
const data = resolve('.test-data').replaceAll('\\', '/');
mkdirSync(data, { recursive: true });

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  use: { baseURL: origin, browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: {
    command: `uv run --directory backend --locked uvicorn app.main:create_app --factory --host 127.0.0.1 --port ${port}`,
    url: `${origin}/api/health/ready`,
    timeout: 60_000,
    env: {
      GEMINI_API_KEY: '',
      ENVIRONMENT: 'test',
      PUBLIC_ORIGIN: origin,
      DATABASE_URL: `sqlite:///${data}/browser-${process.pid}.db`,
      LOCAL_KEY_FILE: `${data}/browser-${process.pid}.key`,
    },
  },
});
