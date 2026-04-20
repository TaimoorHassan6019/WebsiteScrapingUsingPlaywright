/**
 * Normalizes text by collapsing whitespace, trimming, and replacing
 * Unicode non-breaking spaces and other whitespace characters with regular spaces.
 */
export function normalizeText(input: string): string {
  if (!input) return '';

  return input
    // Replace various Unicode whitespace characters with regular space
    .replace(/[\u00A0\u1680\u2000-\u200B\u2028\u2029\u202F\u205F\u3000\uFEFF]/g, ' ')
    // Collapse multiple whitespace (including newlines/tabs) into a single space
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes all string values in a record.
 */
export function normalizeRecord(record: Record<string, string>): Record<string, string> {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(record)) {
    normalized[key] = normalizeText(value);
  }
  return normalized;
}
