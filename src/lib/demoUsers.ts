import type { ServiceId, User } from './types';

export const DEFAULT_CAR = { client: 'Toyota Camry · 01 KG 777 ABC', provider: 'Toyota Probox · 01 KG 555 HELP' } as const;
export const DEFAULT_PROVIDER_SERVICES: ServiceId[] = ['fuel', 'battery', 'tire'];

/** The "continue as demo user / demo helper" accounts. */
export const DEMO_USERS: Record<User['role'], User> = {
  client: { name: 'Айбек', phone: '+996 700 123 456', role: 'client', car: DEFAULT_CAR.client },
  provider: { name: 'Бакыт (Помощник)', phone: '+996 555 987 654', role: 'provider', car: DEFAULT_CAR.provider, services: DEFAULT_PROVIDER_SERVICES },
};
