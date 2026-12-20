import { Plus } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { RotaBlock } from '../components/RotaBlock';
import { RotaItemSheet } from '../components/RotaItemSheet';
import { WEEKDAYS, layoutOverlaps, occursOnDay } from '../rota';
import type { Person, RotaItem } from '../types';

const DEFAULT_START_MINUTE = 6 * 60;
const DEFAULT_END_MINUTE = 22 * 60;
const MIN_VISUAL_DURATION_MINUTES = 45;

type MobileView = 'day' | 'week';

function floorHour(minutes: number) {
  return Math.max(0, Math.floor(minutes / 60) * 60);
}

function ceilHour(minutes: number) {
  return Math.min(24 * 60, Math.ceil(minutes / 60) * 60);
}

export function RotaPage({
  people,
  onPeopleChange,
  refreshKey,
  onChanged
}: {
  people: Person[];
  onPeopleChange: (people: Person[]) => void;
  refreshKey: number;
  onChanged: () => void;
}) {
  const today = (new Date().getDay() + 6) % 7;
  const [items, setItems] = useState<RotaItem[]>([]);
  const [selectedDay, setSelectedDay] = useState(today);
  const [mobileView, setMobileView] = useState<MobileView>('day');
  const [sheet, setSheet] = useState<{ item?: RotaItem | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    void api
      .rota()
      .then(setItems)
      .catch((caught) =>
        setError(caught instanceof Error ? caught.message : 'Casa could not load the rota.')
      )
      .finally(() => setLoading(false));
  };

  useEffect(load, [refreshKey]);

  const bounds = useMemo(() => {
    if (!items.length) return { start: DEFAULT_START_MINUTE, end: DEFAULT_END_MINUTE };
    return {
      start: floorHour(Math.min(DEFAULT_START_MINUTE, ...items.map((item) => item.startMinute))),
      end: ceilHour(
        Math.max(
          DEFAULT_END_MINUTE,
          ...items.map((item) => item.startMinute + item.durationMinutes)
        )
      )
    };
  }, [items]);

  const spanMinutes = Math.max(60, bounds.end - bounds.start);
  const timelineStyle = {
    '--rota-hour-count': String(spanMinutes / 60)
  } as CSSProperties;

  const upsert = (saved: RotaItem) => {
    setItems((current) => {
      const exists = current.some((item) => item.id === saved.id);
      return exists
        ? current.map((item) => (item.id === saved.id ? saved : item))
        : [...current, saved];
    });
    setSheet(null);
    onChanged();
  };
  const removed = (deleted: RotaItem) => {
    setItems((current) => current.filter((item) => item.id !== deleted.id));
    setSheet(null);
    onChanged();
  };

  return (
    <div className="page-content rota-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Household</span>
          <h1>Rota</h1>
        </div>
        <button
          className="round-primary pressable"
          type="button"
          onClick={() => setSheet({})}
          aria-label="Add rota item"
        >
          <Plus size={22} />
        </button>
      </header>

      <p className="rota-intro">
        Your weekly pattern of recurring responsibilities. Use Agenda to change a single date.
      </p>

      <div className="rota-mobile-view-switch" role="group" aria-label="Rota view">
        <button
          type="button"
          className={`pressable ${mobileView === 'day' ? 'selected' : ''}`}
          aria-pressed={mobileView === 'day'}
          onClick={() => setMobileView('day')}
        >
          Day
        </button>
        <button
          type="button"
          className={`pressable ${mobileView === 'week' ? 'selected' : ''}`}
          aria-pressed={mobileView === 'week'}
          onClick={() => setMobileView('week')}
        >
          Week
        </button>
      </div>

      {mobileView === 'day' ? (
        <div className="rota-mobile-days" aria-label="Choose day">
          {WEEKDAYS.map((day) => (
            <button
              key={day.index}
              type="button"
              className={`rota-mobile-day pressable ${selectedDay === day.index ? 'selected' : ''}`}
              aria-pressed={selectedDay === day.index}
              onClick={() => setSelectedDay(day.index)}
            >
              {day.short}
            </button>
          ))}
        </div>
      ) : null}

      {error ? (
        <div className="rota-state" role="alert">
          <p>{error}</p>
          <button className="text-button pressable" type="button" onClick={load}>
            Try again
          </button>
        </div>
      ) : loading ? (
        <div className="rota-state" role="status">
          Loading rota…
        </div>
      ) : !items.length ? (
        <div className="rota-empty">
          <h2>No rota items yet</h2>
          <p>Add a recurring responsibility such as mornings, naps, baths or bedtime.</p>
          <button className="small-primary pressable" type="button" onClick={() => setSheet({})}>
            Add first item
          </button>
        </div>
      ) : (
        <section className={`rota-week rota-${mobileView}-view`} aria-label="Weekly rota">
          {WEEKDAYS.map((day) => {
            const dayItems = items.filter((item) => occursOnDay(item, day.index));
            const laidOut = layoutOverlaps(dayItems, MIN_VISUAL_DURATION_MINUTES);
            return (
              <div
                key={day.index}
                className={`rota-day ${selectedDay === day.index ? 'mobile-selected' : ''}`}
              >
                <header className="rota-day-header">
                  <strong>
                    <span className="rota-day-long">{day.label}</span>
                    <span className="rota-day-short">{day.short}</span>
                  </strong>
                  <span className="rota-item-count">
                    {dayItems.length} {dayItems.length === 1 ? 'item' : 'items'}
                  </span>
                </header>
                <div
                  className="rota-timeline"
                  style={timelineStyle}
                  aria-label={`${day.label} responsibilities`}
                >
                  {laidOut.map(({ item, lane, laneCount }) => {
                    const topPercent = ((item.startMinute - bounds.start) / spanMinutes) * 100;
                    const visualEnd = Math.min(
                      bounds.end,
                      item.startMinute + Math.max(item.durationMinutes, MIN_VISUAL_DURATION_MINUTES)
                    );
                    const heightPercent = ((visualEnd - item.startMinute) / spanMinutes) * 100;
                    return (
                      <RotaBlock
                        key={item.id}
                        item={item}
                        lane={lane}
                        laneCount={laneCount}
                        topPercent={topPercent}
                        heightPercent={Math.max(0.5, Math.min(100 - topPercent, heightPercent))}
                        compact={mobileView === 'week'}
                        onClick={() => setSheet({ item })}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {sheet ? (
        <RotaItemSheet
          item={sheet.item}
          people={people}
          defaultWeekday={selectedDay}
          onPeopleChange={onPeopleChange}
          onClose={() => setSheet(null)}
          onSaved={upsert}
          onDeleted={removed}
        />
      ) : null}
    </div>
  );
}
