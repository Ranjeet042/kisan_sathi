import { describe, it, expect } from 'vitest';
import { estimateSoilType, SOIL_BY_STATE } from './soilByState.js';
import { ICAR_SOIL_TYPES } from './icarSoilTypes.js';

describe('estimateSoilType', () => {
  it('maps well-known agro-geography correctly', () => {
    expect(estimateSoilType('Punjab').value).toBe('alluvial');
    expect(estimateSoilType('Maharashtra').value).toBe('black');
    expect(estimateSoilType('Kerala').value).toBe('laterite');
    expect(estimateSoilType('Rajasthan').value).toBe('arid_desert');
    expect(estimateSoilType('Sikkim').value).toBe('forest_mountain');
  });

  it('is case-insensitive and ignores surrounding whitespace', () => {
    expect(estimateSoilType('  punjab ').value).toBe('alluvial');
    expect(estimateSoilType('TAMIL NADU').value).toBe('red_yellow');
  });

  it('returns a farmer-facing label alongside the ICAR value', () => {
    const { value, label } = estimateSoilType('Bihar');
    const icar = ICAR_SOIL_TYPES.find((s) => s.value === value);
    expect(icar).toBeDefined();
    expect(label).toBe(icar.label);
  });

  it('returns null for an empty or unknown state', () => {
    expect(estimateSoilType('')).toBeNull();
    expect(estimateSoilType(null)).toBeNull();
    expect(estimateSoilType(undefined)).toBeNull();
    expect(estimateSoilType('Atlantis')).toBeNull();
  });

  it('only maps states to values that exist in the ICAR catalog', () => {
    const icarValues = new Set(ICAR_SOIL_TYPES.map((s) => s.value));
    for (const [state, value] of Object.entries(SOIL_BY_STATE)) {
      expect(icarValues.has(value), `${state} -> ${value}`).toBe(true);
    }
  });
});
