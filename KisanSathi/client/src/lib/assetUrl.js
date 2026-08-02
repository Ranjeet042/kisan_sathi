// Resolves an uploaded-file path (e.g. "/uploads/listings/xyz.jpg", as stored
// by the server) into a URL the browser can actually load.
//
// Cloudinary URLs are already absolute and will be returned as-is.
// Local file paths are prefixed with the server origin.
const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
// Strip a trailing "/api" (or "/api/") to get the bare server origin/base.
const SERVER_ORIGIN = API_BASE.replace(/\/api\/?$/, '');

export function assetUrl(path) {
  if (!path) return '';
  // Cloudinary URLs are already absolute - return as-is
  if (/^https?:\/\//i.test(path)) return path;
  // Local file paths - prepend server origin
  return `${SERVER_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;
}
