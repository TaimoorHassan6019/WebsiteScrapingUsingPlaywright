import path from 'node:path';
import type { ProjectConfig, ExportRecord, RunSummary } from './types/index.js';
import { loadConfig } from './config/loader.js';
import { CheckpointManager } from './utils/checkpoint.js';
import { normalizeRecord } from './utils/normalize.js';
import { deduplicateRecords } from './utils/dedupe.js';
import { filterAllowedFieldsBatch } from './extractors/field-filter.js';
import { extractOffline } from './extractors/offline-extractor.js';
import { writeCsv } from './writers/csv-writer.js';
import { writeJson, writeFailedRecords } from './writers/json-writer.js';
import { writeRunSummary } from './writers/summary-writer.js';
import { createLogger } from './utils/logger.js';

const logger = createLogger('main');

export interface RunOptions {
  configPath: string;
  dryRun?: boolean;
  mode?: 'live' | 'offline';
  fresh?: boolean;
}

/**
 * Main entry point for the export pipeline.
 * Orchestrates: config → compliance → extraction → normalize → filter → dedupe → validate → write
 */
export async function runExport(options: RunOptions): Promise<RunSummary> {
  const startedAt = new Date().toISOString();

  // 1. Load and validate config
  const overrides: Partial<ProjectConfig> = {};
  if (options.dryRun !== undefined) overrides.dryRun = options.dryRun;
  if (options.mode !== undefined) overrides.mode = options.mode;

  const config = loadConfig(options.configPath, overrides);


  // 3. Initialize checkpoint manager
  const outputFolder = path.resolve(config.outputFolder);
  const checkpoint = new CheckpointManager(outputFolder);

  if (options.fresh) {
    checkpoint.reset();
  }

  // 4. Extract records based on mode
  let rawRecords: ExportRecord[] = [];
  let skipped = 0;

  if (config.mode === 'offline') {
    logger.info('Starting offline extraction');
    const result = await extractOffline(config, checkpoint);
    rawRecords = result.records;
    if (result.errors.length > 0) {
      logger.warn({ errorCount: result.errors.length }, 'Extraction completed with errors');
    }
    skipped = result.skipped;
  } else if (config.mode === 'live') {
    logger.info('Starting live extraction');
    const { launchBrowser } = await import('./browser/launcher.js');
    const { extractLive } = await import('./extractors/live-extractor.js');

    const context = await launchBrowser(config);
    try {
      const page = await context.newPage();
      const result = await extractLive(page, config, checkpoint);
      rawRecords = result.records;
      if (result.errors.length > 0) {
        logger.warn({ errorCount: result.errors.length }, 'Extraction completed with errors');
      }
      skipped = result.skipped;
      await page.close();
    } finally {
      await context.close();
    }
  }

  logger.info({ rawCount: rawRecords.length }, 'Extraction complete');

  // 5. Normalize all records
  const normalized = rawRecords.map(normalizeRecord);

  // 6. Filter to allowed fields only
  const filtered = filterAllowedFieldsBatch(normalized, config.allowedFields);

  // 7. Validate records
  const { valid, failed } = validateRecords(filtered, config.allowedFields);

  // 8. Deduplicate
  const { unique, duplicateCount } = deduplicateRecords(valid, config.primaryKey);

  // 9. Write output
  const outputFiles: string[] = [];

  if (config.dryRun) {
    logger.info({ records: unique.length }, 'DRY RUN — skipping file writes');
    console.log('\n[DRY RUN] Would export the following records:');
    console.log(JSON.stringify(unique.slice(0, 5), null, 2));
    if (unique.length > 5) {
      console.log(`  ... and ${unique.length - 5} more records`);
    }
  } else {
    const csvPath = writeCsv(unique, outputFolder);
    if (csvPath) outputFiles.push(csvPath);

    const jsonPath = writeJson(unique, outputFolder);
    if (jsonPath) outputFiles.push(jsonPath);

    if (failed.length > 0) {
      const failedPath = writeFailedRecords(failed, outputFolder);
      if (failedPath) outputFiles.push(failedPath);
    }
  }

  // 10. Build and write run summary
  const summary: RunSummary = {
    projectName: config.projectName,
    mode: config.mode,
    startedAt,
    finishedAt: new Date().toISOString(),
    totalProcessed: rawRecords.length + skipped,
    totalExported: unique.length,
    totalFailed: failed.length,
    totalDuplicates: duplicateCount,
    totalSkipped: skipped,
    dryRun: config.dryRun,
    outputFiles,
  };

  if (!config.dryRun) {
    const summaryPath = writeRunSummary(summary, outputFolder);
    outputFiles.push(summaryPath);
  } else {
    // Print summary even for dry runs
    writeRunSummary(summary, outputFolder);
  }

  return summary;
}

/** Validate records: ensure at least one allowed field has a non-empty value */
function validateRecords(
  records: ExportRecord[],
  allowedFields: string[]
): {
  valid: ExportRecord[];
  failed: Array<{ record: ExportRecord; errors: string[] }>;
} {
  const valid: ExportRecord[] = [];
  const failed: Array<{ record: ExportRecord; errors: string[] }> = [];

  for (const record of records) {
    const errors: string[] = [];

    // Check that at least one allowed field has a non-empty value
    const hasValue = allowedFields.some(
      (field) => record[field] !== undefined && record[field].trim().length > 0
    );

    if (!hasValue) {
      errors.push('Record has no non-empty values for any allowed field');
    }

    if (errors.length > 0) {
      failed.push({ record, errors });
    } else {
      valid.push(record);
    }
  }

  if (failed.length > 0) {
    logger.warn({ failedCount: failed.length }, 'Some records failed validation');
  }

  return { valid, failed };
}
