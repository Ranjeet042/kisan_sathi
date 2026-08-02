// Helpers for building safe MongoDB $regex filters from user input.

const SPECIAL_CHARS = /[.*+?^${}()|[\]\\]/g;
const MAX_SEARCH_LENGTH = 100;

export function escapeRegex(input) {
  return String(input ?? '').replace(SPECIAL_CHARS, '\\$&');
}

// A case-insensitive "contains" filter that can't be used to inject a regex
// (ReDoS, anchored probing) through a search box.
export function containsRegex(input) {
  return { $regex: escapeRegex(input).slice(0, MAX_SEARCH_LENGTH), $options: 'i' };
}
