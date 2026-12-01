// All server configuration comes from environment variables (see .env.example).
import path from 'node:path';

export const config = {
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  dbPath: process.env.DB_PATH || path.resolve('data', 'rubix.db'),
  adminToken: process.env.ADMIN_TOKEN || '',
  rateLimitPerMinute: Number(process.env.RATE_LIMIT_PER_MINUTE || 30),
  trustProxy: process.env.TRUST_PROXY === 'true',
  // Other sites allowed to call the API from a browser (the itch.io build).
  // Comma list; "*" matches one or more subdomain labels, e.g. https://*.itch.zone
  // Sign in with itch.io: the client id of your itch OAuth app, and this
  // server's public address (the callback is <PUBLIC_URL>/api/auth/itch/callback).
  itchClientId: process.env.ITCH_CLIENT_ID || '',
  publicUrl: process.env.PUBLIC_URL || '',
  corsOrigins: (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
};
