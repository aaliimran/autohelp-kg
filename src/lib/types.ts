export type ServiceId = 'tow' | 'battery' | 'tire' | 'fuel' | 'mechanic';
export type Status = 'searching' | 'accepted' | 'enroute' | 'inprogress' | 'completed' | 'cancelled';

export interface LatLng { lat: number; lng: number }
export interface Place extends LatLng { id: string; name: string; address: string }

export interface Provider extends LatLng {
  id: string; name: string; rating: number; completed: number; distance: number; eta: number;
  tow: string; van: string; phone: string; hue: number;
}

export interface Offer { providerId: string; price: number; eta: number; distance: number }
export interface Message { from: 'me' | 'them'; text: string }

/** What the customer fills in before an order exists. */
export interface Draft {
  service: ServiceId; pickup: Place; destination?: Place; description: string; photo?: string; price: number; urgent?: boolean;
}

export interface Order {
  id: string; service: ServiceId; pickup: Place; destination?: Place; description: string; photo?: string;
  price: number; urgent: boolean; status: Status; offers: Offer[]; round: number;
  providerId?: string; agreed?: number; progress: number; rating?: number; date: string;
}
