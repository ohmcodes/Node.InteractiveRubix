// Entry point: build the app and listen. Everything else lives in routes/ and functions/.
import fs from 'node:fs';

// Load .env (if present) before config is read.
if (fs.existsSync('.env')) process.loadEnvFile('.env');
const { createApp } = await import('./routes/index.js');
const { config } = await import('./functions/config.js');

const app = createApp({ config });
const server = app.listen(config.port, config.host, () => {
  console.log(`Rubix Interactive on http://localhost:${config.port}`);
});
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => server.close(() => { app.locals.db.close(); process.exit(0); }));
}
