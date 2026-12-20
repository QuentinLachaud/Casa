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
  source?: 'casa' | 'google';
  readOnly?: boolean;
}

export interface RotaItem {
  id: string;
  title: string;
  startMinute: number;
  durationMinutes: number;
  color: string;
  weekdays: number[];
  people: Person[];
  createdAt: string;
  updatedAt: string;
}

export interface CasaUiEffect {
  type: 'navigate';
  target: 'home' | 'calendar' | 'rota' | 'property' | 'services' | 'documents' | 'household';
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

export interface HomeProfile {
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  postcode: string | null;
  country: string | null;
  localAuthority: string | null;
  councilTaxBand: string | null;
  councilTaxAccountRef: string | null;
  councilTaxAmountPence: number | null;
  councilTaxFrequency: string | null;
  mortgageLender: string | null;
  mortgageAccountRef: string | null;
  mortgageBalancePence: number | null;
  mortgagePaymentPence: number | null;
  mortgageRateBps: number | null;
  mortgageType: string | null;
  mortgageFixedEnd: string | null;
  mortgageTermEnd: string | null;
  insuranceProvider: string | null;
  insurancePolicyRef: string | null;
  insurancePremiumPence: number | null;
  insuranceFrequency: string | null;
  insuranceRenewalDate: string | null;
  insuranceAutoRenew: boolean;
}

export interface HouseholdService {
  id: string;
  category: string;
  provider: string;
  accountRef: string | null;
  amountPence: number | null;
  frequency: string | null;
  contractName: string | null;
  renewalDate: string | null;
  notes: string | null;
}

export interface HouseholdDocument {
  id: string;
  title: string;
  documentType: string;
  personIds: string[];
  tags: string[];
  issueDate: string | null;
  expiryDate: string | null;
  important: boolean;
  permanent: boolean;
  notes: string | null;
  hasFile: boolean;
}

export interface HouseholdSearchResult {
  type:
    | 'household'
    | 'person'
    | 'calendar-event'
    | 'rota-item'
    | 'home-profile'
    | 'service'
    | 'document'
    | 'task'
    | 'shopping'
    | 'maintenance'
    | 'plan'
    | 'asset';
  id: string;
  title: string;
  subtitle: string | null;
  score: number;
}

export interface HouseholdAttention {
  asOf: string;
  total: number;
  items: Array<{
    id: string;
    title: string;
    target: 'property' | 'services' | 'documents';
    kind: 'renewal' | 'expiry' | 'fixed-end';
    date: string;
    daysUntil: number;
  }>;
}

export interface HomeRegistry {
  profile: HomeProfile | null;
  services: HouseholdService[];
  documents: HouseholdDocument[];
}
