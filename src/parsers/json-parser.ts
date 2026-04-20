import type { IParser, ParseResult, SelectorRule, ExportRecord } from '../types/index.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('json-parser');

/**
 * Parses a JSON string and extracts fields using dot-notation paths as selectors.
 *
 * Selector format for JSON:
 *   - "field.path" navigates nested objects (e.g., "address.city")
 *   - If the root is an array, each element is treated as a separate record
 *   - If the root is an object with a key matching any selector prefix, it wraps in an array
 */
export class JsonParser implements IParser {
  async parse(jsonContent: string, selectors: SelectorRule[]): Promise<ParseResult> {
    const errors: string[] = [];
    const records: ExportRecord[] = [];

    try {
      const data = JSON.parse(jsonContent) as unknown;

      const items = Array.isArray(data) ? data : [data];

      for (const item of items) {
        if (typeof item !== 'object' || item === null) {
          logger.debug('Skipping non-object item in JSON');
          continue;
        }

        const record: ExportRecord = {};

        for (const rule of selectors) {
          try {
            const value = getNestedValue(item as Record<string, unknown>, rule.selector);
            if (value !== undefined && value !== null) {
              record[rule.field] = String(value);
            }
          } catch (err) {
            errors.push(
              `Field "${rule.field}" extraction failed: ${err instanceof Error ? err.message : String(err)}`
            );
          }
        }

        if (Object.keys(record).length > 0) {
          records.push(record);
        }
      }
    } catch (err) {
      const msg = `JSON parsing failed: ${err instanceof Error ? err.message : String(err)}`;
      errors.push(msg);
      logger.error(msg);
    }

    return { source: 'json-input', records, errors };
  }
}

/**
 * Resolves a dot-notation path against a nested object.
 * e.g., getNestedValue({ a: { b: "c" } }, "a.b") → "c"
 */
function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;

  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }

  return current;
}
