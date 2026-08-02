// ICAR (Indian Council of Agricultural Research) classifies Indian soils
// into 8 major types. Used everywhere a farmer picks "my soil type" instead
// of a generic Western loamy/sandy/clay texture scale, since these are the
// names an Indian farmer actually recognizes for their region.
export const ICAR_SOIL_TYPES = [
  { value: 'alluvial', label: 'Alluvial (Jalodh)' },
  { value: 'black', label: 'Black / Regur (Kali Mitti)' },
  { value: 'red_yellow', label: 'Red & Yellow (Lal Mitti)' },
  { value: 'laterite', label: 'Laterite' },
  { value: 'arid_desert', label: 'Arid / Desert (Registan)' },
  { value: 'saline_alkaline', label: 'Saline / Alkaline (Usar)' },
  { value: 'peaty_marshy', label: 'Peaty / Marshy (Daldali)' },
  { value: 'forest_mountain', label: 'Forest / Mountain (Parvatiya)' },
  { value: 'unknown', label: 'Not sure / Unknown' },
];
