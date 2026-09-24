export interface Person {
  id: string;
  displayName: string;
  color: string;
  linkedUserId: string | null;
}

export interface Household {
  id: string;
  name: string;
  timezone: string;
  locale: string;
  role: 'owner' | 'adult';
}

export interface CasaSession {
  user: { id: string; email: string; name: string };
  household: Household | null;
  people: Person[];
}

export interface CalendarEvent {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  note: string | null;
  people: Person[];
  createdAt: string;
  updatedAt: string;
}

export interface CasaUiEffect {
  type: 'navigate';
  target: 'home' | 'calendar' | 'household';
  eventId?: string;
  personId?: string;
}

export interface CasaBarResponse {
  status: 'ok' | 'clarification' | 'confirmation';
  message: string;
  confirmationToken?: string;
  effects?: CasaUiEffect[];
  didWrite?: boolean;
}
