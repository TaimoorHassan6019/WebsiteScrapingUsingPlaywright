import * as cheerio from 'cheerio';
import type { IParser, ParseResult, SelectorRule, ExportRecord } from '../types/index.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('html-parser');

/**
 * Parses an HTML string and extracts fields based on CSS selector rules.
 * Designed for offline mode where the source is a local HTML file's contents.
 */
export class HtmlParser implements IParser {
  async parse(htmlContent: string, selectors: SelectorRule[]): Promise<ParseResult> {
    const errors: string[] = [];
    const record: ExportRecord = {};

    try {
      const $ = cheerio.load(htmlContent);

      for (const rule of selectors) {
        try {
          const element = $(rule.selector).first();

          if (element.length === 0) {
            logger.debug({ field: rule.field, selector: rule.selector }, 'Selector matched no elements');
            continue;
          }

          let value: string;
          if (rule.attribute) {
            value = element.attr(rule.attribute) ?? '';
          } else {
            value = element.text();
          }

          record[rule.field] = value;
        } catch (err) {
          const msg = `Failed to extract field "${rule.field}": ${err instanceof Error ? err.message : String(err)}`;
          errors.push(msg);
          logger.warn({ field: rule.field, error: msg }, 'Field extraction error');
        }
      }
    } catch (err) {
      const msg = `HTML parsing failed: ${err instanceof Error ? err.message : String(err)}`;
      errors.push(msg);
      logger.error(msg);
    }

    // Only return a record if at least one field was extracted
    const records = Object.keys(record).length > 0 ? [record] : [];

    return { source: 'html-input', records, errors };
  }
}

/**
 * Parses HTML that contains a listing of multiple items.
 * Each item is wrapped in a container matching `itemSelector`.
 * Fields are extracted relative to each container.
 */
export class HtmlListParser implements IParser {
  private itemSelector: string;

  constructor(itemSelector: string) {
    this.itemSelector = itemSelector;
  }

  async parse(htmlContent: string, selectors: SelectorRule[]): Promise<ParseResult> {
    const errors: string[] = [];
    const records: ExportRecord[] = [];

    try {
      const $ = cheerio.load(htmlContent);
      const items = $(this.itemSelector);

      logger.info({ itemCount: items.length, itemSelector: this.itemSelector }, 'Found items in listing');

      items.each((_index, element) => {
        const record: ExportRecord = {};
        const $item = $(element);

        for (const rule of selectors) {
          try {
            const el = $item.find(rule.selector).first();
            if (el.length === 0) continue;

            record[rule.field] = rule.attribute
              ? (el.attr(rule.attribute) ?? '')
              : el.text();
          } catch (err) {
            errors.push(`Field "${rule.field}" extraction failed: ${err instanceof Error ? err.message : String(err)}`);
          }
        }

        if (Object.keys(record).length > 0) {
          records.push(record);
        }
      });
    } catch (err) {
      errors.push(`HTML list parsing failed: ${err instanceof Error ? err.message : String(err)}`);
    }

    return { source: 'html-list-input', records, errors };
  }
}
