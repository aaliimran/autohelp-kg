export type ServiceId = 'tow' | 'battery' | 'tire' | 'fuel' | 'mechanic';
export type Status = 'searching' | 'accepted' | 'enroute' | 'inprogress' | 'completed' | 'cancelled';

export interface LatLng { lat: number; lng: number }
export interface Place extends LatLng { id: string; name: string; address: string }

export interface Provider extends LatLng {
  id: string; name: string; rating: number; completed: number;
  tow: string; van: string; phone: string; hue: number;
}

export interface Offer { providerId: string; price: number; eta: number; distance: number }
export interface Message { from: 'me' | 'them'; text: string }

/** The signed-in person. `id` is set when the account lives in a real backend. */
export interface User {
  id?: string;
  name: string;
  phone: string;
  car: string;
  role: 'client' | 'provider';
  services?: ServiceId[];
}

/** What the sign-in form collects. With `register` the details are saved to the account; without it they are ignored. */
export interface ProfileInput {
  name: string;
  role: User['role'];
  car: string;
  services: ServiceId[];
  register: boolean;
}

/** An account's saved data, loaded after sign-in. `order` is the active (not finished) order, if any. */
export interface AccountData { history: Order[]; favorites: string[]; order: Order | null }

/** What the customer fills in before an order exists. */
export interface Draft {
  service: ServiceId; pickup: Place; destination?: Place; description: string; photo?: string; price: number; urgent?: boolean;
}

export interface Order {
  id: string; service: ServiceId; pickup: Place; destination?: Place; description: string; photo?: string;
  price: number; urgent: boolean; status: Status; offers: Offer[]; round: number;
  providerId?: string; agreed?: number; progress: number; rating?: number; date: string;
}
