import { describe, it, expect } from 'vitest';
import { assetUrl } from './assetUrl.js';

// With no VITE_API_BASE_URL set in tests the base is "/api", so the server
// origin resolves to "" and local paths are returned unchanged.
describe('assetUrl', () => {
  it('returns an empty string for a missing path', () => {
    expect(assetUrl('')).toBe('');
    expect(assetUrl(null)).toBe('');
    expect(assetUrl(undefined)).toBe('');
  });

  it('returns absolute (Cloudinary) URLs unchanged', () => {
    const url = 'https://res.cloudinary.com/demo/image/upload/v1/listing.jpg';
    expect(assetUrl(url)).toBe(url);
    expect(assetUrl('http://example.com/a.png')).toBe('http://example.com/a.png');
    expect(assetUrl('HTTPS://EXAMPLE.COM/a.png')).toBe('HTTPS://EXAMPLE.COM/a.png');
  });

  it('keeps a server-relative upload path rooted at /', () => {
    expect(assetUrl('/uploads/listings/xyz.jpg')).toBe('/uploads/listings/xyz.jpg');
  });

  it('adds the missing leading slash to a bare path', () => {
    expect(assetUrl('uploads/listings/xyz.jpg')).toBe('/uploads/listings/xyz.jpg');
  });
});
