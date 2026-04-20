/**
 * Shared type definitions for the Safe Data Export tool.
 */

/** Operating mode for the export tool */
export type ExportMode = 'live' | 'offline';

/** A single selector rule mapping a field name to a CSS selector or JSON path */
export interface SelectorRule {
  field: string;
  selector: string;
  /** Optional attribute to extract instead of text content */
  attribute?: string;
}

/** Pagination configuration for live mode */
export interface PaginationConfig {
  /** CSS selector for the "next page" button/link */
  nextSelector: string;
  /** Maximum number of pages to crawl */
  maxPages: number;
  /** Optional: selector for individual item links on listing pages */
  itemLinkSelector?: string;
}

/** Full project configuration */
export interface ProjectConfig {
  projectName: string;
  approvedDomain: string;
  mode: ExportMode;
  inputPath: string;
  outputFolder: string;
  allowedFields: string[];
  primaryKey?: string;
  maxPages: number;
  delayRange: [number, number];
  concurrency: number;
  headless: boolean;
  storageStatePath: string;
  selectors: SelectorRule[];
  pagination?: PaginationConfig;
  /** URL path for the listing page in live mode */
  listingUrl?: string;
  dryRun: boolean;
}

/** A single extracted record — a flat key-value map */
export type ExportRecord = Record<string, string>;

/** Validation result for a single record */
export interface ValidationResult {
  valid: boolean;
  record: ExportRecord;
  errors: string[];
}

/** Summary of a completed export run */
export interface RunSummary {
  projectName: string;
  mode: ExportMode;
  startedAt: string;
  finishedAt: string;
  totalProcessed: number;
  totalExported: number;
  totalFailed: number;
  totalDuplicates: number;
  totalSkipped: number;
  dryRun: boolean;
  outputFiles: string[];
}

/** Checkpoint state for resumable runs */
export interface CheckpointState {
  processedSources: string[];
  lastUpdated: string;
}

/** Result from a parser */
export interface ParseResult {
  source: string;
  records: ExportRecord[];
  errors: string[];
}

/** Parser interface — all parsers implement this */
export interface IParser {
  parse(source: string, selectors: SelectorRule[]): Promise<ParseResult>;
}
