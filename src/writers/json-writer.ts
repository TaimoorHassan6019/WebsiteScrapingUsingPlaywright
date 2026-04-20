import fs from 'node:fs';
import path from 'node:path';
import type { ExportRecord } from '../types/index.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('json-writer');

/**
 * Writes records to a JSON file with pretty formatting.
 */
export function writeJson(
  records: ExportRecord[],
  outputFolder: string,
  filename: string = 'export.json'
): string {
  if (records.length === 0) {
    logger.warn('No records to write to JSON');
    return '';
  }

  const outputPath = path.join(outputFolder, filename);
  ensureDir(outputFolder);

  fs.writeFileSync(outputPath, JSON.stringify(records, null, 2), 'utf-8');
  logger.info({ path: outputPath, records: records.length }, 'JSON written');
  return outputPath;
}

/**
 * Writes failed records to a separate JSON file for review.
 */
export function writeFailedRecords(
  records: Array<{ record: ExportRecord; errors: string[] }>,
  outputFolder: string,
  filename: string = 'failed_records.json'
): string {
  if (records.length === 0) {
    return '';
  }

  const outputPath = path.join(outputFolder, filename);
  ensureDir(outputFolder);

  fs.writeFileSync(outputPath, JSON.stringify(records, null, 2), 'utf-8');
  logger.info({ path: outputPath, count: records.length }, 'Failed records written');
  return outputPath;
}

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}
