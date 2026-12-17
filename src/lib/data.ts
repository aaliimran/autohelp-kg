import { BatteryCharging, CircleDot, Fuel, Truck, Wrench } from 'lucide-react';
import type { Order, Place, Provider, ServiceId } from './types';

export const SERVICES = [
  { id: 'tow', icon: Truck, base: 1500, offers: [1500, 1200, 1800] },
  { id: 'battery', icon: BatteryCharging, base: 600, offers: [600, 500, 800] },
  { id: 'tire', icon: CircleDot, base: 800, offers: [800, 700, 1000] },
  { id: 'fuel', icon: Fuel, base: 500, offers: [500, 450, 650] },
  { id: 'mechanic', icon: Wrench, base: 1100, offers: [1100, 900, 1400] },
] as const;

export const serviceById = (id: string) => SERVICES.find((s) => s.id === id);

/** Providers ignore requests priced below this share of the service's usual rate. */
export const MIN_PRICE_SHARE = 0.4;
export const isServiceId = (id: string): id is ServiceId => SERVICES.some((s) => s.id === id);

// Coordinates are on the schematic map (1200 x 1200), not GPS.
export const PLACES: Place[] = [
  { id: 'alatoo', name: 'Площадь Ала-Тоо', address: 'ул. Киевская, 95', x: 560, y: 540 },
  { id: 'tsum', name: 'ЦУМ Айчурек', address: 'пр. Чуй, 155', x: 500, y: 470 },
  { id: 'osh', name: 'Ошский рынок', address: 'ул. Киевская, 168', x: 230, y: 540 },
  { id: 'phil', name: 'Филармония', address: 'пр. Чуй / Манаса', x: 330, y: 470 },
  { id: 'park', name: 'Bishkek Park', address: 'ул. Киевская, 148', x: 420, y: 540 },
  { id: 'dordoi', name: 'Дордой Плаза', address: 'ул. Ибраимова, 115', x: 780, y: 470 },
  { id: 'vefa', name: 'Vefa Center', address: 'ул. Горького / Байтик Баатыра', x: 660, y: 820 },
  { id: 'asia', name: 'Asia Mall', address: 'пр. Чынгыза Айтматова, 3', x: 700, y: 1050 },
  { id: 'jibek', name: 'Центральная мечеть', address: 'пр. Жибек Жолу / Шопокова', x: 720, y: 250 },
];

export const PROVIDERS: Provider[] = [
  { id: 'p1', name: 'Азамат Токтосунов', rating: 4.9, completed: 1240, distance: 2.1, eta: 8, tow: 'Эвакуатор Hyundai Porter II', van: 'Сервисный Honda Fit', phone: '+996 XXX XX XX 01', hue: 85, x: 420, y: 360 },
  { id: 'p2', name: 'Нурлан Асанов', rating: 4.8, completed: 860, distance: 3.4, eta: 12, tow: 'Эвакуатор Mitsubishi Canter', van: 'Сервисный Toyota Probox', phone: '+996 XXX XX XX 02', hue: 200, x: 230, y: 750 },
  { id: 'p3', name: 'Эрмек Садыков', rating: 4.95, completed: 2015, distance: 1.2, eta: 5, tow: 'Эвакуатор Isuzu Elf', van: 'Мастерская Ford Transit', phone: '+996 XXX XX XX 03', hue: 25, x: 660, y: 610 },
];

export const ME_PROVIDER: Provider = { id: 'me', name: 'Вы (режим исполнителя)', rating: 5, completed: 0, distance: 2.6, eta: 9, tow: 'Эвакуатор Hyundai Mighty', van: 'Сервисный Toyota Probox', phone: '+996 XXX XX XX 00', hue: 280, x: 780, y: 750 };

export const providerById = (id: string) => [...PROVIDERS, ME_PROVIDER].find((p) => p.id === id);

const past = (id: string, service: ServiceId, place: number, providerId: string, agreed: number, date: string, status: Order['status'] = 'completed'): Order => ({
  id, service, pickup: PLACES[place], description: '', price: agreed, urgent: false, status, offers: [], round: 0, providerId, agreed, progress: 1, rating: status === 'completed' ? 5 : undefined, date,
});

export const SEED_HISTORY: Order[] = [
  past('AH-1042', 'battery', 5, 'p3', 650, '2026-12-03T08:20:00'),
  past('AH-0987', 'tow', 6, 'p1', 1600, '2026-11-18T19:45:00'),
  past('AH-0911', 'tire', 2, 'p2', 700, '2026-10-29T13:05:00', 'cancelled'),
];
