import { useEffect, useState } from 'react';
import { api } from '../api';
import { authClient } from '../auth';

const CALENDAR_SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.events'
];

export function GoogleCalendarPanel({ onChanged }: { onChanged: () => void }) {
  const [status, setStatus] = useState<any>(null);
  const [calendars, setCalendars] = useState<any[]>([]);
  const [error, setError] = useState('');

  const load = async () => {
    setError('');
    try {
      const next = await api.googleCalendarStatus();
      setStatus(next);
      if (next.connected) setCalendars(await api.googleCalendars());
      else setCalendars([]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Google Calendar is unavailable.');
    }
  };
  useEffect(() => {
    void load();
  }, []);

  const connect = async () => {
    setError('');
    const result = await authClient.linkSocial({
      provider: 'google',
      scopes: CALENDAR_SCOPES,
      callbackURL: window.location.href,
      additionalParams: { access_type: 'offline', prompt: 'consent' }
    });
    if (result.error)
      setError(result.error.message ?? 'Google Calendar permission could not be granted.');
  };

  const save = async (visibleCalendarIds: string[], writableCalendarId: string | null) => {
    const next = await api.setGoogleCalendarPreferences({ visibleCalendarIds, writableCalendarId });
    setStatus(next);
    onChanged();
  };

  if (!status)
    return (
      <div className="calendar-connection">
        <span>Google Calendar</span>
        <small>Checking connection…</small>
      </div>
    );
  return (
    <section className="calendar-connection" aria-labelledby="google-calendar-heading">
      <div className="section-title-row">
        <div>
          <span className="eyebrow">Connected calendar</span>
          <h2 id="google-calendar-heading">Google Calendar</h2>
        </div>
        <button className="text-button pressable" type="button" onClick={() => void load()}>
          Refresh
        </button>
      </div>
      {!status.configured ? (
        <p className="quiet-empty">Google Calendar is not configured for this Casa deployment.</p>
      ) : null}
      {status.configured && !status.connected ? (
        <div>
          <p className="quiet-empty">
            Connect Google Calendar when you want Casa to read selected calendars and sync Casa
            dates.
          </p>
          <button className="small-primary pressable" type="button" onClick={() => void connect()}>
            Connect Google Calendar
          </button>
        </div>
      ) : null}
      {status.connected ? (
        <div className="calendar-choice-list">
          {calendars.map((calendar) => {
            const checked = status.visibleCalendarIds.includes(calendar.id);
            return (
              <label className="calendar-choice" key={calendar.id}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(event) => {
                    const visible = event.target.checked
                      ? [...status.visibleCalendarIds, calendar.id]
                      : status.visibleCalendarIds.filter((id: string) => id !== calendar.id);
                    void save(visible, status.writableCalendarId);
                  }}
                />
                <span>{calendar.summary}</span>
                {calendar.accessRole === 'owner' || calendar.accessRole === 'writer' ? (
                  <button
                    className="text-button pressable"
                    type="button"
                    onClick={() => void save(status.visibleCalendarIds, calendar.id)}
                    aria-pressed={status.writableCalendarId === calendar.id}
                  >
                    {status.writableCalendarId === calendar.id
                      ? 'Casa writes here'
                      : 'Use for Casa'}
                  </button>
                ) : null}
              </label>
            );
          })}
          <button
            className="small-primary pressable"
            type="button"
            onClick={() => {
              void api.syncGoogleCalendar().then(() => onChanged());
            }}
          >
            Sync Casa dates
          </button>
        </div>
      ) : null}
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
