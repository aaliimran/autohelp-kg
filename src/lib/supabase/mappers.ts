import { formatPhone } from '../phone';
import type { Offer, Order, Place, ServiceId, Status, User } from '../types';

/** A row of `public.orders` as the API returns it. */
export interface OrderRow {
  id: string;
  service: ServiceId;
  pickup: Place;
  destination: Place | null;
  description: string;
  price: number;
  agreed: number | null;
  urgent: boolean;
  status: Status;
  provider_id: string | null;
  rating: number | null;
  offers: Offer[] | null;
  round: number;
  progress: number;
  created_at: string;
}

/** A row of `public.profiles`. */
export interface ProfileRow {
  id: string;
  name: string;
  phone: string | null;
  car: string;
  role: User['role'];
  services: ServiceId[];
}

export const isFinished = (status: Status) => status === 'completed' || status === 'cancelled';

export const orderFromRow = (row: OrderRow): Order => ({
  id: row.id,
  service: row.service,
  pickup: row.pickup,
  destination: row.destination ?? undefined,
  description: row.description,
  price: row.price,
  urgent: row.urgent,
  status: row.status,
  offers: row.offers ?? [],
  round: row.round,
  providerId: row.provider_id ?? undefined,
  agreed: row.agreed ?? undefined,
  progress: row.progress,
  rating: row.rating ?? undefined,
  date: row.created_at,
});

/** The columns that change while an order lives. The photo is never stored: it stays in the browser. */
export const changesFromOrder = (order: Order) => ({
  status: order.status,
  price: order.price,
  agreed: order.agreed ?? null,
  provider_id: order.providerId ?? null,
  rating: order.rating ?? null,
  offers: order.offers,
  round: order.round,
  progress: order.progress,
});

export const userFromProfile = (row: ProfileRow): User => ({
  id: row.id,
  name: row.name,
  phone: row.phone ? formatPhone(row.phone) : '',
  car: row.car,
  role: row.role,
  services: row.role === 'provider' ? row.services : undefined,
});
