export type HouseholdRole = 'owner' | 'adult';
export type CasaToolSource = 'assistant' | 'mcp' | 'api' | 'system';

export interface RequestContext {
  userId: string;
  email: string;
  householdId: string;
  role: HouseholdRole;
  timezone: string;
  locale: string;
}

export type CasaContext = RequestContext;

export interface ToolExecutionContext extends RequestContext {
  source: CasaToolSource;
  requestId: string;
  confirmed?: boolean;
}

export type CasaUiTarget =
  'home' | 'calendar' | 'rota' | 'property' | 'services' | 'documents' | 'household';

export interface CasaUiEffect {
  type: 'navigate';
  target: CasaUiTarget;
  eventId?: string;
  personId?: string;
}

export interface PersonDto {
  id: string;
  displayName: string;
  color: string;
  linkedUserId: string | null;
}

export interface CalendarEventDto {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  note: string | null;
  people: PersonDto[];
  createdAt: string;
  updatedAt: string;
}

export interface RotaItemDto {
  id: string;
  title: string;
  startMinute: number;
  durationMinutes: number;
  color: string;
  weekdays: number[];
  people: PersonDto[];
  createdAt: string;
  updatedAt: string;
}

export const householdSearchTypes = [
  'household',
  'person',
  'calendar-event',
  'rota-item',
  'home-profile',
  'service',
  'document',
  'task',
  'shopping',
  'maintenance',
  'plan',
  'asset'
] as const;
export type HouseholdSearchType = (typeof householdSearchTypes)[number];

export interface HouseholdSearchResult {
  type: HouseholdSearchType;
  id: string;
  title: string;
  subtitle: string | null;
  score: number;
}

export interface ConversationTurn {
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}
