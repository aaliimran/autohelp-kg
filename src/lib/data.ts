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

/** The Telegram bot where users can ask for help with the app or an order. */
export const SUPPORT_URL = 'https://t.me/RoadHelpSupport_bot';

/** Providers ignore requests priced below this share of the service's usual rate. */
export const MIN_PRICE_SHARE = 0.4;
export const isServiceId = (id: string): id is ServiceId => SERVICES.some((s) => s.id === id);

// Real Bishkek landmarks, coordinates from OpenStreetMap. Order matters: other code refers to places by index.
export const PLACES: Place[] = [
  { id: 'alatoo', name: 'Площадь Ала-Тоо', address: 'ул. Киевская, 95', lat: 42.87607, lng: 74.60368 },
  { id: 'tsum', name: 'ЦУМ Айчурек', address: 'пр. Чуй, 155', lat: 42.87575, lng: 74.61305 },
  { id: 'osh', name: 'Ошский рынок', address: 'ул. Бейшеналиева', lat: 42.87515, lng: 74.56982 },
  { id: 'phil', name: 'Филармония', address: 'пр. Чуй / Манаса', lat: 42.87641, lng: 74.58905 },
  { id: 'park', name: 'Bishkek Park', address: 'ул. Киевская, 148', lat: 42.87449, lng: 74.59041 },
  { id: 'dordoi', name: 'Дордой Плаза', address: 'ул. Ибраимова, 115', lat: 42.87477, lng: 74.61881 },
  { id: 'vefa', name: 'Vefa Center', address: 'ул. Анкара', lat: 42.85704, lng: 74.60889 },
  { id: 'asia', name: 'Asia Mall', address: 'пр. Чынгыза Айтматова, 3', lat: 42.85571, lng: 74.58498 },
  { id: 'jibek', name: 'Центральная мечеть', address: 'ул. Московская, 20', lat: 42.86933, lng: 74.62115 },
];

// Provider positions are made up, placed on real roads 1-3 km from the centre.
export const PROVIDERS: Provider[] = [
  { id: 'p1', name: 'Азамат Токтосунов', rating: 4.9, completed: 1240, tow: 'Эвакуатор Hyundai Porter II', van: 'Сервисный Honda Fit', phone: '+996 XXX XX XX 01', hue: 85, lat: 42.87681, lng: 74.58692 },
  { id: 'p2', name: 'Нурлан Асанов', rating: 4.8, completed: 860, tow: 'Эвакуатор Mitsubishi Canter', van: 'Сервисный Toyota Probox', phone: '+996 XXX XX XX 02', hue: 200, lat: 42.85543, lng: 74.58655 },
  { id: 'p3', name: 'Эрмек Садыков', rating: 4.95, completed: 2015, tow: 'Эвакуатор Isuzu Elf', van: 'Мастерская Ford Transit', phone: '+996 XXX XX XX 03', hue: 25, lat: 42.87434, lng: 74.618 },
];

export const ME_PROVIDER: Provider = { id: 'me', name: 'Вы (режим исполнителя)', rating: 5, completed: 0, tow: 'Эвакуатор Hyundai Mighty', van: 'Сервисный Toyota Probox', phone: '+996 XXX XX XX 00', hue: 280, lat: 42.86933, lng: 74.62115 };

export const providerById = (id: string) => [...PROVIDERS, ME_PROVIDER].find((p) => p.id === id);

const past = (id: string, service: ServiceId, place: number, providerId: string, agreed: number, date: string, status: Order['status'] = 'completed'): Order => ({
  id, service, pickup: PLACES[place], description: '', price: agreed, urgent: false, status, offers: [], round: 0, providerId, agreed, progress: 1, rating: status === 'completed' ? 5 : undefined, date,
});

export const SEED_HISTORY: Order[] = [
  past('AH-1042', 'battery', 5, 'p3', 650, '2026-12-03T08:20:00'),
  past('AH-0987', 'tow', 6, 'p1', 1600, '2026-11-18T19:45:00'),
  past('AH-0911', 'tire', 2, 'p2', 700, '2026-10-29T13:05:00', 'cancelled'),
];
