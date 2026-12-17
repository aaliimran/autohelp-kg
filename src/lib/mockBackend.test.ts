import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PLACES, PROVIDERS } from './data';
import { mockBackend } from './mockBackend';
import type { Draft, Offer, Order, ProfileInput } from './types';

const makeOrder = (override: Partial<Order> = {}): Order => ({
  id: 'AH-1', service: 'battery', pickup: PLACES[0], description: '', price: 600, urgent: false,
  status: 'searching', offers: [], round: 0, progress: 0, date: '2026-01-01T00:00:00.000Z', ...override,
});

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('watchOffers', () => {
  it('delivers one offer per provider, spaced out over time', () => {
    const offers: Offer[] = [];
    mockBackend.watchOffers(makeOrder(), (o) => offers.push(o));
    vi.advanceTimersByTime(1800);
    expect(offers.map((o) => o.providerId)).toEqual(['p1']);
    vi.advanceTimersByTime(1400);
    expect(offers.map((o) => o.providerId)).toEqual(['p1', 'p2']);
    vi.advanceTimersByTime(1400);
    expect(offers.map((o) => o.providerId)).toEqual(['p1', 'p2', 'p3']);
    expect(offers.map((o) => o.price)).toEqual([600, 500, 800]);
  });

  it('skips providers who already answered, keeping negotiated prices after a reload', () => {
    const answered: Offer = { providerId: 'p1', price: 550, eta: 8, distance: 2.1 };
    const offers: Offer[] = [];
    mockBackend.watchOffers(makeOrder({ offers: [answered] }), (o) => offers.push(o));
    vi.advanceTimersByTime(10_000);
    expect(offers.map((o) => o.providerId)).toEqual(['p2', 'p3']);
  });

  it('sends nothing when the price is far below the usual rate', () => {
    const offers: Offer[] = [];
    mockBackend.watchOffers(makeOrder({ price: 100 }), (o) => offers.push(o));
    vi.advanceTimersByTime(10_000);
    expect(offers).toHaveLength(0);
  });

  it('stops when the returned function is called', () => {
    const offers: Offer[] = [];
    const stop = mockBackend.watchOffers(makeOrder(), (o) => offers.push(o));
    stop();
    vi.advanceTimersByTime(10_000);
    expect(offers).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('covers every provider in the catalogue', () => {
    const offers: Offer[] = [];
    mockBackend.watchOffers(makeOrder(), (o) => offers.push(o));
    vi.advanceTimersByTime(10_000);
    expect(offers).toHaveLength(PROVIDERS.length);
  });
});

describe('reply', () => {
  const offer: Offer = { providerId: 'p1', price: 1000, eta: 8, distance: 2.1 };

  it('asks for a price when none was proposed', async () => {
    const reply = mockBackend.reply(offer);
    await vi.advanceTimersByTimeAsync(1300);
    await expect(reply).resolves.toEqual({ kind: 'askPrice', price: 1000 });
  });

  it('answers a proposal with the negotiation rules', async () => {
    const reply = mockBackend.reply(offer, 900);
    await vi.advanceTimersByTimeAsync(1300);
    await expect(reply).resolves.toEqual({ kind: 'ok', price: 900 });
  });
});

describe('watchProgress', () => {
  /** Applies every change to a local copy, the way the store does. */
  const run = (order: Order) => {
    const state = { order };
    const stop = mockBackend.watchProgress(order, (change) => { state.order = { ...state.order, ...change(state.order) }; });
    return { state, stop };
  };

  it('moves an accepted order to enroute', () => {
    const { state } = run(makeOrder({ status: 'accepted' }));
    vi.advanceTimersByTime(2500);
    expect(state.order.status).toBe('enroute');
  });

  it('drives progress to 1 and then switches to inprogress', () => {
    const { state } = run(makeOrder({ status: 'enroute' }));
    vi.advanceTimersByTime(26_000);
    expect(state.order.progress).toBe(1);
    expect(state.order.status).toBe('inprogress');
  });

  it('completes the job after it has been in progress for a while', () => {
    const { state } = run(makeOrder({ status: 'inprogress', progress: 1 }));
    vi.advanceTimersByTime(8000);
    expect(state.order.status).toBe('completed');
  });

  it('starts no timers for searching or completed orders', () => {
    run(makeOrder({ status: 'searching' }));
    run(makeOrder({ status: 'completed' }));
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cleans up its timer when stopped', () => {
    const { stop } = run(makeOrder({ status: 'enroute' }));
    stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('sign-in', () => {
  it('takes a moment to send the code', async () => {
    let sent = false;
    void mockBackend.requestCode('+996 700 123 456').then(() => { sent = true; });
    await vi.advanceTimersByTimeAsync(899);
    expect(sent).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(sent).toBe(true);
  });

  const login: ProfileInput = { name: '', role: 'client', car: '', services: ['fuel', 'battery'], register: false };
  const registration: ProfileInput = { name: ' Нурлан ', role: 'provider', car: 'Isuzu Elf', services: ['tow'], register: true };

  it('accepts a 4-digit code and returns the account', async () => {
    const result = mockBackend.verifyCode('+996 700 123 456', '1234', login);
    await vi.advanceTimersByTimeAsync(900);
    await expect(result).resolves.toMatchObject({ name: 'Айбек', phone: '+996 700 123 456', role: 'client', services: undefined });
  });

  it('uses the details from the form when registering', async () => {
    const result = mockBackend.verifyCode('+996 555 111 222', '1234', registration);
    await vi.advanceTimersByTimeAsync(900);
    await expect(result).resolves.toMatchObject({ name: 'Нурлан', role: 'provider', car: 'Isuzu Elf', services: ['tow'] });
  });

  it('fills in a default car when none is given', async () => {
    const result = mockBackend.verifyCode('+996 700 123 456', '1234', login);
    await vi.advanceTimersByTimeAsync(900);
    expect((await result).car).toContain('Camry');
  });

  it('rejects a code that is not 4 digits', async () => {
    const result = mockBackend.verifyCode('+996 700 123 456', '12', login);
    const assertion = expect(result).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(900);
    await assertion;
  });

  it('has ready-made demo accounts for both roles', async () => {
    expect(await mockBackend.signInAsGuest('client')).toMatchObject({ name: 'Айбек', role: 'client' });
    expect(await mockBackend.signInAsGuest('provider')).toMatchObject({ role: 'provider', services: ['fuel', 'battery', 'tire'] });
  });

  it('keeps no account data of its own: that stays in the browser', async () => {
    expect(await mockBackend.restoreSession()).toBeNull();
    expect(await mockBackend.loadData()).toBeNull();
  });
});

describe('createOrder', () => {
  const draft: Draft = { service: 'battery', pickup: PLACES[0], description: '', price: 600 };
  const memory = new Map<string, string>();

  beforeEach(() => {
    memory.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value); },
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('numbers orders sequentially and starts them in the searching state', async () => {
    const first = mockBackend.createOrder(draft);
    await vi.advanceTimersByTimeAsync(900);
    const second = mockBackend.createOrder(draft);
    await vi.advanceTimersByTimeAsync(900);
    expect((await first).id).toBe('AH-1043');
    expect((await second).id).toBe('AH-1044');
    expect(await first).toMatchObject({ status: 'searching', urgent: false, offers: [], round: 0, progress: 0 });
  });

  it('skips the artificial delay for urgent requests', async () => {
    const order = await mockBackend.createOrder({ ...draft, urgent: true });
    expect(order.urgent).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('offers depend on where the customer is', () => {
  it('works out distance and arrival time from the pickup place instead of fixed numbers', () => {
    const fromCentre: Offer[] = [];
    const fromAsiaMall: Offer[] = [];
    mockBackend.watchOffers(makeOrder({ pickup: PLACES[0] }), (o) => fromCentre.push(o)); // Ala-Too Square
    mockBackend.watchOffers(makeOrder({ pickup: PLACES[7] }), (o) => fromAsiaMall.push(o)); // Asia Mall
    vi.advanceTimersByTime(10_000);
    // Provider p2 stands right next to Asia Mall, so it is far closer there than to the centre.
    expect(fromAsiaMall[1].providerId).toBe('p2');
    expect(fromAsiaMall[1].eta).toBe(3);
    expect(fromCentre[1].eta).toBeGreaterThan(fromAsiaMall[1].eta);
    expect(fromCentre[1].distance).toBeGreaterThan(fromAsiaMall[1].distance);
  });
});
