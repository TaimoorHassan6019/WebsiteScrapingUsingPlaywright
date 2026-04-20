import { describe, it, expect } from 'vitest';
import { filterAllowedFields, filterAllowedFieldsBatch } from '../../src/extractors/field-filter.js';

describe('filterAllowedFields', () => {
  it('keeps only allowed fields', () => {
    const record = { title: 'Hello', price: '$10', secret: 'hidden', extra: 'data' };
    const allowed = ['title', 'price'];
    const result = filterAllowedFields(record, allowed);

    expect(result).toEqual({ title: 'Hello', price: '$10' });
    expect(result.secret).toBeUndefined();
    expect(result.extra).toBeUndefined();
  });

  it('returns empty object if no fields match', () => {
    const record = { a: '1', b: '2' };
    const allowed = ['x', 'y'];
    const result = filterAllowedFields(record, allowed);
    expect(result).toEqual({});
  });

  it('handles empty record', () => {
    const result = filterAllowedFields({}, ['title']);
    expect(result).toEqual({});
  });

  it('handles empty allowlist', () => {
    const result = filterAllowedFields({ title: 'Hello' }, []);
    expect(result).toEqual({});
  });
});

describe('filterAllowedFieldsBatch', () => {
  it('filters all records in a batch', () => {
    const records = [
      { title: 'A', price: '$1', secret: 'x' },
      { title: 'B', price: '$2', secret: 'y' },
    ];
    const allowed = ['title', 'price'];
    const results = filterAllowedFieldsBatch(records, allowed);

    expect(results).toHaveLength(2);
    expect(results[0]).toEqual({ title: 'A', price: '$1' });
    expect(results[1]).toEqual({ title: 'B', price: '$2' });
  });
});
