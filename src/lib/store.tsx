import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { dict, langIndex, type Key, type Lang } from '../i18n';
import { PROVIDERS, SEED_HISTORY, serviceById } from './data';
import { usePersistentState } from './persist';
import type { Message, Offer, Order, Place, ServiceId } from './types';

export interface User {
  name: string;
  phone: string;
  car: string;
  role: 'client' | 'provider';
  services?: ServiceId[];
}

export interface Draft { service: ServiceId; pickup: Place; destination?: Place; description: string; photo?: string; price: number; urgent?: boolean }

const roundTo50 = (n: number) => Math.round(n / 50) * 50;
const MONEY_LOCALE: Record<Lang, string> = { ru: 'ru-RU', en: 'en-GB', ky: 'ru-RU' };

function useAppState() {
  // Everything except `typing` survives a page reload. The photo is not stored: base64 would blow the localStorage quota.
  const [lang, setLang] = usePersistentState<Lang>('lang', 'ru');
  const [user, setUser] = usePersistentState<User | null>('user', null);
  const [order, setOrder] = usePersistentState<Order | null>('order', null, (o) => o && { ...o, photo: undefined });
  const [history, setHistory] = usePersistentState<Order[]>('history', SEED_HISTORY);
  const [favorites, setFavorites] = usePersistentState<string[]>('favorites', ['p3']);
  const [chats, setChats] = usePersistentState<Record<string, Message[]>>('chats', {});
  const [typing, setTyping] = useState<string | null>(null);
  const [pickup, setPickup] = usePersistentState<Place | null>('pickup', null);
  const [notifications, setNotifications] = usePersistentState('notifications', true);
  const [counter, setCounter] = usePersistentState('counter', 1043);
  const orderRef = useRef(order);
  orderRef.current = order;

  const t = (key: Key, vars?: Record<string, string | number>) => {
    const text = dict[key][langIndex[lang]];
    return vars ? text.replace(/\{(\w+)\}/g, (match, name: string) => String(vars[name] ?? match)) : text;
  };
  const money = (n: number) => `${n.toLocaleString(MONEY_LOCALE[lang])} ${t('kgs')}`;

  const patch = (id: string, fn: (o: Order) => Partial<Order>) =>
    setOrder((o) => (o && o.id === id ? { ...o, ...fn(o) } : o));

  const addMessage = (providerId: string, message: Message) =>
    setChats((c) => ({ ...c, [providerId]: [...(c[providerId] ?? []), message] }));

  const addOffer = (orderId: string, offer: Offer, greeting: string) => {
    patch(orderId, (o) => ({ offers: [...o.offers.filter((x) => x.providerId !== offer.providerId), offer] }));
    setChats((c) => ({ ...c, [offer.providerId]: [{ from: 'them', text: greeting }] }));
  };

  // Mock marketplace: providers answer one by one while the order is searching.
  useEffect(() => {
    const o = orderRef.current;
    if (!o || o.status !== 'searching') return;
    const service = serviceById(o.service)!;
    if (o.price < service.base * 0.4) return;
    // Providers that already answered are skipped, so a reload doesn't reset negotiated prices and chats.
    const timers = PROVIDERS.flatMap((p, i) => o.offers.some((x) => x.providerId === p.id) ? [] : [
      setTimeout(() => {
        const price = service.offers[i];
        addOffer(o.id, { providerId: p.id, price, eta: p.eta, distance: p.distance }, t('msgGreet', { eta: p.eta, price }));
      }, 1800 + i * 1400),
    ]);
    return () => timers.forEach(clearTimeout);
  }, [order?.id, order?.round, order?.status === 'searching']);

  // Order lifecycle after an offer is accepted.
  useEffect(() => {
    if (!order) return;
    const { id, status } = order;
    if (status === 'accepted') {
      const timer = setTimeout(() => patch(id, () => ({ status: 'enroute' })), 2500);
      return () => clearTimeout(timer);
    }
    if (status === 'enroute') {
      const timer = setInterval(() => patch(id, (o) => {
        if (o.status !== 'enroute') return {};
        const progress = Math.min(1, o.progress + 0.02);
        return progress >= 1 ? { progress, status: 'inprogress' } : { progress };
      }), 500);
      return () => clearInterval(timer);
    }
    if (status === 'inprogress') {
      const timer = setTimeout(() => patch(id, () => ({ status: 'completed' })), 8000);
      return () => clearTimeout(timer);
    }
    if (status === 'completed') {
      setHistory((h) => (h.some((x) => x.id === id) ? h : [order, ...h]));
    }
  }, [order?.id, order?.status]);

  const createOrder = (draft: Draft) => {
    setChats({});
    setTyping(null);
    setCounter(counter + 1);
    setOrder({ ...draft, id: `AH-${counter}`, urgent: !!draft.urgent, status: 'searching', offers: [], round: 0, progress: 0, date: new Date().toISOString() });
  };

  const raisePrice = (price: number) => order && patch(order.id, (o) => ({ price, round: o.round + 1 }));

  const acceptOffer = (providerId: string) => {
    const offer = order?.offers.find((x) => x.providerId === providerId);
    if (!order || !offer || order.status !== 'searching') return;
    patch(order.id, () => ({ status: 'accepted', providerId, agreed: offer.price }));
  };

  const cancelOrder = () => {
    if (!order) return;
    setHistory((h) => [{ ...order, status: 'cancelled' }, ...h]);
    setOrder(null);
  };

  const nextStage = () => {
    if (!order) return;
    patch(order.id, (o) =>
      o.status === 'accepted' ? { status: 'enroute' }
      : o.status === 'enroute' ? { status: 'inprogress', progress: 1 }
      : o.status === 'inprogress' ? { status: 'completed' } : {});
  };

  const finishOrder = (rating: number) => {
    if (!order) return;
    setHistory((h) => h.map((x) => (x.id === order.id ? { ...x, rating: rating || undefined } : x)));
    setOrder(null);
  };

  // Negotiation: the mock provider goes down to 85% of the current offer.
  const sendMessage = (providerId: string, text: string, proposed?: number) => {
    const current = order?.offers.find((x) => x.providerId === providerId);
    if (!order || !current) return;
    const orderId = order.id;
    addMessage(providerId, { from: 'me', text });
    if (providerId === 'me') return;
    setTyping(providerId);
    setTimeout(() => {
      const live = orderRef.current;
      setTyping(null);
      if (!live || live.id !== orderId || live.status !== 'searching') return;
      let reply = t('msgAskPrice');
      let price = current.price;
      if (proposed !== undefined) {
        const floor = roundTo50(current.price * 0.85);
        if (proposed >= current.price) reply = t('msgAgree', { price: current.price });
        else if (proposed >= floor) { price = proposed; reply = t('msgOk', { price: proposed }); }
        else {
          price = Math.max(floor, roundTo50((current.price + proposed) / 2));
          reply = t(price < current.price ? 'msgCounter' : 'msgMin', { price });
        }
        patch(orderId, (o) => ({ offers: o.offers.map((x) => (x.providerId === providerId ? { ...x, price } : x)) }));
      }
      addMessage(providerId, { from: 'them', text: reply });
    }, 1300);
  };

  const toggleFavorite = (id: string) => setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  const logout = () => { setUser(null); setOrder(null); setChats({}); };

  return {
    lang, setLang, t, money, user, setUser, logout, order, createOrder, raisePrice, acceptOffer, cancelOrder, nextStage, finishOrder, addOffer,
    history, setHistory, favorites, toggleFavorite, chats, typing, sendMessage, pickup, setPickup, notifications, setNotifications,
  };
}

const Ctx = createContext<ReturnType<typeof useAppState> | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useAppState()}>{children}</Ctx.Provider>;
}

export function useStore() {
  const value = useContext(Ctx);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}
