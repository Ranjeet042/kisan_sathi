// Rough dominant-soil-type-by-state lookup, based on well-known Indian
// agro-geography (alluvial in the Indo-Gangetic belt, black/regur soil
// across the Deccan trap region, laterite along the western/eastern coasts,
// arid soil in Rajasthan, etc) — mapped to ICAR's 8 official soil
// categories (see lib/icarSoilTypes.js), the SAME classification the crop
// catalog (server/src/seed/crops.seed.js) and Register/Profile soil-type
// dropdowns already use.
//
// This is a CONVENIENCE FALLBACK ONLY — real soil varies by district/field,
// not just state. It exists so a farmer who doesn't know their "soil type"
// by name isn't blocked from getting a crop suggestion; whenever they do
// know it (or get an actual soil test done), that always overrides this
// guess.
import { ICAR_SOIL_TYPES } from './icarSoilTypes.js';

const LABEL_BY_VALUE = Object.fromEntries(ICAR_SOIL_TYPES.map((s) => [s.value, s.label]));

export const SOIL_BY_STATE = {
  'Punjab': 'alluvial',
  'Haryana': 'alluvial',
  'Uttar Pradesh': 'alluvial',
  'Bihar': 'alluvial',
  'West Bengal': 'alluvial',
  'Assam': 'alluvial',
  'Delhi': 'alluvial',
  'Chandigarh': 'alluvial',

  'Maharashtra': 'black',
  'Madhya Pradesh': 'black',
  'Gujarat': 'black',
  'Telangana': 'black',
  'Andhra Pradesh': 'black',

  'Karnataka': 'red_yellow',
  'Tamil Nadu': 'red_yellow',
  'Odisha': 'red_yellow',
  'Chhattisgarh': 'red_yellow',
  'Jharkhand': 'red_yellow',

  'Kerala': 'laterite',
  'Goa': 'laterite',

  'Rajasthan': 'arid_desert',

  'Himachal Pradesh': 'forest_mountain',
  'Uttarakhand': 'forest_mountain',
  'Jammu and Kashmir': 'forest_mountain',
  'Ladakh': 'forest_mountain',
  'Sikkim': 'forest_mountain',
  'Arunachal Pradesh': 'forest_mountain',
  'Nagaland': 'forest_mountain',
  'Manipur': 'forest_mountain',
  'Mizoram': 'forest_mountain',
  'Meghalaya': 'forest_mountain',
  'Tripura': 'forest_mountain',
};

// Returns { value, label } — `value` is the exact ICAR soil-type string the
// crop-matching query expects; `label` is what to show the farmer.
export function estimateSoilType(state) {
  if (!state) return null;
  const key = Object.keys(SOIL_BY_STATE).find((s) => s.toLowerCase() === state.trim().toLowerCase());
  if (!key) return null;
  const value = SOIL_BY_STATE[key];
  return { value, label: LABEL_BY_VALUE[value] || value };
}
