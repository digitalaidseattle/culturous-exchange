import { describe, expect, it } from 'vitest';
import { studentDisplayName } from './studentName';

describe('studentDisplayName', () => {
  it('combines separately stored names', () => {
    expect(studentDisplayName({ name: 'Old Name', first_name: '  Ana María ', last_name: ' de la Cruz ' })).toBe('Ana María de la Cruz');
  });

  it('preserves non-space whitespace like the database function', () => {
    expect(studentDisplayName({ name: 'Old Name', first_name: '	Ana', last_name: 'Smith' })).toBe('	Ana Smith');
  });

  it('falls back to the existing name when either part is missing', () => {
    expect(studentDisplayName({ name: 'Existing Name', first_name: null, last_name: null })).toBe('Existing Name');
    expect(studentDisplayName({ name: 'Existing Name', first_name: 'Ana', last_name: ' ' })).toBe('Existing Name');
  });
});
