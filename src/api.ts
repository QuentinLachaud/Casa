import type { CalendarEvent, CasaBarResponse, CasaSession, Household, Person } from './types';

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
