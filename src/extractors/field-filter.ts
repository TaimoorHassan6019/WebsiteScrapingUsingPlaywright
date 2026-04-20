import type { ExportRecord } from '../types/index.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('field-filter');

/**
 * Filters a record to include only fields present in the allowlist.
 * Any fields not in the allowlist are dropped and logged.
 */
export function filterAllowedFields(
  record: ExportRecord,
  allowedFields: string[]
): ExportRecord {
  const allowSet = new Set(allowedFields);
  const filtered: ExportRecord = {};

  for (const [key, value] of Object.entries(record)) {
    if (allowSet.has(key)) {
      filtered[key] = value;
    } else {
      logger.debug({ field: key }, 'Field dropped — not in allowlist');
    }
  }

  return filtered;
}

/**
 * Filters an array of records, applying the field allowlist to each.
 */
export function filterAllowedFieldsBatch(
  records: ExportRecord[],
  allowedFields: string[]
): ExportRecord[] {
  return records.map((r) => filterAllowedFields(r, allowedFields));
}
