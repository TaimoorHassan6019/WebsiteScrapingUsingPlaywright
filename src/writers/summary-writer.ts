import fs from 'node:fs';
import path from 'node:path';
import type { RunSummary } from '../types/index.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('summary-writer');

/**
 * Writes a run summary to a JSON file.
 */
export function writeRunSummary(
  summary: RunSummary,
  outputFolder: string,
  filename: string = 'run_summary.json'
): string {
  const outputPath = path.join(outputFolder, filename);
  ensureDir(outputFolder);

  fs.writeFileSync(outputPath, JSON.stringify(summary, null, 2), 'utf-8');
  logger.info({ path: outputPath }, 'Run summary written');

  // Also print a human-readable summary to the console
  console.log('\n' + '='.repeat(60));
  console.log('  RUN SUMMARY');
  console.log('='.repeat(60));
  console.log(`  Project:      ${summary.projectName}`);
  console.log(`  Mode:         ${summary.mode}`);
  console.log(`  Dry Run:      ${summary.dryRun}`);
  console.log(`  Started:      ${summary.startedAt}`);
  console.log(`  Finished:     ${summary.finishedAt}`);
  console.log(`  Processed:    ${summary.totalProcessed}`);
  console.log(`  Exported:     ${summary.totalExported}`);
  console.log(`  Failed:       ${summary.totalFailed}`);
  console.log(`  Duplicates:   ${summary.totalDuplicates}`);
  console.log(`  Skipped:      ${summary.totalSkipped}`);
  if (summary.outputFiles.length > 0) {
    console.log(`  Output Files:`);
    for (const f of summary.outputFiles) {
      console.log(`    - ${f}`);
    }
  }
  console.log('='.repeat(60) + '\n');

  return outputPath;
}

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}
