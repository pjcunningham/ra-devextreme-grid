import { defineConfig } from '@playwright/test';
import path from 'node:path';
import base from './playwright.config';

const servers = base.webServer;
if (!Array.isArray(servers))
  throw new Error('Expected the reference backend and frontend servers.');
const database = path
  .resolve('examples/remote-fastapi/backend/data/e2e_infinite.db')
  .replace(/\\/g, '/');

export default defineConfig({
  ...base,
  testMatch: 'remote-infinite.spec.ts',
  testIgnore: [],
  globalSetup: undefined,
  use: { ...base.use, baseURL: 'http://127.0.0.1:5178' },
  webServer: [
    {
      ...servers[0],
      command:
        'uv run --directory examples/remote-fastapi/backend uvicorn app.main:app --host 127.0.0.1 --port 8002',
      url: 'http://127.0.0.1:8002/api/health',
      env: { GRID_DATABASE_URL: `sqlite:///${database}`, GRID_SEED_COUNT: '500' },
    },
    {
      ...servers[1],
      command:
        'node node_modules/vite/bin/vite.js examples/remote-fastapi/frontend --config tests/e2e/fixtures/infinite-vite.config.ts --host 127.0.0.1 --port 5178 --strictPort',
      url: 'http://127.0.0.1:5178',
      env: { VITE_GRID_API_URL: '/api' },
    },
  ],
});
