import type { Page } from 'playwright';
import type { ProjectConfig, ExportRecord } from '../types/index.js';
import { safeNavigate } from '../browser/launcher.js';
import { CheckpointManager } from '../utils/checkpoint.js';
import { sleep } from '../utils/delay.js';
import { withRetry } from '../utils/retry.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('live-extractor');

/**
 * Extracts records from a live website using Playwright.
 * Navigates through listing pages, collects detail URLs, and extracts fields.
 */
export async function extractLive(
  page: Page,
  config: ProjectConfig,
  checkpoint: CheckpointManager
): Promise<{ records: ExportRecord[]; errors: string[]; skipped: number }> {
  const allRecords: ExportRecord[] = [];
  const allErrors: string[] = [];
  let skipped = 0;

  if (!config.listingUrl) {
    throw new Error('listingUrl is required for live mode extraction');
  }

  const baseUrl = `https://${config.approvedDomain}`;
  const startUrl = config.listingUrl.startsWith('http')
    ? config.listingUrl
    : `${baseUrl}${config.listingUrl}`;

  // Navigate to the listing page
  await withRetry(
    () => safeNavigate(page, startUrl, config.approvedDomain),
    'Navigate to listing page'
  );

  let pageNum = 0;
  const maxPages = config.pagination?.maxPages ?? config.maxPages;

  while (pageNum < maxPages) {
    pageNum++;
    logger.info({ pageNum, maxPages }, 'Processing listing page');

    // If we have item link selectors, collect detail URLs
    if (config.pagination?.itemLinkSelector) {
      const detailUrls = await collectDetailUrls(page, config);

      for (const detailUrl of detailUrls) {
        if (checkpoint.isProcessed(detailUrl)) {
          logger.debug({ url: detailUrl }, 'Skipping already-processed URL');
          skipped++;
          continue;
        }

        try {
          await sleep(config.delayRange[0], config.delayRange[1]);

          await withRetry(
            () => safeNavigate(page, detailUrl, config.approvedDomain),
            `Navigate to detail: ${detailUrl}`
          );

          const record = await extractFieldsFromPage(page, config);
          if (Object.keys(record).length > 0) {
            allRecords.push(record);
          }

          if (!config.dryRun) {
            checkpoint.markProcessed(detailUrl);
          }
        } catch (err) {
          const msg = `Failed to extract from ${detailUrl}: ${err instanceof Error ? err.message : String(err)}`;
          allErrors.push(msg);
          logger.error(msg);
        }
      }
    } else {
      // Extract directly from the listing page
      const record = await extractFieldsFromPage(page, config);
      if (Object.keys(record).length > 0) {
        allRecords.push(record);
      }
    }

    // Try to go to next page
    if (config.pagination?.nextSelector && pageNum < maxPages) {
      const hasNext = await navigateToNextPage(page, config);
      if (!hasNext) {
        logger.info({ pageNum }, 'No more pages to process');
        break;
      }
      await sleep(config.delayRange[0], config.delayRange[1]);
    } else {
      break;
    }
  }

  return { records: allRecords, errors: allErrors, skipped };
}

/** Collect detail page URLs from a listing page */
async function collectDetailUrls(page: Page, config: ProjectConfig): Promise<string[]> {
  const selector = config.pagination?.itemLinkSelector;
  if (!selector) return [];

  const hrefs = await page.$$eval(selector, (elements) =>
    elements
      .map((el) => (el as HTMLAnchorElement).href)
      .filter((href) => href && href.length > 0)
  );

  const baseUrl = `https://${config.approvedDomain}`;
  const fullUrls = hrefs.map((href) => {
    if (href.startsWith('http')) return href;
    return `${baseUrl}${href.startsWith('/') ? '' : '/'}${href}`;
  });

  logger.info({ count: fullUrls.length }, 'Collected detail URLs from listing page');
  return fullUrls;
}

/** Extract configured fields from the current page */
async function extractFieldsFromPage(
  page: Page,
  config: ProjectConfig
): Promise<ExportRecord> {
  const record: ExportRecord = {};

  for (const rule of config.selectors) {
    try {
      const element = await page.$(rule.selector);
      if (!element) {
        logger.debug({ field: rule.field, selector: rule.selector }, 'Selector matched no elements');
        continue;
      }

      let value: string;
      if (rule.attribute) {
        value = (await element.getAttribute(rule.attribute)) ?? '';
      } else {
        value = (await element.textContent()) ?? '';
      }

      record[rule.field] = value;
    } catch (err) {
      logger.warn(
        { field: rule.field, error: err instanceof Error ? err.message : String(err) },
        'Field extraction failed on live page'
      );
    }
  }

  return record;
}

/** Click the next-page button and wait for navigation. Returns false if not found. */
async function navigateToNextPage(page: Page, config: ProjectConfig): Promise<boolean> {
  const selector = config.pagination?.nextSelector;
  if (!selector) return false;

  const nextButton = await page.$(selector);
  if (!nextButton) return false;

  const isDisabled = await nextButton.getAttribute('disabled');
  if (isDisabled !== null) return false;

  try {
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }),
      nextButton.click(),
    ]);
    return true;
  } catch {
    logger.warn('Next page navigation failed or timed out');
    return false;
  }
}
