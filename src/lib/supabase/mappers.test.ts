import { describe, expect, it } from 'vitest';
import { PLACES } from '../data';
import type { Order } from '../types';
import { changesFromOrder, isFinished, orderFromRow, userFromProfile, type OrderRow } from './mappers';

const row: OrderRow = {
  id: 'AH-1043', service: 'tow', pickup: PLACES[0], destination: PLACES[6], description: 'не заводится', price: 1500,
  agreed: null, urgent: false, status: 'searching', provider_id: null, rating: null, offers: null, round: 0, progress: 0,
  created_at: '2026-12-18T09:00:00.000Z',
};

describe('orderFromRow', () => {
  it('turns nulls into missing values and a missing offer list into an empty one', () => {
    const order = orderFromRow(row);
    expect(order).toMatchObject({ id: 'AH-1043', status: 'searching', offers: [], date: '2026-12-18T09:00:00.000Z' });
    expect(order.agreed).toBeUndefined();
    expect(order.providerId).toBeUndefined();
    expect(order.rating).toBeUndefined();
  });

  it('keeps the values of an order that is under way', () => {
    const order = orderFromRow({ ...row, status: 'enroute', provider_id: 'p2', agreed: 1200, progress: 0.4, offers: [{ providerId: 'p2', price: 1200, eta: 9, distance: 2 }] });
    expect(order).toMatchObject({ status: 'enroute', providerId: 'p2', agreed: 1200, progress: 0.4 });
    expect(order.offers).toHaveLength(1);
  });

  it('omits the destination when there is none', () => {
    expect(orderFromRow({ ...row, service: 'battery', destination: null }).destination).toBeUndefined();
  });
});

describe('changesFromOrder', () => {
  const order: Order = { ...orderFromRow(row), photo: 'data:image/png;base64,AAAA', status: 'accepted', providerId: 'p1', agreed: 1300 };

  it('never includes the photo or anything that does not change', () => {
    const changes = changesFromOrder(order);
    expect(Object.keys(changes).sort()).toEqual(['agreed', 'offers', 'price', 'progress', 'provider_id', 'rating', 'round', 'status']);
  });

  it('writes missing optional values as null so they can be cleared', () => {
    expect(changesFromOrder({ ...order, agreed: undefined, providerId: undefined })).toMatchObject({ agreed: null, provider_id: null, rating: null });
  });

  it('round-trips with orderFromRow', () => {
    const changes = changesFromOrder(order);
    const back = orderFromRow({ ...row, ...changes });
    expect(back).toMatchObject({ status: 'accepted', providerId: 'p1', agreed: 1300, price: order.price });
  });
});

describe('isFinished', () => {
  it('is true only for completed and cancelled orders', () => {
    expect(isFinished('completed')).toBe(true);
    expect(isFinished('cancelled')).toBe(true);
    for (const s of ['searching', 'accepted', 'enroute', 'inprogress'] as const) expect(isFinished(s)).toBe(false);
  });
});

describe('userFromProfile', () => {
  it('formats the phone and keeps the services only for providers', () => {
    const client = userFromProfile({ id: 'u1', name: 'Айбек', phone: '+996700123456', car: 'Camry', role: 'client', services: ['fuel'] });
    expect(client).toEqual({ id: 'u1', name: 'Айбек', phone: '+996 700 123 456', car: 'Camry', role: 'client', services: undefined });
    const provider = userFromProfile({ id: 'u2', name: 'Бакыт', phone: null, car: 'Probox', role: 'provider', services: ['tow', 'tire'] });
    expect(provider).toMatchObject({ phone: '', role: 'provider', services: ['tow', 'tire'] });
  });
});
