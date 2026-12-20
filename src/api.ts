import type { AttachmentInfo } from '../shared/documentVault';
import type {
  PlannerSnapshot,
  PlannerTask,
  PlannerGroup,
  PlannerBudget,
  PlannerCosts,
  PlannerSchedule,
  TaskCreate,
  TaskEdit,
  TaskState,
  GroupCreate,
  GroupEdit,
  RotaExceptionInput
} from '../shared/planner';
import type {
  CalendarEvent,
  CasaBarResponse,
  CasaSession,
  HomeRegistry,
  Household,
  HouseholdAttention,
  HouseholdSearchResult,
  Person,
  RotaItem
} from './types';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const response = await fetch(path, { ...init, headers, credentials: 'include' });
  const payload = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) throw new Error(payload?.error ?? 'Casa could not complete that request.');
  return payload as T;
}

export const api = {
  session: () => request<CasaSession>('/api/session'),
  publicConfig: () => request<{ googleSignIn: boolean }>('/api/public-config'),
  createHousehold: (data: {
    name: string;
    displayName: string;
    color: string;
    timezone: string;
    locale: string;
  }) => request<Household>('/api/household', { method: 'POST', body: JSON.stringify(data) }),
  home: () => request<HomeRegistry>('/api/home'),
  householdSearch: (query: string) =>
    request<HouseholdSearchResult[]>('/api/household/search', {
      method: 'POST',
      body: JSON.stringify({ query })
    }),
  householdAttention: () => request<HouseholdAttention>('/api/home/attention'),
  planner: () => request<PlannerSnapshot>('/api/planner'),
  createTask: (data: TaskCreate) =>
    request<PlannerTask>('/api/planner/tasks', { method: 'POST', body: JSON.stringify(data) }),
  editTask: (data: TaskEdit) =>
    request<PlannerTask>('/api/planner/tasks', { method: 'PATCH', body: JSON.stringify(data) }),
  taskState: (data: TaskState) =>
    request<PlannerTask>('/api/planner/task-state', { method: 'POST', body: JSON.stringify(data) }),
  createPlannerGroup: (data: GroupCreate) =>
    request<PlannerGroup>('/api/planner/groups', { method: 'POST', body: JSON.stringify(data) }),
  editPlannerGroup: (data: GroupEdit) =>
    request<PlannerGroup>('/api/planner/groups', { method: 'PATCH', body: JSON.stringify(data) }),
  setPlannerBudget: (data: PlannerBudget) =>
    request<PlannerBudget>('/api/planner/budget', { method: 'PUT', body: JSON.stringify(data) }),
  plannerCosts: () => request<PlannerCosts>('/api/planner/costs'),
  plannerSchedule: (date: string) =>
    request<PlannerSchedule>('/api/planner/schedule?date=' + encodeURIComponent(date)),
  setRotaException: (data: RotaExceptionInput) =>
    request<PlannerSchedule>('/api/planner/schedule', {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  updateHome: (data: Record<string, unknown>) =>
    request<HomeRegistry>('/api/home', { method: 'PUT', body: JSON.stringify(data) }),
  createService: (data: Record<string, unknown>) =>
    request<HomeRegistry>('/api/home/services', { method: 'POST', body: JSON.stringify(data) }),
  updateService: (id: string, data: Record<string, unknown>) =>
    request<HomeRegistry>(`/api/home/services/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  deleteService: (id: string) =>
    request<HomeRegistry>(`/api/home/services/${id}`, { method: 'DELETE' }),
  documentFileInfo: (id: string) =>
    request<AttachmentInfo | null>(`/api/documents/${id}/file/info`),
  uploadDocumentFile: (id: string, file: File, mimeType: string) =>
    request<AttachmentInfo>(`/api/documents/${id}/file`, {
      method: 'POST',
      body: file,
      headers: { 'Content-Type': mimeType, 'X-Casa-Filename': encodeURIComponent(file.name) }
    }),
  removeDocumentFile: (id: string, version: string) =>
    request<{ removed: boolean }>(`/api/documents/${id}/file`, {
      method: 'DELETE',
      headers: { 'If-Match': version }
    }),
  createDocument: (data: Record<string, unknown>) =>
    request<HomeRegistry>('/api/documents', { method: 'POST', body: JSON.stringify(data) }),
  updateDocument: (id: string, data: Record<string, unknown>) =>
    request<HomeRegistry>(`/api/documents/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteDocument: (id: string) =>
    request<HomeRegistry>(`/api/documents/${id}`, { method: 'DELETE' }),
  googleCalendarStatus: () => request<any>('/api/google-calendar/status'),
  googleCalendars: () => request<any[]>('/api/google-calendar/calendars'),
  googleEvents: (from: string, to: string) =>
    request<CalendarEvent[]>(
      `/api/google-calendar/events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
    ),
  setGoogleCalendarPreferences: (data: Record<string, unknown>) =>
    request<any>('/api/google-calendar/preferences', { method: 'PUT', body: JSON.stringify(data) }),
  syncGoogleCalendar: () =>
    request<{ synced: number }>('/api/google-calendar/sync', { method: 'POST' }),
  people: () => request<Person[]>('/api/people'),
  createPerson: (data: { displayName: string; color: string }) =>
    request<Person>('/api/people', { method: 'POST', body: JSON.stringify(data) }),
  events: (from: string, to: string) =>
    request<CalendarEvent[]>(
      `/api/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
    ),
  event: (id: string) => request<CalendarEvent>(`/api/calendar/${id}`),
  createEvent: (data: Record<string, unknown>) =>
    request<CalendarEvent>('/api/calendar', { method: 'POST', body: JSON.stringify(data) }),
  updateEvent: (id: string, data: Record<string, unknown>) =>
    request<CalendarEvent>(`/api/calendar/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteEvent: (id: string) => request<CalendarEvent>(`/api/calendar/${id}`, { method: 'DELETE' }),
  rota: () => request<RotaItem[]>('/api/rota'),
  rotaItem: (id: string) => request<RotaItem>(`/api/rota/${id}`),
  createRotaItem: (data: Record<string, unknown>) =>
    request<RotaItem>('/api/rota', { method: 'POST', body: JSON.stringify(data) }),
  updateRotaItem: (id: string, data: Record<string, unknown>) =>
    request<RotaItem>(`/api/rota/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteRotaItem: (id: string) => request<RotaItem>(`/api/rota/${id}`, { method: 'DELETE' }),
  invite: (intendedEmail: string | null) =>
    request<{ expiresAt: string; delivery: string; inviteUrl: string | null }>('/api/invites', {
      method: 'POST',
      body: JSON.stringify({ intendedEmail })
    }),
  acceptInvite: (token: string) =>
    request<{ joined: boolean; householdId: string }>('/api/invites/accept', {
      method: 'POST',
      body: JSON.stringify({ token })
    }),
  casa: (message: string) =>
    request<CasaBarResponse>('/api/casa', {
      method: 'POST',
      body: JSON.stringify({ message })
    }),
  confirmCasa: (token: string) =>
    request<CasaBarResponse>('/api/casa/confirm', {
      method: 'POST',
      body: JSON.stringify({ token })
    })
};
