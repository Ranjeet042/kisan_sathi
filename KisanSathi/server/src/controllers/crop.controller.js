// crop_controller.js — dynamic crop registration + dedup (spec item 5).
//
// Problem this solves: the Crop catalog is normally seeded once
// (server/src/seed/crops.seed.js) and treated as read-only reference data.
// But a farmer can genuinely grow something not in that seed list (the
// spec's example: Papaya). If a fallback vision AI (Gemini/OpenRouter)
// confidently (>=85%) identifies the crop in the photo, we want that crop
// to exist in the catalog going forward — WITHOUT ever creating "papaya",
// "Papaya", and "PAPAYA" as three separate duplicate rows.

import { Crop } from '../models/Crop.js';

const MIN_CONFIDENCE_TO_REGISTER = 0.90; // 90% confidence threshold for auto-adding new crops to dropdown

// "papaya leaf plant" -> "papaya-leaf-plant" — matches the slug convention
// already used by the seed data (server/src/seed/crops.seed.js).
function slugify(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// "papaya" / "PAPAYA" / "  papaya  " -> "Papaya". Title-cases every word so
// multi-word crop names ("bottle gourd") normalize consistently too.
function toTitleCase(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Ensures a crop exists in the catalog, creating it if a fallback AI
 * identified it with high enough confidence and it isn't already there
 * under any casing/spacing variant.
 *
 * @param {string} rawName - crop name as reported by the AI (any casing)
 * @param {object} opts
 * @param {number} opts.confidence - the AI's confidence (0-1)
 * @param {string} [opts.category] - best-guess catalog category
 * @returns {Promise<{slug: string, created: boolean}|null>} null if not
 *   registered (confidence too low, or invalid/empty name)
 */
export async function registerCropIfNew(rawName, { confidence = 0, category } = {}) {
  const slug = slugify(rawName);
  if (!slug) return null;

  // Always check for an existing match first — dedup applies regardless of
  // confidence, so re-diagnosing an already-known crop never touches the DB.
  const existing = await Crop.findOne({
    $or: [{ slug }, { name: { $regex: `^${escapeRegex(toTitleCase(rawName))}$`, $options: 'i' } }],
  }).lean();
  if (existing) return { slug: existing.slug, created: false };

  if (confidence < MIN_CONFIDENCE_TO_REGISTER) return null;

  const displayName = toTitleCase(rawName);
  try {
    const created = await Crop.create({
      slug,
      name: displayName,
      names: { en: displayName },
      category: VALID_CATEGORIES.has(category) ? category : 'vegetable',
      seasons: [],
      soilTypes: [],
      waterRequirement: 'medium',
      description: `Auto-registered from an AI diagnosis (${Math.round(confidence * 100)}% confidence). Review and fill in agronomic details (seasons, soil types, water needs) when convenient.`,
    });
    // eslint-disable-next-line no-console
    console.log(`[crop_controller] auto-registered new crop "${displayName}" (slug: ${slug}, confidence ${(confidence * 100).toFixed(0)}%)`);
    return { slug: created.slug, created: true };
  } catch (err) {
    // Duplicate-key race (two concurrent diagnoses for the same brand-new
    // crop) — not an error, someone else's request won the insert.
    if (err?.code === 11000) return { slug, created: false };
    // eslint-disable-next-line no-console
    console.error('[crop_controller] failed to auto-register crop:', err?.message || err);
    return null;
  }
}

const VALID_CATEGORIES = new Set(['cereal', 'pulse', 'oilseed', 'vegetable', 'fruit', 'cash', 'fodder', 'spice', 'fibre']);

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
