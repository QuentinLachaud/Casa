import type { Env } from '../env';
import type { RequestContext } from '../domain';
import { CasaError } from '../errors';

type GoogleAccount = {
  id: string;
  access_token: string | null;
  refresh_token: string | null;
  access_token_expires_at: number | null;
  scope: string | null;
};

const CALENDAR_READ_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
const CALENDAR_WRITE_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

function hasCalendarScopes(account: GoogleAccount | null) {
  const scopes = new Set(
    String(account?.scope ?? '')
      .split(/[ ,]+/)
      .filter(Boolean)
  );
  return scopes.has(CALENDAR_READ_SCOPE) && scopes.has(CALENDAR_WRITE_SCOPE);
}

async function rows<T>(statement: D1PreparedStatement) {
  const result = await statement.all<T>();
  return result.results ?? [];
}

export class GoogleCalendarService {
  constructor(private readonly env: Env) {}

  private async account(context: RequestContext) {
    const account = (
      await rows<GoogleAccount>(
        this.env.DB.prepare(
          "SELECT id,access_token,refresh_token,access_token_expires_at,scope FROM account WHERE user_id = ? AND provider_id = 'google' ORDER BY updated_at DESC LIMIT 1"
        ).bind(context.userId)
      )
    )[0];
    return account ?? null;
  }

  private async token(context: RequestContext) {
    const account = await this.account(context);
    if (!account || !hasCalendarScopes(account))
      throw new CasaError('unauthorized', 'Connect Google Calendar to grant calendar permission.');
    if (
      account.access_token &&
      (!account.access_token_expires_at || account.access_token_expires_at > Date.now() + 60_000)
    ) {
      return account.access_token;
    }
    if (!account.refresh_token || !this.env.GOOGLE_CLIENT_ID || !this.env.GOOGLE_CLIENT_SECRET) {
      throw new CasaError('unauthorized', 'Google Calendar permission needs to be renewed.');
    }
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.env.GOOGLE_CLIENT_ID,
        client_secret: this.env.GOOGLE_CLIENT_SECRET,
        refresh_token: account.refresh_token,
        grant_type: 'refresh_token'
      })
    });
    if (!response.ok)
      throw new CasaError('unauthorized', 'Google Calendar permission needs to be renewed.');
    const payload = (await response.json()) as { access_token?: string; expires_in?: number };
    if (!payload.access_token)
      throw new CasaError('invalid', 'Google did not return an access token.');
    const expires = Date.now() + Math.max(60, payload.expires_in ?? 3600) * 1000;
    await this.env.DB.prepare(
      'UPDATE account SET access_token = ?, access_token_expires_at = ?, updated_at = ? WHERE id = ?'
    )
      .bind(payload.access_token, expires, Date.now(), account.id)
      .run();
    return payload.access_token;
  }

  async status(context: RequestContext) {
    const account = await this.account(context);
    const pref = (
      await rows<any>(
        this.env.DB.prepare(
          'SELECT visible_calendar_ids_json,writable_calendar_id FROM calendar_preferences WHERE household_id = ? AND user_id = ?'
        ).bind(context.householdId, context.userId)
      )
    )[0];
    let visibleCalendarIds: string[] = [];
    try {
      const parsed = JSON.parse(pref?.visible_calendar_ids_json ?? '[]');
      if (Array.isArray(parsed))
        visibleCalendarIds = parsed.filter((item) => typeof item === 'string');
    } catch {}
    return {
      configured: Boolean(this.env.GOOGLE_CLIENT_ID && this.env.GOOGLE_CLIENT_SECRET),
      connected:
        hasCalendarScopes(account) && Boolean(account?.access_token || account?.refresh_token),
      visibleCalendarIds,
      writableCalendarId: pref?.writable_calendar_id ?? null
    };
  }

  async calendars(context: RequestContext) {
    const token = await this.token(context);
    const response = await fetch(
      'https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader',
      { headers: { authorization: `Bearer ${token}` } }
    );
    if (!response.ok) throw new CasaError('invalid', 'Google Calendar could not be loaded.');
    const payload = (await response.json()) as { items?: Array<Record<string, unknown>> };
    return (payload.items ?? []).map((item: any) => ({
      id: String(item.id),
      summary: String(item.summary ?? item.id),
      primary: Boolean(item.primary),
      accessRole: String(item.accessRole ?? 'reader')
    }));
  }

  async setPreferences(context: RequestContext, raw: unknown) {
    const body = raw as { visibleCalendarIds?: unknown; writableCalendarId?: unknown };
    if (
      !Array.isArray(body.visibleCalendarIds) ||
      !body.visibleCalendarIds.every((id) => typeof id === 'string') ||
      body.visibleCalendarIds.length > 20
    ) {
      throw new CasaError('invalid', 'Choose valid Google calendars.');
    }
    const writable =
      typeof body.writableCalendarId === 'string' && body.writableCalendarId
        ? body.writableCalendarId
        : null;
    await this.env.DB.prepare(
      `INSERT INTO calendar_preferences (household_id,user_id,visible_calendar_ids_json,writable_calendar_id,updated_at)
       VALUES (?,?,?,?,?)
       ON CONFLICT(household_id,user_id) DO UPDATE SET
       visible_calendar_ids_json=excluded.visible_calendar_ids_json,
       writable_calendar_id=excluded.writable_calendar_id,
       updated_at=excluded.updated_at`
    )
      .bind(
        context.householdId,
        context.userId,
        JSON.stringify(body.visibleCalendarIds),
        writable,
        Date.now()
      )
      .run();
    return this.status(context);
  }

  async events(context: RequestContext, from: string, to: string) {
    const status = await this.status(context);
    if (!status.connected || !status.visibleCalendarIds.length) return [];
    const token = await this.token(context);
    const events: Array<{
      id: string;
      title: string;
      startsAt: string;
      endsAt: string;
      allDay: boolean;
      note: string | null;
      people: never[];
      createdAt: string;
      updatedAt: string;
      source: 'google';
      readOnly: true;
    }> = [];
    for (const calendarId of status.visibleCalendarIds) {
      const url = new URL(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`
      );
      url.searchParams.set('timeMin', from);
      url.searchParams.set('timeMax', to);
      url.searchParams.set('singleEvents', 'true');
      url.searchParams.set('orderBy', 'startTime');
      const response = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
      if (!response.ok) continue;
      const payload = (await response.json()) as { items?: any[] };
      for (const item of payload.items ?? []) {
        const start =
          item.start?.dateTime ?? (item.start?.date ? `${item.start.date}T00:00:00.000Z` : null);
        const end =
          item.end?.dateTime ?? (item.end?.date ? `${item.end.date}T00:00:00.000Z` : null);
        if (!start || !end) continue;
        events.push({
          id: `google:${calendarId}:${item.id}`,
          title: String(item.summary ?? 'Untitled'),
          startsAt: new Date(start).toISOString(),
          endsAt: new Date(end).toISOString(),
          allDay: Boolean(item.start?.date),
          note: item.description ? String(item.description) : null,
          people: [],
          createdAt: item.created ?? new Date(start).toISOString(),
          updatedAt: item.updated ?? new Date(start).toISOString(),
          source: 'google',
          readOnly: true
        });
      }
    }
    return events;
  }

  async syncLocalEvent(context: RequestContext, eventId: string) {
    const status = await this.status(context);
    if (!status.connected || !status.writableCalendarId) return { synced: false };
    const event = (
      await rows<any>(
        this.env.DB.prepare(
          'SELECT id,title,starts_at,ends_at,all_day,note FROM calendar_events WHERE household_id = ? AND id = ?'
        ).bind(context.householdId, eventId)
      )
    )[0];
    if (!event) return { synced: false };
    const token = await this.token(context);
    const mapping = (
      await rows<any>(
        this.env.DB.prepare(
          "SELECT provider_event_id,provider_calendar_id FROM calendar_sync_mappings WHERE household_id=? AND user_id=? AND local_event_id=? AND provider='google'"
        ).bind(context.householdId, context.userId, eventId)
      )
    )[0];
    const calendarId = status.writableCalendarId;
    const body = event.all_day
      ? {
          summary: event.title,
          description: event.note ?? undefined,
          start: { date: new Date(event.starts_at).toISOString().slice(0, 10) },
          end: { date: new Date(event.ends_at).toISOString().slice(0, 10) }
        }
      : {
          summary: event.title,
          description: event.note ?? undefined,
          start: { dateTime: new Date(event.starts_at).toISOString() },
          end: { dateTime: new Date(event.ends_at).toISOString() }
        };
    const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
    const url =
      mapping && mapping.provider_calendar_id === calendarId
        ? `${base}/${encodeURIComponent(mapping.provider_event_id)}`
        : base;
    const response = await fetch(url, {
      method: mapping && mapping.provider_calendar_id === calendarId ? 'PUT' : 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!response.ok) return { synced: false };
    const payload = (await response.json()) as { id?: string };
    if (!payload.id) return { synced: false };
    await this.env.DB.prepare(
      `INSERT INTO calendar_sync_mappings (household_id,user_id,local_event_id,provider,provider_calendar_id,provider_event_id,updated_at)
       VALUES (?,?,?,?,?,?,?)
       ON CONFLICT(household_id,user_id,local_event_id,provider) DO UPDATE SET
       provider_calendar_id=excluded.provider_calendar_id,provider_event_id=excluded.provider_event_id,updated_at=excluded.updated_at`
    )
      .bind(
        context.householdId,
        context.userId,
        eventId,
        'google',
        calendarId,
        payload.id,
        Date.now()
      )
      .run();
    return { synced: true };
  }

  async syncDerivedEvents(context: RequestContext) {
    const ids = await rows<{ event_id: string }>(
      this.env.DB.prepare('SELECT event_id FROM derived_event_sources WHERE household_id = ?').bind(
        context.householdId
      )
    );
    let synced = 0;
    for (const row of ids) {
      if ((await this.syncLocalEvent(context, row.event_id)).synced) synced += 1;
    }
    return { synced };
  }
}
