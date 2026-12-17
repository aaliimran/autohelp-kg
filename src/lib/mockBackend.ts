import type { Backend, Reply } from './backend';
import { MIN_PRICE_SHARE, PROVIDERS, serviceById } from './data';
import { counterOffer } from './negotiation';

const FIRST_OFFER_MS = 1800;
const OFFER_GAP_MS = 1400;
const TYPING_MS = 1300;
const ACCEPT_TO_ENROUTE_MS = 2500;
const TICK_MS = 500;
const TICK_PROGRESS = 0.02;
const JOB_DURATION_MS = 8000;

/** In-browser simulation of providers: answers with timers and a fixed price list. */
export const mockBackend: Backend = {
  watchOffers(order, onOffer) {
    const service = serviceById(order.service)!;
    if (order.price < service.base * MIN_PRICE_SHARE) return () => {};
    // Providers that already answered are skipped, so a reload doesn't reset negotiated prices.
    const timers = PROVIDERS.flatMap((p, i) => order.offers.some((o) => o.providerId === p.id) ? [] : [
      setTimeout(
        () => onOffer({ providerId: p.id, price: service.offers[i], eta: p.eta, distance: p.distance }),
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
