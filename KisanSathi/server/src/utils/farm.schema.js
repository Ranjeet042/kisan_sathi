// Farm profile validation shared by the auth (register / update profile) and
// farms endpoints, which all persist into the same `User.farm` sub-document.
import { z } from 'zod';

export const SOIL_TYPES = [
  'alluvial', 'black', 'red_yellow', 'laterite', 'arid_desert',
  'saline_alkaline', 'peaty_marshy', 'forest_mountain', 'unknown',
];

const baseFarmFields = {
  name: z.string().optional(),
  lat: z.number().optional(),
  lon: z.number().optional(),
  state: z.string().optional(),
  district: z.string().optional(),
  village: z.string().optional(),
  areaHectares: z.number().optional(),
};

// /farms/me writes the farm on its own, so the soil type is checked against
// the known ICAR classes.
export const farmSchema = z.object({
  ...baseFarmFields,
  soilType: z.enum(SOIL_TYPES).optional(),
});

// Auth payloads accept any soil string; the User model normalises it.
export const farmProfileSchema = z.object({
  ...baseFarmFields,
  soilType: z.string().optional(),
});
