import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { mockBackend } from '../mockBackend';
import { PLACES } from '../data';
import type { Order, ProfileInput } from '../types';
import { AUTH_STORAGE_KEY, createSupabaseBackend } from './backend';

type Result = { data?: unknown; error?: { message: string } | null };

/**
 * A stand-in for the Supabase client. It records every call and answers from `results[table]`.
 * Real behaviour (row level security, constraints) is covered by the integration check against a real project.
 */
function fakeClient(options: { results?: Record<string, Result>; auth?: Record<string, unknown> } = {}) {
  const calls: { table: string; op: string; payload?: unknown; filters: [string, unknown][] }[] = [];
  const from = (table: string) => {
    const call = { table, op: 'select', payload: undefined as unknown, filters: [] as [string, unknown][] };
    calls.push(call);
    const builder: Record<string, unknown> = {};
    const chain = (name: string) => (...args: unknown[]) => {
      if (['select', 'insert', 'update', 'upsert', 'delete'].includes(name) && !(name === 'select' && call.op !== 'select')) {
        call.op = name === 'select' ? call.op : name;
        call.payload = args[0];
      }
      if (['eq', 'in'].includes(name)) call.filters.push([`${name}:${String(args[0])}`, args[1]]);
      return builder;
    };
    for (const name of ['select', 'insert', 'update', 'upsert', 'delete', 'eq', 'in', 'order', 'single', 'maybeSingle']) builder[name] = chain(name);
    builder.then = (resolve: (r: Result) => unknown) => resolve(options.results?.[table] ?? { data: null, error: null });
    return builder;
  };
  const auth = { signInWithOtp: vi.fn(async () => ({ error: null })), verifyOtp: vi.fn(), signInAnonymously: vi.fn(), getSession: vi.fn(), signOut: vi.fn(async () => ({ error: null })), ...options.auth };
  return { client: { from, auth } as unknown as SupabaseClient, calls, auth };
}

const profileRow = { id: 'u1', name: 'Айбек', phone: '+996700123456', car: 'Camry', role: 'client', services: [] };
const input = (overrides: Partial<ProfileInput> = {}): ProfileInput => ({ name: '', role: 'client', car: '', services: ['fuel'], register: false, ...overrides });

describe('createSupabaseBackend', () => {
  it('keeps the simulated providers, routes and search from the base backend', () => {
    const { client } = fakeClient();
    const backend = createSupabaseBackend(client, mockBackend);
    expect(backend.kind).toBe('supabase');
    expect(backend.watchOffers).toBe(mockBackend.watchOffers);
    expect(backend.searchPlaces).toBe(mockBackend.searchPlaces);
    expect(backend.codeLength).toBe(6);
  });
});

describe('sign-in', () => {
  it('asks for a code for the number in international format', async () => {
    const { client, auth } = fakeClient();
    await createSupabaseBackend(client, mockBackend).requestCode('+996 700 123 456');
    expect(auth.signInWithOtp).toHaveBeenCalledWith({ phone: '+996700123456' });
  });

  it('turns an auth error into an exception', async () => {
    const { client } = fakeClient({ auth: { signInWithOtp: vi.fn(async () => ({ error: { message: 'SMS provider is not configured' } })) } });
    await expect(createSupabaseBackend(client, mockBackend).requestCode('+996 700 123 456')).rejects.toThrow('SMS provider is not configured');
  });

  it('signs in with the code and keeps an existing profile when logging in', async () => {
    const { client, calls } = fakeClient({
      results: { profiles: { data: profileRow, error: null } },
      auth: { verifyOtp: vi.fn(async () => ({ data: { user: { id: 'u1' } }, error: null })) },
    });
    const user = await createSupabaseBackend(client, mockBackend).verifyCode('+996 700 123 456', '123456', input());
    expect(user).toMatchObject({ id: 'u1', name: 'Айбек', phone: '+996 700 123 456' });
    expect(calls.some((c) => c.op === 'update')).toBe(false); // nothing was overwritten
  });

  it('saves the form details when registering, and only to the signed-in user\'s own row', async () => {
    const { client, calls } = fakeClient({
      results: { profiles: { data: { ...profileRow, name: 'Нурлан', role: 'provider', car: 'Isuzu Elf', services: ['tow'] }, error: null } },
      auth: { verifyOtp: vi.fn(async () => ({ data: { user: { id: 'u1' } }, error: null })) },
    });
    const user = await createSupabaseBackend(client, mockBackend)
      .verifyCode('+996 700 123 456', '123456', input({ name: ' Нурлан ', role: 'provider', car: 'Isuzu Elf', services: ['tow'], register: true }));
    const update = calls.find((c) => c.op === 'update')!;
    expect(update.payload).toEqual({ name: 'Нурлан', car: 'Isuzu Elf', role: 'provider', services: ['tow'] });
    expect(update.filters).toContainEqual(['eq:id', 'u1']);
    expect(user).toMatchObject({ name: 'Нурлан', role: 'provider', services: ['tow'] });
  });

  it('completes the empty profile of a brand-new account even when logging in', async () => {
    const { client, calls } = fakeClient({
      results: { profiles: { data: { ...profileRow, name: '' }, error: null } },
      auth: { verifyOtp: vi.fn(async () => ({ data: { user: { id: 'u1' } }, error: null })) },
    });
    await createSupabaseBackend(client, mockBackend).verifyCode('+996 700 123 456', '123456', input());
    expect(calls.find((c) => c.op === 'update')!.payload).toMatchObject({ name: 'Пользователь' });
  });

  it('rejects a wrong code', async () => {
    const { client } = fakeClient({ auth: { verifyOtp: vi.fn(async () => ({ data: { user: null }, error: { message: 'Token has expired or is invalid' } })) } });
    await expect(createSupabaseBackend(client, mockBackend).verifyCode('+996 700 123 456', '000000', input())).rejects.toThrow('invalid');
  });

  it('gives a demo visitor a private anonymous account with the demo profile', async () => {
    const { client, calls, auth } = fakeClient({
      results: { profiles: { data: { ...profileRow, id: 'g1', name: 'Бакыт (Помощник)', role: 'provider', services: ['fuel', 'battery', 'tire'] }, error: null } },
      auth: { signInAnonymously: vi.fn(async () => ({ data: { user: { id: 'g1' } }, error: null })) },
    });
    const user = await createSupabaseBackend(client, mockBackend).signInAsGuest('provider');
    expect(auth.signInAnonymously).toHaveBeenCalled();
    expect(calls.find((c) => c.op === 'update')!.filters).toContainEqual(['eq:id', 'g1']);
    expect(user).toMatchObject({ role: 'provider', name: 'Бакыт (Помощник)' });
  });

  it('restores a session, or reports there is none', async () => {
    const withSession = fakeClient({ results: { profiles: { data: profileRow, error: null } }, auth: { getSession: vi.fn(async () => ({ data: { session: { user: { id: 'u1' } } } })) } });
    expect(await createSupabaseBackend(withSession.client, mockBackend).restoreSession()).toMatchObject({ id: 'u1', name: 'Айбек' });

    const without = fakeClient({ auth: { getSession: vi.fn(async () => ({ data: { session: null } })) } });
    expect(await createSupabaseBackend(without.client, mockBackend).restoreSession()).toBeNull();
  });

  it('signs out this device', async () => {
    const { client, auth } = fakeClient();
    await createSupabaseBackend(client, mockBackend).signOut();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('removes the stored session even when the server cannot be reached, so a reload cannot sign the person back in', async () => {
    const stored = new Map([[AUTH_STORAGE_KEY, '{"access_token":"secret"}']]);
    vi.stubGlobal('localStorage', { removeItem: (key: string) => { stored.delete(key); } });
    const { client } = fakeClient({ auth: { signOut: vi.fn(async () => { throw new TypeError('Failed to fetch'); }) } });
    await expect(createSupabaseBackend(client, mockBackend).signOut()).rejects.toThrow('Failed to fetch');
    expect(stored.has(AUTH_STORAGE_KEY)).toBe(false);
    vi.unstubAllGlobals();
  });

  it('does not fail when the browser storage is unavailable', async () => {
    vi.stubGlobal('localStorage', { removeItem: () => { throw new Error('blocked'); } });
    const { client } = fakeClient();
    await expect(createSupabaseBackend(client, mockBackend).signOut()).resolves.toBeUndefined();
    vi.unstubAllGlobals();
  });
});

describe('account data', () => {
  const orderRow = (id: string, status: string, created: string) => ({
    id, service: 'battery', pickup: PLACES[0], destination: null, description: '', price: 600, agreed: null, urgent: false,
    status, provider_id: null, rating: null, offers: [], round: 0, progress: 0, created_at: created,
  });

  it('splits orders into history and the active order, newest first, and lists favourites', async () => {
    const { client } = fakeClient({
      results: {
        orders: { data: [orderRow('AH-1046', 'searching', '3'), orderRow('AH-1045', 'completed', '2'), orderRow('AH-1044', 'cancelled', '1')], error: null },
        favorites: { data: [{ provider_id: 'p1' }, { provider_id: 'p3' }], error: null },
      },
    });
    const data = await createSupabaseBackend(client, mockBackend).loadData();
    expect(data!.order?.id).toBe('AH-1046');
    expect(data!.history.map((o) => o.id)).toEqual(['AH-1045', 'AH-1044']);
    expect(data!.favorites).toEqual(['p1', 'p3']);
  });

  it('has no active order when every order is finished', async () => {
    const { client } = fakeClient({ results: { orders: { data: [orderRow('AH-1', 'completed', '1')], error: null }, favorites: { data: [], error: null } } });
    expect((await createSupabaseBackend(client, mockBackend).loadData())!.order).toBeNull();
  });

  it('fails loudly when the database cannot be read', async () => {
    const { client } = fakeClient({ results: { orders: { data: null, error: { message: 'permission denied' } }, favorites: { data: [], error: null } } });
    await expect(createSupabaseBackend(client, mockBackend).loadData()).rejects.toThrow('permission denied');
  });

  it('creates an order without sending an id or an owner: the database assigns both', async () => {
    const { client, calls } = fakeClient({ results: { orders: { data: orderRow('AH-1043', 'searching', '1'), error: null } } });
    const order = await createSupabaseBackend(client, mockBackend)
      .createOrder({ service: 'battery', pickup: PLACES[0], description: 'x', price: 600, photo: 'data:image/png;base64,AAAA' });
    const insert = calls.find((c) => c.op === 'insert')!;
    expect(Object.keys(insert.payload as object).sort()).toEqual(['description', 'destination', 'pickup', 'price', 'service', 'urgent']);
    expect(order).toMatchObject({ id: 'AH-1043', status: 'searching' });
  });

  it('saves only the changing columns of an order, for that order', async () => {
    const { client, calls } = fakeClient();
    const order = { ...({ id: 'AH-1043', service: 'battery', pickup: PLACES[0], description: '', price: 600, urgent: false, status: 'accepted', offers: [], round: 0, progress: 0, date: '' } as Order), photo: 'data:x', providerId: 'p1', agreed: 550 };
    await createSupabaseBackend(client, mockBackend).saveOrder(order);
    const update = calls.find((c) => c.op === 'update')!;
    expect(update.payload).toMatchObject({ status: 'accepted', provider_id: 'p1', agreed: 550 });
    expect(update.payload).not.toHaveProperty('photo');
    expect(update.filters).toContainEqual(['eq:id', 'AH-1043']);
  });

  it('adds and removes favourites', async () => {
    const { client, calls } = fakeClient();
    const backend = createSupabaseBackend(client, mockBackend);
    await backend.setFavorite('p2', true);
    await backend.setFavorite('p2', false);
    expect(calls[0]).toMatchObject({ table: 'favorites', op: 'upsert', payload: { provider_id: 'p2' } });
    expect(calls[1]).toMatchObject({ table: 'favorites', op: 'delete' });
    expect(calls[1].filters).toContainEqual(['eq:provider_id', 'p2']);
  });

  it('clears only finished orders', async () => {
    const { client, calls } = fakeClient();
    await createSupabaseBackend(client, mockBackend).clearHistory();
    const del = calls.find((c) => c.op === 'delete')!;
    expect(del.filters).toContainEqual(['in:status', ['completed', 'cancelled']]);
  });

  it('saves the editable profile fields for the signed-in user only', async () => {
    const { client, calls } = fakeClient({ results: { profiles: { data: profileRow, error: null } } });
    const backend = createSupabaseBackend(client, mockBackend);
    await backend.saveProfile({ id: 'u1', name: ' Новое имя ', phone: '', car: 'Camry', role: 'client' });
    expect(calls[0].payload).toEqual({ name: 'Новое имя', car: 'Camry' });
    expect(calls[0].filters).toContainEqual(['eq:id', 'u1']);

    calls.length = 0;
    await backend.saveProfile({ name: 'Без аккаунта', phone: '', car: '', role: 'client' }); // a demo user without an id
    expect(calls).toHaveLength(0);
  });
});
