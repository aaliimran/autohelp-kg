import { describe, expect, it } from 'vitest';
import { counterOffer, roundTo50 } from './negotiation';

describe('counterOffer', () => {
  it('agrees at the current price when the customer offers the same or more', () => {
    expect(counterOffer(1000, 1000)).toEqual({ kind: 'agree', price: 1000 });
    expect(counterOffer(1000, 1500)).toEqual({ kind: 'agree', price: 1000 });
  });

  it('accepts a proposal inside the 15% discount window', () => {
    expect(counterOffer(1000, 900)).toEqual({ kind: 'ok', price: 900 });
    expect(counterOffer(1000, 850)).toEqual({ kind: 'ok', price: 850 });
  });

  it('counters with the floor when the proposal is too low', () => {
    expect(counterOffer(1000, 500)).toEqual({ kind: 'counter', price: 850 });
  });

  it('reports the minimum when the floor equals the current price', () => {
    expect(counterOffer(50, 10)).toEqual({ kind: 'min', price: 50 });
  });

  it('never goes above the current price or below the floor', () => {
    for (const current of [500, 800, 1100, 1500, 1800]) {
      for (let proposed = 100; proposed <= current * 2; proposed += 50) {
        const { price } = counterOffer(current, proposed);
        expect(price).toBeLessThanOrEqual(current);
        expect(price).toBeGreaterThanOrEqual(roundTo50(current * 0.85));
      }
    }
  });
});
