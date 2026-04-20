#!/usr/bin/env node
import 'dotenv/config';
import { Command } from 'commander';
import { runExport } from '../index.js';

const program = new Command();

program
  .name('safe-data-export')
  .description('Data export tool for your websites')
  .version('1.0.0')
  .requiredOption('--config <path>', 'Path to the project config JSON file')
  .option('--mode <mode>', 'Override mode: "live" or "offline"')
  .option('--dry-run', 'Simulate the export without writing files')
  .option('--fresh', 'Ignore checkpoint and start a fresh run')
  .action(async (opts) => {
    try {
      const summary = await runExport({
        configPath: opts.config as string,
        dryRun: opts.dryRun as boolean | undefined,
        mode: opts.mode as 'live' | 'offline' | undefined,
        fresh: opts.fresh as boolean | undefined,
      });

      process.exit(summary.totalFailed > 0 ? 1 : 0);
    } catch (error) {
      console.error(
        '\n❌ Export failed:',
        error instanceof Error ? error.message : String(error)
      );
      process.exit(2);
    }
  });

program.parse();
