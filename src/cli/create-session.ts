#!/usr/bin/env node
/**
 * Interactive session creation script.
 * Opens a visible browser window so the operator can log in manually.
 * After login, saves the storage state to a local file.
 *
 * Usage:
 *   npm run create-session
 *   npx tsx src/cli/create-session.ts
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const STORAGE_STATE_PATH = path.resolve('./storage-state.json');

async function main() {
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║              SESSION CREATION HELPER                       ║');
  console.log('║                                                            ║');
  console.log('║  A browser window will open. Log in to your website        ║');
  console.log('║  manually. When you are done, return here and press        ║');
  console.log('║  Enter to save your session state.                         ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const domain = await question(rl, 'Enter the domain to log into (e.g., example.com): ');
  if (!domain) {
    console.error('Domain is required.');
    process.exit(1);
  }

  console.log(`\nOpening browser to https://${domain} ...`);

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(`https://${domain}`, { waitUntil: 'domcontentloaded' });

  console.log('\n✅ Browser is open. Log in now.');
  console.log('   When you are finished logging in, come back here and press Enter.\n');

  await question(rl, 'Press Enter after you have logged in...');

  // Save storage state
  const state = await context.storageState();
  fs.writeFileSync(STORAGE_STATE_PATH, JSON.stringify(state, null, 2), 'utf-8');

  console.log(`\n✅ Session saved to: ${STORAGE_STATE_PATH}`);
  console.log('   You can now use this file with the --mode live option.\n');

  await browser.close();
  rl.close();
}

function question(rl: readline.Interface, prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => resolve(answer.trim()));
  });
}

main().catch((err) => {
  console.error('Error:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
