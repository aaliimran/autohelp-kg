import { mockBackend } from './mockBackend';
import type { CounterKind } from './negotiation';
import type { Offer, Order } from './types';

/** What a provider answers. `askPrice` means the customer did not propose a price. */
export interface Reply { kind: CounterKind | 'askPrice'; price: number }

/**
 * Everything the app needs from the other side of the marketplace.
 * The store talks only to this interface and does not know whether providers are real.
 * Events carry data, not text: the store turns them into the user's language.
 */
export interface Backend {
  /** Providers answer an open order one by one. Returns a function that stops listening. */
  watchOffers(order: Order, onOffer: (offer: Offer) => void): () => void;
  /** A provider replies to a message, or to a price proposal when `proposed` is set. */
  reply(offer: Offer, proposed?: number): Promise<Reply>;
  /** Moves an accepted order through enroute, inprogress and completed. Returns a function that stops it. */
  watchProgress(order: Order, update: (change: (o: Order) => Partial<Order>) => void): () => void;
}

/** The single place to swap the simulation for a real implementation (Supabase, REST, websockets). */
export const backend: Backend = mockBackend;
