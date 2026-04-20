import fs from 'node:fs';
import path from 'node:path';
import { ProjectConfigSchema } from './schema.js';
import type { ProjectConfig } from '../types/index.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('config');

/**
 * Loads and validates a project config file.
 * Merges CLI overrides on top of the parsed config.
 */
export function loadConfig(
  configPath: string,
  overrides: Partial<ProjectConfig> = {}
): ProjectConfig {
  const absolutePath = path.resolve(configPath);

  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Config file not found: ${absolutePath}`);
  }

  logger.info({ path: absolutePath }, 'Loading config file');

  const raw = fs.readFileSync(absolutePath, 'utf-8');

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`Config file is not valid JSON: ${absolutePath}`);
  }

  // Merge CLI overrides
  const merged = { ...(parsed as Record<string, unknown>), ...stripUndefined(overrides) };

  const result = ProjectConfigSchema.safeParse(merged);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Config validation failed:\n${issues}`);
  }

  logger.info({ projectName: result.data.projectName, mode: result.data.mode }, 'Config loaded');
  return result.data as ProjectConfig;
}

/** Remove undefined keys so they don't overwrite config file values */
function stripUndefined(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result;
}
