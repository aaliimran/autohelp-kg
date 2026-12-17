import type { Backend, Reply } from './backend';
import { MIN_PRICE_SHARE, PROVIDERS, serviceById } from './data';
import { DEFAULT_CAR, DEMO_USERS } from './demoUsers';
import { estimateTrip } from './geo';
import { searchPlaces } from './geocoding';
import { counterOffer } from './negotiation';
import { loadPersisted, savePersisted } from './persist';
import { fetchRoute } from './routing';

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const SMS_LATENCY_MS = 900;
const ORDER_LATENCY_MS = 900;
const FIRST_ORDER_NUMBER = 1043;
const FIRST_OFFER_MS = 1800;
const OFFER_GAP_MS = 1400;
const TYPING_MS = 1300;
const ACCEPT_TO_ENROUTE_MS = 2500;
const TICK_MS = 500;
const TICK_PROGRESS = 0.02;
const JOB_DURATION_MS = 8000;

/**
 * In-browser simulation: any 4-digit code signs in, providers answer with timers and a fixed price list.
 * Account data lives in the browser's localStorage (see the store), so the data operations here do nothing.
 */
export const mockBackend: Backend = {
  kind: 'mock',
  codeLength: 4,

  async requestCode() {
    await delay(SMS_LATENCY_MS);
  },

  async verifyCode(phone, code, profile) {
    await delay(SMS_LATENCY_MS);
    if (!/^\d{4}$/.test(code)) throw new Error('Invalid code');
    const provider = profile.role === 'provider';
    return {
      name: profile.register ? profile.name.trim() : DEMO_USERS[profile.role].name,
      phone,
      role: profile.role,
      car: profile.car.trim() || DEFAULT_CAR[profile.role],
      services: provider ? profile.services : undefined,
    };
  },

  async signInAsGuest(role) {
    return DEMO_USERS[role];
  },

  async restoreSession() { return null; },
  async signOut() {},
  async saveProfile() {},
  async loadData() { return null; },
  async saveOrder() {},
  async setFavorite() {},
  async clearHistory() {},

  async createOrder(draft) {
    // Urgent (SOS) requests skip the artificial latency: nobody should wait in an emergency.
    if (!draft.urgent) await delay(ORDER_LATENCY_MS);
    const number = loadPersisted('counter', FIRST_ORDER_NUMBER);
    savePersisted('counter', number + 1);
    return {
      ...draft, id: `AH-${number}`, urgent: !!draft.urgent, status: 'searching',
      offers: [], round: 0, progress: 0, date: new Date().toISOString(),
    };
  },

  route: fetchRoute,

  searchPlaces,

  watchOffers(order, onOffer) {
    const service = serviceById(order.service)!;
    if (order.price < service.base * MIN_PRICE_SHARE) return () => {};
    // Providers that already answered are skipped, so a reload doesn't reset negotiated prices.
    const timers = PROVIDERS.flatMap((p, i) => order.offers.some((o) => o.providerId === p.id) ? [] : [
      setTimeout(
        () => onOffer({ providerId: p.id, price: service.offers[i], ...estimateTrip(p, order.pickup) }),
        FIRST_OFFER_MS + i * OFFER_GAP_MS,
      ),
    ]);
    return () => timers.forEach(clearTimeout);
  },

  reply(offer, proposed) {
    return new Promise<Reply>((resolve) => {
      setTimeout(
        () => resolve(proposed === undefined ? { kind: 'askPrice', price: offer.price } : counterOffer(offer.price, proposed)),
        TYPING_MS,
      );
    });
  },

  watchProgress(order, update) {
    if (order.status === 'accepted') {
      const timer = setTimeout(() => update(() => ({ status: 'enroute' })), ACCEPT_TO_ENROUTE_MS);
      return () => clearTimeout(timer);
    }
    if (order.status === 'enroute') {
      const timer = setInterval(() => update((o) => {
        if (o.status !== 'enroute') return {};
        const progress = Math.min(1, o.progress + TICK_PROGRESS);
        return progress >= 1 ? { progress, status: 'inprogress' } : { progress };
      }), TICK_MS);
      return () => clearInterval(timer);
    }
    if (order.status === 'inprogress') {
      const timer = setTimeout(() => update(() => ({ status: 'completed' })), JOB_DURATION_MS);
      return () => clearTimeout(timer);
    }
    return () => {};
  },
};
