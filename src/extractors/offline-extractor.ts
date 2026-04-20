import fs from 'node:fs';
import path from 'node:path';
import type { ProjectConfig, ExportRecord, ParseResult } from '../types/index.js';
import { HtmlParser } from '../parsers/html-parser.js';
import { JsonParser } from '../parsers/json-parser.js';
import { CheckpointManager } from '../utils/checkpoint.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('offline-extractor');

/**
 * Extracts records from local HTML or JSON files in the configured input path.
 * Supports recursive directory scanning and checkpoint-based resume.
 */
export async function extractOffline(
  config: ProjectConfig,
  checkpoint: CheckpointManager
): Promise<{ records: ExportRecord[]; errors: string[]; skipped: number }> {
  const inputDir = path.resolve(config.inputPath);

  if (!fs.existsSync(inputDir)) {
    throw new Error(`Input path does not exist: ${inputDir}`);
  }

  const files = collectFiles(inputDir);
  logger.info({ fileCount: files.length, inputDir }, 'Found input files');

  const htmlParser = new HtmlParser();
  const jsonParser = new JsonParser();

  const allRecords: ExportRecord[] = [];
  const allErrors: string[] = [];
  let skipped = 0;

  for (const filePath of files) {
    // Resume support: skip already-processed files
    if (checkpoint.isProcessed(filePath)) {
      logger.debug({ file: filePath }, 'Skipping already-processed file');
      skipped++;
      continue;
    }

    const ext = path.extname(filePath).toLowerCase();
    let result: ParseResult;

    try {
      const content = fs.readFileSync(filePath, 'utf-8');

      if (ext === '.html' || ext === '.htm') {
        result = await htmlParser.parse(content, config.selectors);
      } else if (ext === '.json') {
        result = await jsonParser.parse(content, config.selectors);
      } else {
        logger.debug({ file: filePath, ext }, 'Skipping unsupported file type');
        skipped++;
        continue;
      }

      result.source = filePath;

      if (result.records.length > 0) {
        allRecords.push(...result.records);
        logger.info({ file: filePath, records: result.records.length }, 'Extracted records');
      }

      if (result.errors.length > 0) {
        allErrors.push(...result.errors.map((e) => `[${filePath}] ${e}`));
      }

      // Mark as processed for checkpoint
      if (!config.dryRun) {
        checkpoint.markProcessed(filePath);
      }
    } catch (err) {
      const msg = `Failed to process ${filePath}: ${err instanceof Error ? err.message : String(err)}`;
      allErrors.push(msg);
      logger.error({ file: filePath }, msg);
    }
  }

  return { records: allRecords, errors: allErrors, skipped };
}

/**
 * Recursively collects all files from a directory.
 */
function collectFiles(dir: string): string[] {
  const results: string[] = [];

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }

  return results.sort();
}
