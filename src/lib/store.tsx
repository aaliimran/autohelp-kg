import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { dict, interpolate, langIndex, type Key, type Lang } from '../i18n';
import { backend } from './backend';
import { SEED_HISTORY } from './data';
import { usePersistentState } from './persist';
import type { Draft, Message, Offer, Order, Place, User } from './types';

export type Theme = 'system' | 'dark' | 'light';

const REPLY_KEY = { askPrice: 'msgAskPrice', agree: 'msgAgree', ok: 'msgOk', counter: 'msgCounter', min: 'msgMin' } as const;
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
  const [theme, setTheme] = usePersistentState<Theme>('theme', 'system');
  // With a real backend the session is restored asynchronously: hold the screens until we know who is signed in.
  const [ready, setReady] = useState(backend.kind === 'mock');
  const orderRef = useRef(order);
  orderRef.current = order;

  const t = (key: Key, vars?: Record<string, string | number>) => interpolate(dict[key][langIndex[lang]], vars);
  const money = (n: number) => `${n.toLocaleString(MONEY_LOCALE[lang])} ${t('kgs')}`;

  const patch = (id: string, fn: (o: Order) => Partial<Order>) =>
    setOrder((o) => (o && o.id === id ? { ...o, ...fn(o) } : o));

  const addMessage = (providerId: string, message: Message) =>
    setChats((c) => ({ ...c, [providerId]: [...(c[providerId] ?? []), message] }));

  const addOffer = (orderId: string, offer: Offer, greeting: string) => {
    patch(orderId, (o) => ({ offers: [...o.offers.filter((x) => x.providerId !== offer.providerId), offer] }));
    setChats((c) => ({ ...c, [offer.providerId]: [{ from: 'them', text: greeting }] }));
  };

  /** Makes `account` the signed-in user and, with a real backend, replaces local data with the account's saved data. */
  const signIn = async (account: User) => {
    setUser(account);
    const data = await backend.loadData();
    if (!data) return;
    setHistory(data.history);
    setFavorites(data.favorites);
    setOrder(data.order);
    setChats({});
  };

  useEffect(() => {
    if (backend.kind === 'mock') return;
    backend.restoreSession()
      .then(async (account) => {
        if (account) return signIn(account);
        // No session: nothing from an earlier account may be left on screen.
        setUser(null); setOrder(null); setHistory([]); setFavorites([]);
      })
      .catch(() => setUser(null))
      .finally(() => setReady(true));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Providers answer while the order is searching. Raising the price (a new round) restarts the search.
  useEffect(() => {
    if (!order || order.status !== 'searching') return;
    return backend.watchOffers(order, (offer) =>
      addOffer(order.id, offer, t('msgGreet', { eta: offer.eta, price: offer.price })));
  }, [order?.id, order?.round, order?.status === 'searching']);

  // The backend moves an accepted order along its stages.
  useEffect(() => {
    if (!order) return;
    return backend.watchProgress(order, (change) => patch(order.id, change));
  }, [order?.id, order?.status]);

  // A completed order is kept in the history even if the customer never taps "Done".
  useEffect(() => {
    if (order?.status !== 'completed') return;
    setHistory((h) => (h.some((x) => x.id === order.id) ? h : [order, ...h]));
  }, [order?.id, order?.status]);

  // Keep the saved copy of the active order current. Progress ticks are not saved: they change twice a second.
  useEffect(() => {
    if (order && user) backend.saveOrder(order).catch(() => {});
  }, [order?.id, order?.status, order?.offers, order?.price, order?.round, order?.agreed, order?.providerId]); // eslint-disable-line react-hooks/exhaustive-deps

  const createOrder = async (draft: Draft) => {
    const created = await backend.createOrder(draft);
    setChats({});
    setTyping(null);
    setOrder(created);
    return created;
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
    backend.saveOrder({ ...order, status: 'cancelled' }).catch(() => {});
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
    backend.saveOrder({ ...order, rating: rating || undefined }).catch(() => {});
  };

  const sendMessage = (providerId: string, text: string, proposed?: number) => {
    const current = order?.offers.find((x) => x.providerId === providerId);
    if (!order || !current) return;
    const orderId = order.id;
    addMessage(providerId, { from: 'me', text });
    if (providerId === 'me') return;
    setTyping(providerId);
    backend.reply(current, proposed).then((answer) => {
      const live = orderRef.current;
      setTyping(null);
      // The order may have been cancelled, accepted or replaced while the provider was "typing".
      if (!live || live.id !== orderId || live.status !== 'searching') return;
      if (answer.kind !== 'askPrice') {
        patch(orderId, (o) => ({ offers: o.offers.map((x) => (x.providerId === providerId ? { ...x, price: answer.price } : x)) }));
      }
      addMessage(providerId, { from: 'them', text: t(REPLY_KEY[answer.kind], { price: answer.price }) });
    });
  };

  const toggleFavorite = (id: string) => {
    const add = !favorites.includes(id);
    setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
    backend.setFavorite(id, add).catch(() => {});
  };

  const clearHistory = () => {
    setHistory([]);
    backend.clearHistory().catch(() => {});
  };

  const updateProfile = (next: User) => {
    setUser(next);
    backend.saveProfile(next).catch(() => {});
  };

  const logout = async () => {
    // Wait for the session to be gone before showing the signed-out screen, so a reload cannot bring it back.
    await backend.signOut().catch(() => {});
    setUser(null); setOrder(null); setChats({});
    // With a real backend the saved data belongs to the account, so it must not stay on a shared device.
    if (backend.kind !== 'mock') { setHistory([]); setFavorites([]); }
  };

  return {
    lang, setLang, t, money, user, ready, signIn, updateProfile, logout, order, createOrder, raisePrice, acceptOffer, cancelOrder, nextStage, finishOrder, addOffer,
    history, clearHistory, favorites, toggleFavorite, chats, typing, sendMessage, pickup, setPickup, notifications, setNotifications, theme, setTheme,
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
