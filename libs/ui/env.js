// Build-time settings. The normal build talks to the server it came from.
// The itch.io build (`npm run build:itch`, see itch/README.md) runs on
// itch's own domain, so it gets the self-hosted server's address baked in.
const env = import.meta.env || {};

/** Where the API lives: '' = same server as the page. No trailing slash. */
export const API_BASE = String(env.VITE_API_BASE || '').replace(/\/+$/, '');

/** True in the itch.io build. */
export const IS_ITCH = env.MODE === 'itch';

/**
 * A shareable link to a screen, e.g. shareUrl('community&id=3').
 * The itch build points links at the self-hosted site, since a link to the
 * itch iframe page would not open the right screen.
 */
export function shareUrl(hash) {
  const base = env.VITE_SHARE_BASE || `${location.origin}${location.pathname}`;
  return `${base}#${hash}`;
}

/** URL of a file from the assets folder, for any base path. */
export const assetUrl = (file) => (env.BASE_URL || '/') + file;
