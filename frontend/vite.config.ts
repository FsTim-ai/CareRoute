import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

// Satu file .env di folder utama proyek dipakai bersama oleh backend dan frontend.
const root = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => {
  // API_PROXY_TARGET is read by the dev server only and never reaches the browser bundle.
  const env = loadEnv(mode, root, '');
  const proxy = { '/api': env.API_PROXY_TARGET || 'http://127.0.0.1:8000' };
  return {
    envDir: root,
    plugins: [react()],
    server: { port: 5173, proxy },
    preview: { port: 4173, proxy },
  };
});
