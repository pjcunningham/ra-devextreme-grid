import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Keep the existing development CORS allowlist unchanged while using isolated ports.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:8002' } },
});
