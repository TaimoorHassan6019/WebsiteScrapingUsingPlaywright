import fs from 'node:fs';
import path from 'node:path';
import Papa from 'papaparse';
import type { ExportRecord } from '../types/index.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('csv-writer');

/**
 * Writes records to a CSV file using PapaParse.
 * Creates the output directory if it doesn't exist.
 */
export function writeCsv(
  records: ExportRecord[],
  outputFolder: string,
  filename: string = 'export.csv'
): string {
  if (records.length === 0) {
    logger.warn('No records to write to CSV');
    return '';
  }

  const outputPath = path.join(outputFolder, filename);
  ensureDir(outputFolder);

  // Collect all unique field names from all records
  const fields = [...new Set(records.flatMap((r) => Object.keys(r)))].sort();

  const csv = Papa.unparse(records, {
    columns: fields,
    header: true,
  });

  fs.writeFileSync(outputPath, csv, 'utf-8');
  logger.info({ path: outputPath, records: records.length, fields: fields.length }, 'CSV written');
  return outputPath;
}

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}
