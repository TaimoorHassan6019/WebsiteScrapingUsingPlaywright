import { describe, it, expect } from 'vitest';
import { fingerprint, dedupeKey, deduplicateRecords } from '../../src/utils/dedupe.js';

describe('fingerprint', () => {
  it('produces a consistent hash for the same record', () => {
    const record = { title: 'Hello', price: '$10' };
    const hash1 = fingerprint(record);
    const hash2 = fingerprint(record);
    expect(hash1).toBe(hash2);
  });

  it('produces different hashes for different records', () => {
    const a = { title: 'Hello', price: '$10' };
    const b = { title: 'World', price: '$20' };
    expect(fingerprint(a)).not.toBe(fingerprint(b));
  });

  it('is order-independent (keys are sorted)', () => {
    const a = { z: '1', a: '2' };
    const b = { a: '2', z: '1' };
    expect(fingerprint(a)).toBe(fingerprint(b));
  });

  it('returns a 16-character hex string', () => {
    const hash = fingerprint({ title: 'Test' });
    expect(hash).toMatch(/^[a-f0-9]{16}$/);
  });
});

describe('dedupeKey', () => {
  it('uses primary key when available', () => {
    const record = { id: '123', title: 'Hello' };
    expect(dedupeKey(record, 'id')).toBe('pk:123');
  });

  it('falls back to fingerprint when primary key is missing', () => {
    const record = { title: 'Hello' };
    const key = dedupeKey(record, 'id');
    expect(key).toMatch(/^fp:[a-f0-9]{16}$/);
  });

  it('falls back to fingerprint when no primary key configured', () => {
    const record = { title: 'Hello' };
    const key = dedupeKey(record);
    expect(key).toMatch(/^fp:[a-f0-9]{16}$/);
  });
});

describe('deduplicateRecords', () => {
  it('removes duplicate records by primary key', () => {
    const records = [
      { id: '1', title: 'First' },
      { id: '2', title: 'Second' },
      { id: '1', title: 'First Duplicate' },
    ];
    const { unique, duplicateCount } = deduplicateRecords(records, 'id');
    expect(unique).toHaveLength(2);
    expect(duplicateCount).toBe(1);
    expect(unique[0].title).toBe('First');
    expect(unique[1].title).toBe('Second');
  });

  it('removes duplicate records by fingerprint when no primary key', () => {
    const records = [
      { title: 'Hello', price: '$10' },
      { title: 'World', price: '$20' },
      { title: 'Hello', price: '$10' },
    ];
    const { unique, duplicateCount } = deduplicateRecords(records);
    expect(unique).toHaveLength(2);
    expect(duplicateCount).toBe(1);
  });

  it('returns all records when there are no duplicates', () => {
    const records = [
      { id: '1', title: 'First' },
      { id: '2', title: 'Second' },
      { id: '3', title: 'Third' },
    ];
    const { unique, duplicateCount } = deduplicateRecords(records, 'id');
    expect(unique).toHaveLength(3);
    expect(duplicateCount).toBe(0);
  });

  it('handles empty input', () => {
    const { unique, duplicateCount } = deduplicateRecords([]);
    expect(unique).toHaveLength(0);
    expect(duplicateCount).toBe(0);
  });
});
