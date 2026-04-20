import fs from 'node:fs';
import path from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import type { ProjectConfig } from '../types/index.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('browser');

/**
 * Launches a Playwright browser and context with the operator's stored session state.
 * Returns the browser context (not the browser itself) so callers can create pages.
 */
export async function launchBrowser(config: ProjectConfig): Promise<BrowserContext> {
  const statePath = path.resolve(config.storageStatePath);

  if (!fs.existsSync(statePath)) {
    throw new Error(
      `Storage state file not found: ${statePath}\n` +
      'Run "npm run create-session" to log in and save your session first.'
    );
  }

  logger.info({ headless: config.headless }, 'Launching browser');

  const browser = await chromium.launch({
    headless: config.headless,
  });

  const context = await browser.newContext({
    storageState: statePath,
  });

  logger.info('Browser context created with stored session');
  return context;
}

/**
 * Navigates to a URL only if it belongs to the approved domain.
 * Throws if the domain check fails.
 */
export async function safeNavigate(
  page: Page,
  url: string,
  approvedDomain: string,
  timeoutMs: number = 30000
): Promise<void> {
  const { isDomainApproved } = await import('../compliance/guard.js');

  if (!isDomainApproved(url, approvedDomain)) {
    throw new Error(
      `Navigation blocked: "${url}" does not belong to approved domain "${approvedDomain}"`
    );
  }

  logger.info({ url }, 'Navigating to page');
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });

  // Verify we actually landed on the approved domain
  const finalUrl = page.url();
  if (!isDomainApproved(finalUrl, approvedDomain)) {
    throw new Error(
      `Redirect detected to unapproved domain: "${finalUrl}". Navigation aborted.`
    );
  }
}
