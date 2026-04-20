import { describe, it, expect } from 'vitest';
import { normalizeText, normalizeRecord } from '../../src/utils/normalize.js';

describe('normalizeText', () => {
  it('trims leading and trailing whitespace', () => {
    expect(normalizeText('  hello  ')).toBe('hello');
  });

  it('collapses multiple spaces into one', () => {
    expect(normalizeText('hello   world')).toBe('hello world');
  });

  it('collapses newlines and tabs', () => {
    expect(normalizeText('hello\n\t\tworld')).toBe('hello world');
  });

  it('replaces non-breaking spaces (\\u00A0)', () => {
    expect(normalizeText('hello\u00A0world')).toBe('hello world');
  });

  it('replaces en space (\\u2002) and em space (\\u2003)', () => {
    expect(normalizeText('hello\u2002\u2003world')).toBe('hello world');
  });

  it('handles zero-width space (\\u200B)', () => {
    expect(normalizeText('hello\u200Bworld')).toBe('hello world');
  });

  it('returns empty string for empty input', () => {
    expect(normalizeText('')).toBe('');
  });

  it('returns empty string for null-ish input', () => {
    expect(normalizeText(null as unknown as string)).toBe('');
    expect(normalizeText(undefined as unknown as string)).toBe('');
  });

  it('handles string with only whitespace', () => {
    expect(normalizeText('   \t\n  ')).toBe('');
  });

  it('handles complex mixed Unicode whitespace', () => {
    const input = '\u00A0\u2000hello\u2001 \u2002world\u2003\u200B';
    expect(normalizeText(input)).toBe('hello world');
  });
});

describe('normalizeRecord', () => {
  it('normalizes all string values in a record', () => {
    const record = {
      title: '  Hello   World  ',
      description: 'Some\u00A0text\nhere',
      price: '$10.00',
    };
    const result = normalizeRecord(record);
    expect(result.title).toBe('Hello World');
    expect(result.description).toBe('Some text here');
    expect(result.price).toBe('$10.00');
  });

  it('handles empty record', () => {
    expect(normalizeRecord({})).toEqual({});
  });
});
