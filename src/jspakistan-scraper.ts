/**
 * JSPakistan.com Scraper — Simplified
 * 
 * - Logs in once
 * - Goes to index.php?page=1 .. page=226
 * - Each page has 25 proposals
 * - Clicks VIEW DETAILS (opens new tab), scrapes, closes tab
 * - After each page: close all tabs, open fresh tab for next page
 * - Saves CSV + JSON after every page
 */

import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import Papa from 'papaparse';

// ── Config ─────────────────────────────────────────────────────────
const EMAIL = 'iamtaimor1@gmail.com';
const PASSWORD = '54321aabb';
const START_PAGE = 1;
const END_PAGE = 226;
const PROPOSALS_PER_PAGE = 25;
const OUTPUT_DIR = './output';
const CHECKPOINT_FILE = path.join(OUTPUT_DIR, 'checkpoint.json');
const HEADLESS = false;

// ── Helpers ────────────────────────────────────────────────────────
function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

function rand(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function log(msg: string): void {
  const ts = new Date().toISOString().replace('T', ' ').substring(0, 19);
  console.log(`[${ts}] ${msg}`);
}

function ensureDir(d: string): void {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

// ── Checkpoint ─────────────────────────────────────────────────────
function loadCheckpoint(): number {
  if (fs.existsSync(CHECKPOINT_FILE)) {
    try {
      const cp = JSON.parse(fs.readFileSync(CHECKPOINT_FILE, 'utf-8'));
      return cp.lastCompletedPage || 0;
    } catch { /* ignore */ }
  }
  return 0;
}

function saveCheckpoint(pageNum: number): void {
  ensureDir(OUTPUT_DIR);
  fs.writeFileSync(CHECKPOINT_FILE, JSON.stringify({
    lastCompletedPage: pageNum,
    lastUpdated: new Date().toISOString(),
  }, null, 2));
}

// ── CSV/JSON Save ──────────────────────────────────────────────────
interface ProposalRecord {
  [key: string]: string | number;
}

function appendAndSave(newRecords: ProposalRecord[]): void {
  ensureDir(OUTPUT_DIR);
  const jsonPath = path.join(OUTPUT_DIR, 'export.json');
  const csvPath = path.join(OUTPUT_DIR, 'export.csv');

  let existing: ProposalRecord[] = [];
  if (fs.existsSync(jsonPath)) {
    try { existing = JSON.parse(fs.readFileSync(jsonPath, 'utf-8')); } catch { /* */ }
  }

  // Dedupe by proposalId
  const seen = new Set(existing.map(r => String(r.proposalId)));
  const fresh = newRecords.filter(r => !seen.has(String(r.proposalId)));

  const all = [...existing, ...fresh];
  fs.writeFileSync(jsonPath, JSON.stringify(all, null, 2), 'utf-8');
  fs.writeFileSync(csvPath, Papa.unparse(all), 'utf-8');

  log(`💾 Saved ${all.length} total (${fresh.length} new this page)`);
}

// ── JS to run inside detail page (string to avoid tsx __name issue) ─
const DETAIL_JS = `
(function() {
  function gv(label) {
    var els = document.querySelectorAll('.col-form-label, label, strong, b, th');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var lt = (el.textContent || '').trim().toLowerCase().replace(/[:#]/g, '').trim();
      if (lt === label.toLowerCase() || lt.indexOf(label.toLowerCase()) === 0) {
        var row = el.closest('.row') || el.closest('.form-group') || el.closest('tr') || el.parentElement;
        if (row) {
          var sibs = row.querySelectorAll('div, td, span');
          for (var j = 0; j < sibs.length; j++) {
            if (sibs[j] !== el && !sibs[j].contains(el) && sibs[j] !== el.parentElement) {
              var v = (sibs[j].textContent || '').trim();
              if (v && v !== (el.textContent || '').trim()) return v;
            }
          }
        }
        var p = el.parentElement;
        if (p) {
          var f = (p.textContent || '').trim().replace((el.textContent || '').trim(), '').trim();
          if (f) return f;
        }
      }
    }
    return '';
  }
  return {
    postedBy: gv('Posted By'),
    profileName: gv('Profile Name'),
    age: gv('Age'),
    gender: gv('Gender'),
    maritalStatus: gv('Marital Status'),
    province: gv('Province'),
    city: gv('City'),
    nationality: gv('Nationality'),
    qualification: gv('Qualification'),
    occupation: gv('Occupation'),
    monthlyIncome: gv('Monthly Income'),
    height: gv('Height'),
    complexion: gv('Complexion'),
    religion: gv('Religion'),
    caste: gv('Cast'),
    email: gv('Email ID') || gv('Email'),
    phone: gv('Phone #') || gv('Phone'),
    mobile: gv('Mobile #') || gv('Mobile'),
    office: gv('Office #') || gv('Office'),
  };
})()
`;

// ── JS to extract listing page summary data ────────────────────────
const LISTING_JS = `
(function() {
  var results = [];
  var html = document.body.innerHTML;
  var blocks = html.split(/Proposal ID:\\s*/i).slice(1);
  for (var i = 0; i < blocks.length; i++) {
    var idMatch = blocks[i].match(/^(\\d+)/);
    if (!idMatch) continue;
    var endIdx = blocks[i].indexOf('</form>');
    var chunk = blocks[i].substring(0, endIdx > 0 ? endIdx : 5000);
    var temp = document.createElement('div');
    temp.innerHTML = chunk;
    var text = temp.textContent || '';
    function gf(label) {
      var re = new RegExp(label + '\\\\s*:\\\\s*(.+?)(?=\\\\s{2,}|Age:|Gender:|Height:|Location:|Base:|Qualification:|Caste:|Cast:|Occupation:|Marital Status:|STATUS:|$)', 'i');
      var m = text.match(re);
      return m ? m[1].trim() : '';
    }
    results.push({
      proposalId: idMatch[1],
      age: gf('Age'),
      gender: gf('Gender'),
      height: gf('Height'),
      location: gf('Location') || gf('Base'),
      qualification: gf('Qualification'),
      caste: gf('Caste') || gf('Cast'),
      occupation: gf('Occupation'),
      maritalStatus: gf('Marital Status'),
      status: text.indexOf('Verified') !== -1 ? 'Verified' : (text.indexOf('In process') !== -1 ? 'In process' : '')
    });
  }
  return results;
})()
`;

// ── Main ───────────────────────────────────────────────────────────
async function main(): Promise<void> {
  const startTime = Date.now();

  log('═══════════════════════════════════════════════════');
  log('  JSPakistan.com Scraper');
  log('═══════════════════════════════════════════════════');

  const lastDone = loadCheckpoint();
  const startPage = Math.max(START_PAGE, lastDone + 1);
  if (startPage > START_PAGE) {
    log(`📌 Resuming from page ${startPage}`);
  }

  // Launch browser
  log('🌐 Launching browser...');
  const browser: Browser = await chromium.launch({ headless: HEADLESS });

  try {
    for (let pageNum = startPage; pageNum <= END_PAGE; pageNum++) {
      log(`\n${'─'.repeat(50)}`);
      log(`📖 PAGE ${pageNum} / ${END_PAGE}`);
      log(`${'─'.repeat(50)}`);

      // Fresh context for each page (clean RAM)
      const context: BrowserContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page: Page = await context.newPage();

      try {
        // ── Login ──
        log('🔐 Logging in...');
        await page.goto('https://jspakistan.com/login/', { waitUntil: 'domcontentloaded', timeout: 30000 });
        await sleep(2000);
        await page.fill('#username', EMAIL);
        await page.fill('#password', PASSWORD);
        await page.click('#button');
        await sleep(3000);

        const body = await page.textContent('body') || '';
        if (!body.includes('Welcome') && !body.includes('Logout')) {
          throw new Error('Login failed');
        }
        log('✅ Logged in');

        // ── Navigate to listing page ──
        const listUrl = `https://jspakistan.com/index.php?page=${pageNum}`;
        log(`📄 Loading ${listUrl}`);
        await page.goto(listUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await sleep(2000);

        // Extract summary data from listing
        const summaries = await page.evaluate(LISTING_JS) as ProposalRecord[];
        const btnCount = await page.locator('input[type="image"].btn-img-size').count();
        log(`  Found ${summaries.length} proposals, ${btnCount} view-detail buttons`);

        const count = Math.min(summaries.length, btnCount, PROPOSALS_PER_PAGE);
        const pageRecords: ProposalRecord[] = [];

        // ── For each proposal: click → scrape popup → close popup ──
        for (let i = 0; i < count; i++) {
          const summary = summaries[i] || {};
          log(`  📋 ${i + 1}/${count}: ID ${summary.proposalId || '?'}`);

          try {
            const btn = page.locator('input[type="image"].btn-img-size').nth(i);

            // Click opens new tab (target="_blank")
            const [popup] = await Promise.all([
              page.waitForEvent('popup', { timeout: 15000 }),
              btn.click(),
            ]);

            await popup.waitForLoadState('domcontentloaded', { timeout: 15000 });
            await sleep(1000);

            // Scrape detail page
            const detail = await popup.evaluate(DETAIL_JS) as ProposalRecord;

            // Close the popup immediately
            await popup.close();

            // Merge summary + detail
            const record: ProposalRecord = {
              ...summary,
              ...detail,
              pageNumber: pageNum,
              scrapedAt: new Date().toISOString(),
            };

            pageRecords.push(record);
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            log(`    ❌ Failed: ${msg}`);
            // Still save summary data even if detail fails
            pageRecords.push({
              ...summary,
              pageNumber: pageNum,
              scrapedAt: new Date().toISOString(),
              error: msg,
            });
          }

          // Small delay between proposals
          await sleep(rand(800, 1500));
        }

        // Save this page's records
        appendAndSave(pageRecords);
        saveCheckpoint(pageNum);
        log(`✅ Page ${pageNum} done: ${pageRecords.length} proposals`);

      } finally {
        // ── Close ALL tabs and context (free RAM) ──
        await context.close();
        log('🧹 Closed all tabs for this page');
      }

      // Delay between pages
      if (pageNum < END_PAGE) {
        const d = rand(2000, 4000);
        log(`⏱ Waiting ${d}ms before next page...`);
        await sleep(d);
      }
    }

    const mins = ((Date.now() - startTime) / 60000).toFixed(1);
    log('\n═══════════════════════════════════════════════════');
    log('  ✅ ALL DONE');
    log(`  Pages: ${START_PAGE}–${END_PAGE}`);
    log(`  Time: ${mins} minutes`);
    log('═══════════════════════════════════════════════════');

  } catch (err) {
    log(`❌ Fatal: ${err instanceof Error ? err.message : String(err)}`);
    log('  Re-run to resume from last checkpoint.');
  } finally {
    await browser.close();
    log('🔒 Browser closed');
  }
}

main().catch(console.error);
