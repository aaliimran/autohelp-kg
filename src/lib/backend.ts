import { mockBackend } from './mockBackend';
import type { CounterKind } from './negotiation';
import type { Draft, LatLng, Offer, Order, Place } from './types';

/** What a provider answers. `askPrice` means the customer did not propose a price. */
export interface Reply { kind: CounterKind | 'askPrice'; price: number }

/**
 * Everything the app needs from the other side of the marketplace.
 * The store talks only to this interface and does not know whether providers are real.
 * Events carry data, not text: the store turns them into the user's language.
 */
export interface Backend {
  /** Sends a one-time code by SMS. Rejects if the number cannot be reached. */
  requestCode(phone: string): Promise<void>;
  /** Checks the code. Rejects when it is wrong. */
  verifyCode(phone: string, code: string): Promise<void>;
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

/** The single place to swap the simulation for a real implementation (Supabase, REST, websockets). */
export const backend: Backend = mockBackend;
