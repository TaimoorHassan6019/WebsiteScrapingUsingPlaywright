# Safe Data Export

A **compliance-first, browser-assisted data export tool** that extracts operator-approved fields from a controlled web application or from locally saved HTML/JSON snapshots, then saves results to CSV and JSON.

> ⚠️ **This tool is designed for operators who OWN or have EXPLICIT AUTHORIZATION to export data from the target site.** Unauthorized use may violate the Computer Fraud and Abuse Act (CFAA), GDPR, and other regulations.

---

## Features

- **Two operating modes**: Live site via Playwright, or offline local file parsing
- **Compliance guard**: Blocks execution without explicit authorization confirmation
- **Domain lock**: Live mode navigates only within the approved domain
- **Field allowlisting**: Exports only explicitly configured fields
- **Deduplication**: By primary key or content fingerprint
- **Resume support**: Checkpoint-based reruns continue from the last successful record
- **Dry-run mode**: Simulate the full pipeline without writing output
- **Retry with backoff**: Automatic retry on transient failures
- **Rate limiting**: Randomized delays within operator-configured bounds
- **Structured logging**: Clear reasons for every skipped page or blocked extraction
- **Pluggable parsers**: Add new site templates without changing core logic

---

## Quick Start on Windows

### Prerequisites

- **Node.js 20+**: Download from [nodejs.org](https://nodejs.org/)
- **Git** (optional): For cloning the repository

### 1. Install dependencies

```powershell
cd safe-data-export
npm install
```

### 2. Install Playwright browsers

```powershell
npx playwright install chromium
```

### 3. Copy and edit the config file

```powershell
copy config.example.json config.json
```

Edit `config.json` with your actual selectors, approved domain, and allowed fields.

### 4. Run in offline mode (recommended)

Place your HTML or JSON snapshot files in the `./fixtures` directory (or change `inputPath` in config), then:

```powershell
npm run run -- --config config.json --i-own-or-am-authorized
```

### 5. Run in dry-run mode (preview without writing files)

```powershell
npm run run -- --config config.json --i-own-or-am-authorized --dry-run
```

---

## Modes

### Mode A: Offline Snapshot Mode (Default & Recommended)

The safest mode. Parses local HTML or JSON files without opening any website.

1. Export or save pages from your website as `.html` or `.json` files
2. Place them in the directory specified by `inputPath` in your config
3. Run: `npm run run:offline -- --config config.json --i-own-or-am-authorized`

### Mode B: Controlled Live Site Mode

Uses Playwright to navigate a live site using a pre-saved session.

1. **Create a session** (manual login):
   ```powershell
   npm run create-session
   ```
   This opens a browser window. Log in to your site manually, then press Enter in the terminal. Your session is saved to `storage-state.json`.

2. **Run the export**:
   ```powershell
   npm run run:live -- --config config.json --i-own-or-am-authorized
   ```

The tool will:
- Load your saved session (cookies, localStorage)
- Navigate only within the `approvedDomain`
- Block any redirect to an unapproved domain
- Never attempt to bypass bot protection

---

## Configuration

### `config.json` Fields

| Field | Type | Description |
|---|---|---|
| `projectName` | string | Name for this export project |
| `approvedDomain` | string | Domain you own/are authorized to export from |
| `mode` | `"live"` \| `"offline"` | Operating mode |
| `inputPath` | string | Path to local HTML/JSON files (offline mode) |
| `outputFolder` | string | Where output files are saved |
| `allowedFields` | string[] | Fields explicitly approved for export |
| `primaryKey` | string? | Field name used for deduplication |
| `maxPages` | number | Maximum pages to crawl (live mode) |
| `delayRange` | [min, max] | Delay range in ms between requests |
| `concurrency` | number | Max concurrent operations (1–5) |
| `headless` | boolean | Run browser headless in live mode |
| `storageStatePath` | string | Path to Playwright storage state file |
| `selectors` | SelectorRule[] | Extraction rules (see below) |
| `pagination` | object? | Pagination config for live mode |
| `listingUrl` | string? | Starting URL path for live mode |
| `dryRun` | boolean | Simulate without writing output |

### Selector Rules

For HTML (both modes):
```json
{ "field": "title", "selector": "h1.product-title" }
{ "field": "url", "selector": "link[rel='canonical']", "attribute": "href" }
```

For JSON (offline mode):
```json
{ "field": "name", "selector": "product.name" }
{ "field": "price", "selector": "product.details.price" }
```

### Defining Allowed Fields

Only fields listed in `allowedFields` will appear in the output. Any extracted field not in this list is silently dropped with a debug log:

```json
{
  "allowedFields": ["title", "description", "price", "category"]
}
```

---

## Output Files

All output goes to the `outputFolder`:

| File | Description |
|---|---|
| `export.csv` | All valid, deduplicated records in CSV format |
| `export.json` | Same records in JSON format |
| `failed_records.json` | Records that failed validation, with error reasons |
| `run_summary.json` | Statistics: counts, timing, file paths |
| `checkpoint.json` | Resume state for subsequent runs |

---

## CLI Reference

```
npm run run -- --config <path> [options]

Options:
  --config <path>              Path to config JSON file (required)
  --i-own-or-am-authorized     Confirm lawful authorization (required)
  --mode <live|offline>         Override the mode from config
  --dry-run                    Simulate without writing files
  --fresh                      Clear checkpoint and start fresh
  --help                       Show help
```

---

## Project Structure

```
safe-data-export/
├── src/
│   ├── cli/
│   │   ├── index.ts              # CLI entry point
│   │   └── create-session.ts     # Interactive session creator
│   ├── config/
│   │   ├── loader.ts             # Config file loading
│   │   └── schema.ts             # Zod validation schemas
│   ├── compliance/
│   │   └── guard.ts              # Authorization & domain checks
│   ├── browser/
│   │   └── launcher.ts           # Playwright browser setup
│   ├── parsers/
│   │   ├── html-parser.ts        # Cheerio HTML parser
│   │   ├── json-parser.ts        # JSON dot-notation parser
│   │   └── index.ts              # Parser barrel export
│   ├── extractors/
│   │   ├── live-extractor.ts     # Playwright live extraction
│   │   ├── offline-extractor.ts  # Local file extraction
│   │   └── field-filter.ts       # Allowlist enforcement
│   ├── writers/
│   │   ├── csv-writer.ts         # CSV output (PapaParse)
│   │   ├── json-writer.ts        # JSON output
│   │   └── summary-writer.ts     # Run summary
│   ├── utils/
│   │   ├── dedupe.ts             # Deduplication
│   │   ├── normalize.ts          # Text normalization
│   │   ├── retry.ts              # Retry with backoff
│   │   ├── delay.ts              # Rate limiting
│   │   ├── checkpoint.ts         # Resume support
│   │   └── logger.ts             # Pino structured logger
│   ├── types/
│   │   └── index.ts              # TypeScript interfaces
│   └── index.ts                  # Main orchestrator
├── tests/
│   ├── unit/
│   │   ├── normalize.test.ts
│   │   ├── dedupe.test.ts
│   │   ├── parsers.test.ts
│   │   └── field-filter.test.ts
│   └── integration/
│       └── offline-export.test.ts
├── fixtures/                     # Sample HTML/JSON files
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── config.example.json
├── .env.example
└── README.md
```

---

## Running Tests

```powershell
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch
```

---

## Adapting for a Different Site Template

To add a new site template:

1. **Create new fixture files** in `./fixtures/` with HTML from your approved site
2. **Update `config.json`** with the correct:
   - `approvedDomain`
   - `selectors` matching your HTML structure
   - `allowedFields` for the fields you need
3. **For listing pages**, use the `HtmlListParser` by updating `config.pagination.itemLinkSelector`
4. **For complex parsing**, create a new parser class implementing `IParser`:

```typescript
import type { IParser, ParseResult, SelectorRule } from '../types/index.js';

export class MyCustomParser implements IParser {
  async parse(content: string, selectors: SelectorRule[]): Promise<ParseResult> {
    // Your custom extraction logic here
    return { source: 'custom', records: [], errors: [] };
  }
}
```

5. Register your parser in `src/extractors/offline-extractor.ts` for the appropriate file extension

---

## Limitations

- **No CAPTCHA bypass**: The tool cannot solve CAPTCHAs. If your site has them, use offline mode.
- **No anti-bot evasion**: No stealth plugins, fingerprint spoofing, or request manipulation.
- **No credential storage**: Sessions are Playwright storage state files only. No password capture.
- **Single browser**: Concurrency > 1 opens multiple tabs, not browsers. Keep it low.
- **No hidden API discovery**: The tool only accesses URLs you explicitly configure.
- **Windows-first**: Tested on Windows. Should work on macOS/Linux but paths may need adjustment.

---

## Compliance Notes

This tool is designed for **lawful, authorized data export only**. The operator must:

1. Own the target website, OR have explicit written authorization from the owner
2. Comply with the website's Terms of Service
3. Comply with applicable data protection laws (GDPR, CCPA, etc.)
4. Not use this tool to collect personal data without proper legal basis
5. Not use exported data for purposes beyond what was authorized

The `--i-own-or-am-authorized` flag is a **legally meaningful confirmation**. By using it, you affirm that you have the right to export the specified data.

---

## License

MIT
