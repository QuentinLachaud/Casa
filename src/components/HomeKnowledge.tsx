import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ChevronRight,
  Search,
  AlertCircle,
  CheckCircle2,
  Users,
  CalendarDays,
  Repeat,
  House,
  Wrench,
  FileText,
  ListChecks,
  ShoppingBasket,
  Flag,
  Package
} from 'lucide-react';
import { api } from '../api';
import type { CalendarEvent, HouseholdAttention, HouseholdSearchResult } from '../types';
import type { Tab } from './AppShell';

type Navigate = (target: Tab) => void;
const typeIcons: Record<HouseholdSearchResult['type'], typeof Search> = {
  household: Users,
  person: Users,
  'calendar-event': CalendarDays,
  'rota-item': Repeat,
  'home-profile': House,
  service: Wrench,
  document: FileText,
  task: ListChecks,
  shopping: ShoppingBasket,
  maintenance: Wrench,
  plan: Flag,
  asset: Package
};
const searchTargets: Record<HouseholdSearchResult['type'], { tab: Tab; label: string }> = {
  household: { tab: 'household', label: 'Household' },
  person: { tab: 'household', label: 'Household' },
  'calendar-event': { tab: 'calendar', label: 'Calendar' },
  'rota-item': { tab: 'rota', label: 'Rota' },
  'home-profile': { tab: 'property', label: 'Property' },
  service: { tab: 'services', label: 'Services' },
  document: { tab: 'documents', label: 'Documents' },
  task: { tab: 'home', label: 'Tasks' },
  shopping: { tab: 'home', label: 'Shopping' },
  maintenance: { tab: 'home', label: 'Maintenance' },
  plan: { tab: 'home', label: 'Plans' },
  asset: { tab: 'home', label: 'Assets' }
};

export function HomeSearch({
  onNavigate,
  onOpenEvent,
  onPlannerResult,
  onRecord
}: {
  onNavigate: Navigate;
  onOpenEvent: (event: CalendarEvent) => void;
  onPlannerResult?: (result: HouseholdSearchResult) => void;
  onRecord?: (result: HouseholdSearchResult) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<HouseholdSearchResult[] | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState('');
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const search = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!query.trim() || pending) return;
    const value = query.trim();
    setSubmitted(value);
    setPending(true);
    setError('');
    setResults(null);
    try {
      setResults(await api.householdSearch(value));
    } catch {
      setError('Casa could not search. Try again.');
    } finally {
      setPending(false);
    }
  };
  const open = async (result: HouseholdSearchResult) => {
    if (result.type !== 'calendar-event') {
      if (
        onPlannerResult &&
        ['task', 'shopping', 'maintenance', 'plan', 'asset'].includes(result.type)
      ) {
        onPlannerResult(result);
        return;
      }
      if (onRecord && (result.type === 'document' || result.type === 'service')) {
        onRecord(result);
        return;
      }
      onNavigate(searchTargets[result.type].tab);
      return;
    }
    setError('');
    setPending(true);
    try {
      const event = await api.event(result.id);
      if (active.current) onOpenEvent(event);
    } catch {
      setError('This event could not be opened. Search again or open Calendar.');
    } finally {
      setPending(false);
    }
  };
  return (
    <section
      className="knowledge-panel"
      id="home-search-panel"
      aria-label="Find household information"
    >
      <form className="knowledge-search-form" onSubmit={(event) => void search(event)}>
        <label className="field-label knowledge-query">
          Search household
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={160}
            placeholder="Try passport or broadband"
            disabled={pending}
          />
        </label>
        <button
          type="submit"
          className="small-primary pressable"
          disabled={pending || !query.trim()}
        >
          <Search size={16} aria-hidden="true" /> Search
        </button>
      </form>
      {pending ? (
        <p className="quiet-empty" role="status">
          Loading…
        </p>
      ) : null}
      {error ? (
        <p className="knowledge-error" role="alert">
          {error}
        </p>
      ) : null}
      {results !== null ? (
        <>
          <p className="knowledge-caption" role="status">
            {results.length
              ? `${results.length} result${results.length === 1 ? '' : 's'} for “${submitted}”`
              : `No matching household records for “${submitted}”.`}
          </p>
          <div className="knowledge-list">
            {results.map((result) => {
              const target = searchTargets[result.type];
              const Icon = typeIcons[result.type];
              const detail =
                result.type === 'calendar-event' && result.subtitle
                  ? new Date(result.subtitle).toLocaleDateString()
                  : result.subtitle;
              return (
                <button
                  key={`${result.type}:${result.id}`}
                  type="button"
                  className="knowledge-row pressable"
                  disabled={pending}
                  onClick={() => void open(result)}
                  aria-label={`Open ${target.label}: ${result.title}`}
                >
                  <span className="semantic-icon small">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span className="knowledge-row-main">
                    <strong>{result.title}</strong>
                    <span>{[target.label, detail].filter(Boolean).join(' · ')}</span>
                  </span>
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </>
      ) : null}
    </section>
  );
}

function dueLabel(days: number) {
  if (days < 0) return `${Math.abs(days)} day${days === -1 ? '' : 's'} past recorded date`;
  if (days === 0) return 'Due today';
  return `Due in ${days} day${days === 1 ? '' : 's'}`;
}

export function HomeAttention({
  refreshKey,
  onNavigate
}: {
  refreshKey: number;
  onNavigate: Navigate;
}) {
  const [data, setData] = useState<HouseholdAttention | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    let active = true;
    setError(false);
    setData(null);
    void api
      .householdAttention()
      .then((value) => {
        if (active) setData(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [refreshKey, retry]);
  if (!data && !error)
    return (
      <p className="knowledge-caption" role="status">
        Checking recorded deadlines…
      </p>
    );

  return (
    <section className="section-block knowledge-attention" aria-labelledby="attention-heading">
      <div className="section-title-row">
        <div>
          <span className="eyebrow">Overdue &amp; next 30 days</span>
          <h2 id="attention-heading" className="icon-heading">
            <AlertCircle size={20} aria-hidden="true" /> Needs attention
          </h2>
        </div>
      </div>
      {error ? (
        <div role="alert" className="knowledge-error">
          Could not check household dates.{' '}
          <button
            type="button"
            className="text-button pressable"
            onClick={() => setRetry((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      ) : null}
      {data ? (
        <>
          {data.total === 0 ? (
            <p className="quiet-empty icon-heading">
              <CheckCircle2 size={18} aria-hidden="true" /> No recorded renewals or expiries due in
              the next 30 days.
            </p>
          ) : null}
          <div className="knowledge-list">
            {data.items.slice(0, expanded ? data.items.length : 4).map((item) => (
              <button
                key={item.id}
                type="button"
                className="knowledge-row pressable"
                onClick={() => onNavigate(item.target)}
                aria-label={`Review ${item.title}`}
              >
                <span className="knowledge-row-main">
                  <strong>{item.title}</strong>
                  <span>
                    {new Date(`${item.date}T00:00:00Z`).toLocaleDateString(undefined, {
                      timeZone: 'UTC',
                      dateStyle: 'medium'
                    })}
                  </span>
                </span>
                <span className={item.daysUntil < 0 ? 'knowledge-overdue' : 'knowledge-due'}>
                  {dueLabel(item.daysUntil)}
                </span>
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            ))}
          </div>
          {data.items.length > 4 ? (
            <button
              type="button"
              className="text-button pressable"
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? 'Show less' : `Show all ${data.items.length}`}
            </button>
          ) : null}
          {data.total > data.items.length ? (
            <p className="knowledge-caption">
              Showing {data.items.length} of {data.total} recorded dates. Review the relevant
              sections for the rest.
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
