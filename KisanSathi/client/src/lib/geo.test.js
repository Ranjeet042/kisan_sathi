import { describe, it, expect } from 'vitest';
import { distanceKm } from './geo.js';

describe('distanceKm', () => {
  it('is zero for the same point', () => {
    expect(distanceKm(28.6139, 77.209, 28.6139, 77.209)).toBe(0);
  });

  it('matches the known Delhi -> Mumbai great-circle distance', () => {
    const d = distanceKm(28.6139, 77.209, 19.076, 72.8777);
    expect(d).toBeGreaterThan(1130);
    expect(d).toBeLessThan(1180);
  });

  it('is symmetric', () => {
    const ab = distanceKm(26.8467, 80.9462, 22.5726, 88.3639);
    const ba = distanceKm(22.5726, 88.3639, 26.8467, 80.9462);
    expect(ab).toBeCloseTo(ba, 9);
  });

  it('handles points across the equator and prime meridian', () => {
    expect(distanceKm(0, 0, 0, 1)).toBeCloseTo(111.19, 1);
    expect(distanceKm(-10, -20, 10, 20)).toBeGreaterThan(0);
  });

  it('returns null when any coordinate is missing or not a number', () => {
    expect(distanceKm(undefined, 77, 28, 77)).toBeNull();
    expect(distanceKm(28, null, 28, 77)).toBeNull();
    expect(distanceKm(28, 77, '19', 72)).toBeNull();
    expect(distanceKm(28, 77, NaN, 72)).toBeNull();
  });
});
