import { describe, expect, it } from 'vitest';
import { formatPhone, toE164 } from './phone';

describe('toE164', () => {
  it('strips spaces and keeps the plus', () => {
    expect(toE164('+996 700 123 456')).toBe('+996700123456');
  });

  it('adds the plus when it is missing and ignores other punctuation', () => {
    expect(toE164('996 (700) 123-456')).toBe('+996700123456');
  });
});

describe('formatPhone', () => {
  it('groups a Kyrgyz number for display', () => {
    expect(formatPhone('+996700123456')).toBe('+996 700 123 456');
  });

  it('is the inverse of toE164', () => {
    expect(formatPhone(toE164('+996 555 987 654'))).toBe('+996 555 987 654');
  });

  it('leaves other numbers alone', () => {
    expect(formatPhone('+79161234567')).toBe('+79161234567');
    expect(formatPhone('')).toBe('');
  });
});
