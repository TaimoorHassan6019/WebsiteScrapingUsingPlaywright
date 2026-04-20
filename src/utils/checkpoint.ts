import fs from 'node:fs';
import path from 'node:path';
import type { CheckpointState } from '../types/index.js';
import { createLogger } from './logger.js';

const logger = createLogger('checkpoint');

const CHECKPOINT_FILENAME = 'checkpoint.json';

/**
 * Manages checkpoint state for resumable export runs.
 * Tracks which sources (URLs or file paths) have been processed.
 */
export class CheckpointManager {
  private state: CheckpointState;
  private filePath: string;

  constructor(outputFolder: string) {
    this.filePath = path.join(outputFolder, CHECKPOINT_FILENAME);
    this.state = this.load();
  }

  private load(): CheckpointState {
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as CheckpointState;
        logger.info(
          { processed: parsed.processedSources.length },
          'Resuming from checkpoint'
        );
        return parsed;
      } catch {
        logger.warn('Corrupt checkpoint file, starting fresh');
      }
    }
    return { processedSources: [], lastUpdated: new Date().toISOString() };
  }

  /** Check if a source has already been processed */
  isProcessed(source: string): boolean {
    return this.state.processedSources.includes(source);
  }

  /** Mark a source as processed and persist to disk */
  markProcessed(source: string): void {
    if (!this.state.processedSources.includes(source)) {
      this.state.processedSources.push(source);
      this.state.lastUpdated = new Date().toISOString();
      this.save();
    }
  }

  /** Get the count of already-processed sources */
  get processedCount(): number {
    return this.state.processedSources.length;
  }

  /** Reset the checkpoint (for fresh runs) */
  reset(): void {
    this.state = { processedSources: [], lastUpdated: new Date().toISOString() };
    this.save();
    logger.info('Checkpoint reset');
  }

  private save(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), 'utf-8');
  }
}
