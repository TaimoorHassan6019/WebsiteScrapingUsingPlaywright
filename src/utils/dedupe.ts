import crypto from 'node:crypto';
import type { ExportRecord } from '../types/index.js';
import { createLogger } from './logger.js';

const logger = createLogger('dedupe');

/**
 * Generates a fingerprint hash from all field values in a record.
 * Used as a fallback when no primary key is configured.
 */
export function fingerprint(record: ExportRecord): string {
  const values = Object.keys(record)
    .sort()
    .map((k) => `${k}=${record[k] ?? ''}`)
    .join('|');
  return crypto.createHash('sha256').update(values).digest('hex').slice(0, 16);
}

/**
 * Returns the dedup key for a record: primary key value if available, else fingerprint.
 */
export function dedupeKey(record: ExportRecord, primaryKey?: string): string {
  if (primaryKey && record[primaryKey]) {
    return `pk:${record[primaryKey]}`;
  }
  return `fp:${fingerprint(record)}`;
}

/**
 * Deduplicates an array of records, removing duplicates by primary key or fingerprint.
 * Returns the unique records and the count of duplicates removed.
 */
export function deduplicateRecords(
  records: ExportRecord[],
  primaryKey?: string
): { unique: ExportRecord[]; duplicateCount: number } {
  const seen = new Set<string>();
  const unique: ExportRecord[] = [];
  let duplicateCount = 0;

  for (const record of records) {
    const key = dedupeKey(record, primaryKey);

    if (seen.has(key)) {
      duplicateCount++;
      logger.debug({ key }, 'Duplicate record skipped');
      continue;
    }

    seen.add(key);
    unique.push(record);
  }

  if (duplicateCount > 0) {
    logger.info({ duplicateCount }, 'Duplicates removed');
  }

  return { unique, duplicateCount };
}
