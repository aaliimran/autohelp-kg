import type { SupabaseClient } from '@supabase/supabase-js';
import type { Backend } from '../backend';
import { DEFAULT_CAR, DEMO_USERS } from '../demoUsers';
import { toE164 } from '../phone';
import type { ProfileInput, User } from '../types';
import { changesFromOrder, isFinished, orderFromRow, userFromProfile, type OrderRow, type ProfileRow } from './mappers';

// Supabase phone auth sends 6-digit codes. Until an SMS provider is connected, only the test numbers
// configured in the Supabase dashboard can sign in (their codes are fixed, nothing is sent).
const CODE_LENGTH = 6;

const FINISHED = ['completed', 'cancelled'];

/** Where the session is kept in the browser. Fixed, so that signing out can always remove it. */
export const AUTH_STORAGE_KEY = 'autohelp-auth';

/** Throws when a Supabase call failed, so callers can use plain try/catch. */
function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

/**
 * Real accounts, orders and favourites on Supabase. Everything else (providers, routes, search) comes from `base`.
 * Data is protected by row level security: see supabase/migrations.
 */
export function createSupabaseBackend(client: SupabaseClient, base: Backend): Backend {
  const getProfile = async (userId: string): Promise<ProfileRow | null> => {
    const { data, error } = await client.from('profiles').select('*').eq('id', userId).maybeSingle();
    check(error);
    return data as ProfileRow | null;
  };

  /** A database trigger creates an empty profile for every new auth user; this fills it in. */
  const completeProfile = async (userId: string, fields: Partial<Omit<ProfileRow, 'id'>>): Promise<User> => {
    const { data, error } = await client.from('profiles').update(fields).eq('id', userId).select().single();
    check(error);
    return userFromProfile(data as ProfileRow);
  };

  return {
    ...base,
    kind: 'supabase',
    codeLength: CODE_LENGTH,

    async requestCode(phone) {
      const { error } = await client.auth.signInWithOtp({ phone: toE164(phone) });
      check(error);
    },

    async verifyCode(phone, code, profile: ProfileInput) {
      const e164 = toE164(phone);
      const { data, error } = await client.auth.verifyOtp({ phone: e164, token: code, type: 'sms' });
      check(error);
      const userId = data.user?.id;
      if (!userId) throw new Error('Sign-in returned no user');

      const existing = await getProfile(userId);
      // An existing, filled-in profile is kept when signing in; it is only replaced when registering.
      if (existing?.name && !profile.register) return userFromProfile(existing);
      return completeProfile(userId, {
        name: profile.name.trim() || existing?.name || 'Пользователь',
        car: profile.car.trim() || DEFAULT_CAR[profile.role],
        role: profile.role,
        services: profile.role === 'provider' ? profile.services : [],
      });
    },

    async signInAsGuest(role) {
      const { data, error } = await client.auth.signInAnonymously();
      check(error);
      const userId = data.user?.id;
      if (!userId) throw new Error('Sign-in returned no user');
      const demo = DEMO_USERS[role];
      return completeProfile(userId, { name: demo.name, phone: demo.phone, car: demo.car, role, services: demo.services ?? [] });
    },

    async restoreSession() {
      const { data } = await client.auth.getSession();
      const userId = data.session?.user.id;
      if (!userId) return null;
      const profile = await getProfile(userId);
      return profile ? userFromProfile(profile) : null;
    },

    async signOut() {
      try {
        await client.auth.signOut({ scope: 'local' });
      } finally {
        // supabase-js removes the session only after the server answers. If that fails (no network) or the page is
        // reloaded first, the person would still be signed in, so the stored session is always removed here.
        try { localStorage.removeItem(AUTH_STORAGE_KEY); } catch { /* storage unavailable: nothing to remove */ }
      }
    },

    async saveProfile(user) {
      if (!user.id) return;
      await completeProfile(user.id, { name: user.name.trim(), car: user.car.trim() });
    },

    async loadData() {
      const [orders, favorites] = await Promise.all([
        client.from('orders').select('*').order('created_at', { ascending: false }),
        client.from('favorites').select('provider_id'),
      ]);
      check(orders.error);
      check(favorites.error);
      const all = ((orders.data ?? []) as OrderRow[]).map(orderFromRow);
      return {
        history: all.filter((o) => isFinished(o.status)),
        order: all.find((o) => !isFinished(o.status)) ?? null, // newest first, so this is the most recent active order
        favorites: (favorites.data ?? []).map((row: { provider_id: string }) => row.provider_id),
      };
    },

    async createOrder(draft) {
      const { data, error } = await client.from('orders')
        .insert({ service: draft.service, pickup: draft.pickup, destination: draft.destination ?? null, description: draft.description, price: draft.price, urgent: !!draft.urgent })
        .select().single();
      check(error);
      return orderFromRow(data as OrderRow);
    },

    async saveOrder(order) {
      const { error } = await client.from('orders').update(changesFromOrder(order)).eq('id', order.id);
      check(error);
    },

    async setFavorite(providerId, favorite) {
      const { error } = favorite
        ? await client.from('favorites').upsert({ provider_id: providerId }, { onConflict: 'user_id,provider_id', ignoreDuplicates: true })
        : await client.from('favorites').delete().eq('provider_id', providerId);
      check(error);
    },

    async clearHistory() {
      const { error } = await client.from('orders').delete().in('status', FINISHED);
      check(error);
    },
  };
}
