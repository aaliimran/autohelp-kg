import { createClient } from '@supabase/supabase-js';
import { mockBackend } from './mockBackend';
import type { CounterKind } from './negotiation';
import { AUTH_STORAGE_KEY, createSupabaseBackend } from './supabase/backend';
import type { AccountData, Draft, LatLng, Offer, Order, Place, ProfileInput, User } from './types';

/** What a provider answers. `askPrice` means the customer did not propose a price. */
export interface Reply { kind: CounterKind | 'askPrice'; price: number }

/**
 * Everything the app needs from the other side of the marketplace.
 * The store talks only to this interface and does not know whether accounts and providers are real.
 * Events carry data, not text: the store turns them into the user's language.
 */
export interface Backend {
  /** `mock` keeps everything in this browser; `supabase` keeps accounts, orders and favourites in a real database. */
  readonly kind: 'mock' | 'supabase';
  /** How many digits the SMS code has. */
  readonly codeLength: number;

  /** Sends a one-time code by SMS. Rejects if the number cannot be reached. */
  requestCode(phone: string): Promise<void>;
  /** Checks the code and signs in. Rejects when the code is wrong. With `profile.register` the details are saved. */
  verifyCode(phone: string, code: string, profile: ProfileInput): Promise<User>;
  /** Signs in without a phone number, for the "continue as demo" buttons. Each visitor gets their own separate data. */
  signInAsGuest(role: User['role']): Promise<User>;
  /** The account of an existing session, or `null`. Used to stay signed in after a reload. */
  restoreSession(): Promise<User | null>;
  signOut(): Promise<void>;
  /** Saves the profile fields that can be edited. */
  saveProfile(user: User): Promise<void>;

  /** The signed-in account's history, favourites and active order. `null` when this backend keeps no remote data. */
  loadData(): Promise<AccountData | null>;
  /** Saves the current state of an order (status, price, offers, rating, …). */
  saveOrder(order: Order): Promise<void>;
  setFavorite(providerId: string, favorite: boolean): Promise<void>;
  /** Deletes finished (completed and cancelled) orders. */
  clearHistory(): Promise<void>;

  /** Creates an order in the `searching` state and assigns its id. */
  createOrder(draft: Draft): Promise<Order>;
  /** Places matching a text, nearest to `near` first. Resolves with an empty list when nothing is found or the service is down. */
  searchPlaces(query: string, near: LatLng): Promise<Place[]>;
  /** A driving route between two points. Resolves with a straight line when no route is available. */
  route(from: LatLng, to: LatLng): Promise<LatLng[]>;
  /** Providers answer an open order one by one. Returns a function that stops listening. */
  watchOffers(order: Order, onOffer: (offer: Offer) => void): () => void;
  /** A provider replies to a message, or to a price proposal when `proposed` is set. */
  reply(offer: Offer, proposed?: number): Promise<Reply>;
  /** Moves an accepted order through enroute, inprogress and completed. Returns a function that stops it. */
  watchProgress(order: Order, update: (change: (o: Order) => Partial<Order>) => void): () => void;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * The single place that decides what the app talks to. With a Supabase project configured
 * (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) accounts, orders and favourites are real;
 * otherwise everything is simulated in the browser. Providers are simulated either way.
 */
export const backend: Backend = SUPABASE_URL && SUPABASE_ANON_KEY
  ? createSupabaseBackend(createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { storageKey: AUTH_STORAGE_KEY } }), mockBackend)
  : mockBackend;
