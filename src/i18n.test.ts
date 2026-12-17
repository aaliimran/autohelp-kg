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
