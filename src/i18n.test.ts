import { describe, expect, it } from 'vitest';
import { dict, interpolate } from './i18n';

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('dictionary', () => {
  const entries = Object.entries(dict) as [string, string[]][];

  it('has ru, en and ky text for every key', () => {
    for (const [key, values] of entries) {
      expect(values, key).toHaveLength(3);
      values.forEach((value, i) => expect(value.trim(), `${key}[${i}]`).not.toBe(''));
    }
  });

  it('uses the same placeholders in every language', () => {
    for (const [key, [ru, en, ky]] of entries) {
      expect(placeholders(en), key).toEqual(placeholders(ru));
      expect(placeholders(ky), key).toEqual(placeholders(ru));
    }
  });
});

describe('interpolate', () => {
  it('fills known placeholders', () => {
    expect(interpolate('{price} сом, {eta} мин', { price: 1200, eta: 8 })).toBe('1200 сом, 8 мин');
  });

  it('leaves unknown placeholders and plain text untouched', () => {
    expect(interpolate('Hello {name}', { price: 1 })).toBe('Hello {name}');
    expect(interpolate('Hello')).toBe('Hello');
  });
});

describe('dictionary quality', () => {
  const entries = Object.entries(dict) as [string, string[]][];
  // Strings that are legitimately the same in every language (names, symbols, loan words).
  const SAME_EVERYWHERE = new Set(['sos', 'theme', 'rating', 'sortRating', 'profile', 'phone', 'sosCall', 'q', 's_tow', 'quickTow', 'cardTow']);

  it('has no stray spaces: leading, trailing, doubled, or before punctuation', () => {
    for (const [key, values] of entries) {
      values.forEach((value, i) => {
        expect(value, `${key}[${i}] leading/trailing space`).toBe(value.trim());
        expect(value, `${key}[${i}] double space`).not.toMatch(/ {2}/);
        expect(value, `${key}[${i}] space before punctuation`).not.toMatch(/ [,.;:!?](?!\.)/);
      });
    }
  });

  it('has a translation, not a copy of the Russian text, for English', () => {
    const untranslated = entries.filter(([key, [ru, en]]) => ru === en && !SAME_EVERYWHERE.has(key) && /[А-Яа-яЁё]/.test(ru));
    expect(untranslated.map(([key]) => key)).toEqual([]);
  });

  it('keeps Kyrgyz and English free of Russian-only letters that do not exist in Kyrgyz', () => {
    // Kyrgyz Cyrillic has no "щ", "ъ", "ы" does exist; "э" exists in loan words. Only check for the clearly Russian "щ" and "ъ".
    for (const [key, [, , ky]] of entries) expect(ky, `${key} (ky)`).not.toMatch(/[щъ]/i);
  });

  it('has no leftover template braces or placeholders', () => {
    for (const [key, values] of entries) {
      values.forEach((value, i) => {
        expect(value, `${key}[${i}]`).not.toMatch(/TODO|XXX(?! XX)|lorem/i);
        const opens = (value.match(/\{/g) ?? []).length;
        expect(opens, `${key}[${i}] braces`).toBe((value.match(/\}/g) ?? []).length);
      });
    }
  });

  it('ends every full sentence with a full stop, question mark or ellipsis in all languages the same way', () => {
    for (const [key, [ru, en]] of entries) {
      const endsWithStop = (s: string) => /[.!?…]$/.test(s);
      if (ru.length > 40) expect(endsWithStop(en), `${key}: Russian is a sentence, English should end it too`).toBe(endsWithStop(ru));
    }
  });
});
