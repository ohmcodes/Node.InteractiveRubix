import { defineConfig } from 'vite';
import fs from 'node:fs';

// Same .env as `npm start`, so dev uses the same settings.
if (fs.existsSync('.env')) process.loadEnvFile('.env');

// In dev, the Express API runs inside the Vite server (one process, one port).
const api = () => ({
  name: 'rubix-api',
  async configureServer(server) {
    const { createApp } = await import('./routes/index.js');
    const app = createApp({ serveStatic: false });
    server.middlewares.use((req, res, next) => (req.url.startsWith('/api/') ? app(req, res, next) : next()));
  },
});

// `vite build --mode itch` makes the itch.io copy: relative paths (itch serves
// the game from a sub-folder) and settings from itch/.env.itch (the API URL).
export default defineConfig(({ mode }) => ({
  root: '.',
  base: mode === 'itch' ? './' : '/',
  envDir: mode === 'itch' ? 'itch' : '.',
  publicDir: 'assets',
  plugins: [api()],
  build: { outDir: mode === 'itch' ? 'itch/build' : 'public', emptyOutDir: true, chunkSizeWarningLimit: 900 },
  worker: { format: 'es' },
  server: { port: 5173 },
}));
