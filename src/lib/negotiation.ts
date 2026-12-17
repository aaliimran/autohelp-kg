export type CounterKind = 'agree' | 'ok' | 'counter' | 'min';

/** The mock provider never goes below this share of its current offer. */
export const NEGOTIATION_FLOOR = 0.85;

export const roundTo50 = (n: number) => Math.round(n / 50) * 50;

/** How a mock provider answers a customer's price proposal against its current offer. */
export function counterOffer(current: number, proposed: number): { kind: CounterKind; price: number } {
  const floor = roundTo50(current * NEGOTIATION_FLOOR);
  if (proposed >= current) return { kind: 'agree', price: current };
  if (proposed >= floor) return { kind: 'ok', price: proposed };
  const price = Math.max(floor, roundTo50((current + proposed) / 2));
  return { kind: price < current ? 'counter' : 'min', price };
}
