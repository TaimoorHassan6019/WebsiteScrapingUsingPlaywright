import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { runExport } from '../../src/index.js';

const TEST_OUTPUT = path.resolve('./test-output-integration');
const TEST_CONFIG_PATH = path.resolve('./test-config-integration.json');

describe('Offline Export Integration', () => {
  beforeAll(() => {
    // Create a test config that points to fixtures
    const config = {
      projectName: 'integration-test',
      approvedDomain: 'example.com',
      mode: 'offline',
      inputPath: './fixtures',
      outputFolder: TEST_OUTPUT,
      allowedFields: ['title', 'description', 'price', 'category', 'url'],
      primaryKey: 'title',
      maxPages: 10,
      delayRange: [0, 0],
      concurrency: 1,
      headless: true,
      storageStatePath: './storage-state.json',
      selectors: [
        { field: 'title', selector: 'title' },
        { field: 'description', selector: 'description' },
        { field: 'price', selector: 'price' },
        { field: 'category', selector: 'category' },
        { field: 'url', selector: 'url' },
      ],
      dryRun: false,
    };

    fs.writeFileSync(TEST_CONFIG_PATH, JSON.stringify(config, null, 2));
  });

  afterAll(() => {
    // Clean up test artifacts
    if (fs.existsSync(TEST_OUTPUT)) {
      fs.rmSync(TEST_OUTPUT, { recursive: true, force: true });
    }
    if (fs.existsSync(TEST_CONFIG_PATH)) {
      fs.unlinkSync(TEST_CONFIG_PATH);
    }
  });

  it('runs a full offline export pipeline and produces output files', async () => {
    const summary = await runExport({
      configPath: TEST_CONFIG_PATH,
      fresh: true,
    });

    expect(summary.mode).toBe('offline');
    expect(summary.totalExported).toBeGreaterThan(0);

    // Check output files exist
    const csvPath = path.join(TEST_OUTPUT, 'export.csv');
    const jsonPath = path.join(TEST_OUTPUT, 'export.json');
    const summaryPath = path.join(TEST_OUTPUT, 'run_summary.json');

    expect(fs.existsSync(csvPath)).toBe(true);
    expect(fs.existsSync(jsonPath)).toBe(true);
    expect(fs.existsSync(summaryPath)).toBe(true);

    // Verify JSON output contains records
    const exportedRecords = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
    expect(Array.isArray(exportedRecords)).toBe(true);
    expect(exportedRecords.length).toBeGreaterThan(0);

    // Verify CSV has content
    const csvContent = fs.readFileSync(csvPath, 'utf-8');
    expect(csvContent.length).toBeGreaterThan(0);
    expect(csvContent).toContain('title');
  });



  it('supports dry-run mode without writing files', async () => {
    const dryOutput = path.resolve('./test-output-dry');
    const dryConfig = {
      projectName: 'dry-run-test',
      approvedDomain: 'example.com',
      mode: 'offline',
      inputPath: './fixtures',
      outputFolder: dryOutput,
      allowedFields: ['title', 'price'],
      maxPages: 10,
      delayRange: [0, 0],
      concurrency: 1,
      headless: true,
      storageStatePath: './storage-state.json',
      selectors: [
        { field: 'title', selector: 'title' },
        { field: 'price', selector: 'price' },
      ],
      dryRun: true,
    };

    const dryConfigPath = path.resolve('./test-config-dry.json');
    fs.writeFileSync(dryConfigPath, JSON.stringify(dryConfig, null, 2));

    try {
      const summary = await runExport({
        configPath: dryConfigPath,
        fresh: true,
      });

      expect(summary.dryRun).toBe(true);

      // In dry run, CSV and JSON export files should NOT be written
      // (only run_summary.json gets written for logging)
      const csvExists = fs.existsSync(path.join(dryOutput, 'export.csv'));
      const jsonExists = fs.existsSync(path.join(dryOutput, 'export.json'));
      expect(csvExists).toBe(false);
      expect(jsonExists).toBe(false);
    } finally {
      if (fs.existsSync(dryConfigPath)) fs.unlinkSync(dryConfigPath);
      if (fs.existsSync(dryOutput)) fs.rmSync(dryOutput, { recursive: true, force: true });
    }
  });
});
