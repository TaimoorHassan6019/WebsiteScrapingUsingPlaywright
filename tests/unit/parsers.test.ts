import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { HtmlParser, HtmlListParser } from '../../src/parsers/html-parser.js';
import { JsonParser } from '../../src/parsers/json-parser.js';
import type { SelectorRule } from '../../src/types/index.js';

const FIXTURES_DIR = path.resolve('./fixtures');

describe('HtmlParser', () => {
  const parser = new HtmlParser();

  const detailSelectors: SelectorRule[] = [
    { field: 'title', selector: 'h1.product-title' },
    { field: 'description', selector: 'div.product-description' },
    { field: 'price', selector: 'span.product-price' },
    { field: 'category', selector: 'span.product-category' },
    { field: 'url', selector: 'link[rel="canonical"]', attribute: 'href' },
  ];

  it('extracts fields from a detail page', async () => {
    const html = fs.readFileSync(path.join(FIXTURES_DIR, 'sample-detail.html'), 'utf-8');
    const result = await parser.parse(html, detailSelectors);

    expect(result.records).toHaveLength(1);
    expect(result.errors).toHaveLength(0);

    const record = result.records[0];
    expect(record.title).toBe('Wireless Bluetooth Headphones');
    expect(record.price).toBe('$79.99');
    expect(record.category).toBe('Electronics');
    expect(record.url).toBe('https://example.com/products/wireless-headphones');
    expect(record.description).toContain('noise-cancelling');
  });

  it('handles missing selectors gracefully', async () => {
    const html = '<html><body><h1>Hello</h1></body></html>';
    const selectors: SelectorRule[] = [
      { field: 'title', selector: 'h1' },
      { field: 'missing', selector: '.does-not-exist' },
    ];
    const result = await parser.parse(html, selectors);

    expect(result.records).toHaveLength(1);
    expect(result.records[0].title).toBe('Hello');
    expect(result.records[0].missing).toBeUndefined();
  });

  it('extracts attributes when specified', async () => {
    const html = '<html><body><a id="link" href="https://example.com">Click</a></body></html>';
    const selectors: SelectorRule[] = [
      { field: 'link', selector: '#link', attribute: 'href' },
    ];
    const result = await parser.parse(html, selectors);

    expect(result.records[0].link).toBe('https://example.com');
  });
});

describe('HtmlListParser', () => {
  it('extracts multiple records from a listing page', async () => {
    const html = fs.readFileSync(path.join(FIXTURES_DIR, 'sample-listing.html'), 'utf-8');
    const parser = new HtmlListParser('.product-card');

    const selectors: SelectorRule[] = [
      { field: 'title', selector: '.product-title' },
      { field: 'description', selector: '.product-description' },
      { field: 'price', selector: '.product-price' },
      { field: 'category', selector: '.product-category' },
      { field: 'url', selector: '.product-link', attribute: 'href' },
    ];

    const result = await parser.parse(html, selectors);

    expect(result.records).toHaveLength(3);
    expect(result.records[0].title).toBe('Wireless Bluetooth Headphones');
    expect(result.records[1].title).toBe('Ergonomic Mechanical Keyboard');
    expect(result.records[2].title).toBe('Adjustable Standing Desk');
    expect(result.records[2].price).toBe('$399.99');
  });
});

describe('JsonParser', () => {
  const parser = new JsonParser();

  it('extracts fields from a JSON array', async () => {
    const json = fs.readFileSync(path.join(FIXTURES_DIR, 'sample-data.json'), 'utf-8');
    const selectors: SelectorRule[] = [
      { field: 'title', selector: 'title' },
      { field: 'description', selector: 'description' },
      { field: 'price', selector: 'price' },
      { field: 'category', selector: 'category' },
      { field: 'url', selector: 'url' },
    ];

    const result = await parser.parse(json, selectors);

    expect(result.records).toHaveLength(3);
    expect(result.records[0].title).toBe('USB-C Charging Cable');
    expect(result.records[0].price).toBe('$12.99');
    expect(result.records[1].title).toBe('Laptop Backpack');
    expect(result.records[2].title).toBe('Wireless Mouse');
  });

  it('handles nested JSON paths', async () => {
    const json = JSON.stringify({
      product: {
        name: 'Widget',
        details: {
          price: '$9.99',
          category: 'Gadgets',
        },
      },
    });

    const selectors: SelectorRule[] = [
      { field: 'name', selector: 'product.name' },
      { field: 'price', selector: 'product.details.price' },
      { field: 'category', selector: 'product.details.category' },
    ];

    const result = await parser.parse(json, selectors);

    expect(result.records).toHaveLength(1);
    expect(result.records[0].name).toBe('Widget');
    expect(result.records[0].price).toBe('$9.99');
  });

  it('returns empty records for invalid JSON', async () => {
    const result = await parser.parse('not json', []);
    expect(result.records).toHaveLength(0);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});
