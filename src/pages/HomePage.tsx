import { useEffect, useState, useRef } from 'react';
import {
  CalendarDays,
  ChevronRight,
  Circle,
  CircleCheck,
  ListChecks,
  Search,
  ShoppingBasket,
  Clock,
  Repeat,
  Plus
} from 'lucide-react';
import { api } from '../api';
import type { CalendarEvent, Household, HouseholdSearchResult, Person } from '../types';
import type { PlannerSnapshot, PlannerTask } from '../../shared/planner';
import { shiftDate } from '../../shared/planner';
import { EventRow } from '../components/EventRow';
import { HomeAttention, HomeSearch } from '../components/HomeKnowledge';
import { PlannerSchedulePanel } from '../components/PlannerSchedule';
import type { Tab } from '../navigation';
import { PersonIdentity } from '../components/PersonIdentity';

function greeting(timezone: string) {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: 'numeric',
      hourCycle: 'h23'
    }).format(new Date())
  );
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

export function HomePage({
  household,
  people,
  refreshKey,
  onChanged,
  onOpenEvent,
  onNavigate,
  onPlannerResult,
  onRecord
}: {
  household: Household;
  people: Person[];
  refreshKey: number;
  onChanged: () => void;
  onOpenEvent: (event: CalendarEvent) => void;
  onNavigate: (tab: Tab) => void;
  onPlannerResult: (result: HouseholdSearchResult) => void;
  onRecord: (result: HouseholdSearchResult) => void;
}) {
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [snapshot, setSnapshot] = useState<PlannerSnapshot | null>(null);
  const [eventsError, setEventsError] = useState(false);
  const [plannerError, setPlannerError] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const lock = useRef(false);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let active = true;
    setEventsError(false);
    setPlannerError(false);
    const from = new Date();
    const to = new Date(from.getTime() + 365 * 86400000);
    void api
      .events(from.toISOString(), to.toISOString())
      .then((value) => {
        if (active) setEvents(value);
      })
      .catch(() => {
        if (active) setEventsError(true);
      });
    void api
      .planner()
      .then((value) => {
        if (active) setSnapshot(value);
      })
      .catch(() => {
        if (active) setPlannerError(true);
      });
    return () => {
      active = false;
    };
  }, [refreshKey, retry]);
  useEffect(() => {
    const refresh = () => setRetry((value) => value + 1);
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);
  const open = (snapshot?.tasks ?? []).filter((task) => !task.archived && task.status === 'open');
  const tasks = open.filter((task) => task.kind !== 'shopping');
  const due = tasks
    .filter((task) => task.dueDate !== null && task.dueDate <= (snapshot?.today ?? ''))
    .sort(
      (a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '') || a.title.localeCompare(b.title)
    );
  const overdue = due.filter((task) => task.dueDate !== snapshot?.today).length;
  const deadlines =
    snapshot?.groups
      .filter(
        (group) =>
          !group.archived &&
          (group.targetDate ?? group.warrantyDate) !== null &&
          (group.targetDate ?? group.warrantyDate)! <= shiftDate(snapshot.today, 30)
      )
      .sort((a, b) =>
        (a.targetDate ?? a.warrantyDate ?? '').localeCompare(b.targetDate ?? b.warrantyDate ?? '')
      )
      .slice(0, 4) ?? [];
  const complete = async (task: PlannerTask) => {
    if (lock.current || plannerError) return;
    lock.current = true;
    setBusy(task.id);
    setActionError('');
    setNotice('');
    try {
      const updated = await api.taskState({
        id: task.id,
        revision: task.revision,
        action: 'complete'
      });
      setSnapshot((current) =>
        current
          ? {
              ...current,
              tasks: current.tasks.map((item) => (item.id === updated.id ? updated : item))
            }
          : current
      );
      setNotice(
        task.repeatRule === 'none'
          ? 'Completed ' + task.title
          : 'Completed ' + task.title + ' · next due ' + updated.dueDate
      );
      onChanged();
    } catch {
      setActionError('Could not complete that task. Refresh and try again.');
      setRetry((value) => value + 1);
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };
  return (
    <div className="page-content home-page today-page">
      <header className="home-header compact today-header">
        <div>
          <span className="eyebrow">
            {new Intl.DateTimeFormat(household.locale, {
              timeZone: household.timezone,
              dateStyle: 'full'
            }).format(new Date())}
          </span>
          <h1>{greeting(household.timezone)}.</h1>
          <p>{household.name}</p>
        </div>
        <button
          className="today-family pressable"
          type="button"
          aria-label="Open family"
          onClick={() => onNavigate('household')}
        >
          {people.slice(0, 3).map((person) => (
            <PersonIdentity key={person.id} person={person} />
          ))}
        </button>
      </header>
      <button
        className="today-search pressable"
        type="button"
        aria-expanded={searchOpen}
        onClick={() => setSearchOpen((value) => !value)}
      >
        <Search size={20} aria-hidden="true" />
        <span>{searchOpen ? 'Close search' : 'Find information'}</span>
        <ChevronRight size={17} aria-hidden="true" />
      </button>
      {searchOpen ? (
        <HomeSearch
          onNavigate={onNavigate}
          onOpenEvent={onOpenEvent}
          onPlannerResult={onPlannerResult}
          onRecord={onRecord}
        />
      ) : null}
      {plannerError || eventsError ? (
        <p role="alert" className="knowledge-error">
          Some household information could not be refreshed.{' '}
          <button
            type="button"
            className="text-button pressable"
            onClick={() => setRetry((value) => value + 1)}
          >
            Try again
          </button>
        </p>
      ) : null}
      <div className="today-actions">
        <button
          type="button"
          className="today-action pressable"
          data-tone="tasks"
          onClick={() => onNavigate('tasks')}
        >
          <Plus size={24} aria-hidden="true" />
          <strong>Add a task</strong>
          <span>
            {snapshot && !plannerError
              ? overdue + ' overdue · ' + (due.length - overdue) + ' today'
              : 'Open your to-do list'}
          </span>
        </button>
        <button
          type="button"
          className="today-action pressable"
          data-tone="shopping"
          onClick={() => onNavigate('shopping')}
        >
          <ShoppingBasket size={24} aria-hidden="true" />
          <strong>Shopping list</strong>
          <span>
            {snapshot && !plannerError
              ? open.filter((task) => task.kind === 'shopping').length + ' to buy'
              : 'Add things to buy'}
          </span>
        </button>
        <button
          type="button"
          className="today-action pressable"
          data-tone="calendar"
          onClick={() => onNavigate('calendar')}
        >
          <CalendarDays size={24} aria-hidden="true" />
          <strong>Schedule</strong>
          <span>See what's planned</span>
        </button>
      </div>
      {snapshot?.truncated ? (
        <p className="planner-warning" role="status">
          Counts reflect the first 100 loaded records. Search for other items.
        </p>
      ) : null}
      <div className="today-grid">
        <section className="today-card" data-tone="tasks" aria-labelledby="priorities-title">
          <div className="section-title-row">
            <h2 id="priorities-title">
              <ListChecks size={20} aria-hidden="true" /> Today's priorities
            </h2>
            <button
              className="text-button pressable"
              type="button"
              onClick={() => onNavigate('tasks')}
            >
              All tasks <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
          {actionError ? (
            <p role="alert" className="planner-error">
              {actionError}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="semantic-success">
              {notice}
            </p>
          ) : null}
          {!snapshot && !plannerError ? (
            <p role="status" className="quiet-empty">
              Loading tasks…
            </p>
          ) : null}
          {snapshot && !plannerError ? (
            due.length ? (
              due.slice(0, 4).map((task) => (
                <div key={task.id} className="today-task">
                  <button
                    type="button"
                    className="task-check pressable"
                    disabled={busy !== null}
                    aria-label={'Complete ' + task.title}
                    onClick={() => void complete(task)}
                  >
                    <Circle size={24} aria-hidden="true" />
                  </button>
                  <button
                    className="today-task-copy pressable"
                    type="button"
                    onClick={() =>
                      onPlannerResult({
                        type: task.kind,
                        id: task.id,
                        title: task.title,
                        subtitle: task.dueDate,
                        score: 0
                      })
                    }
                  >
                    <strong>{task.title}</strong>
                    <span
                      className={
                        task.dueDate !== snapshot.today ? 'semantic-danger' : 'planner-detail'
                      }
                    >
                      {task.dueDate === snapshot.today ? 'Today' : 'Overdue · ' + task.dueDate}
                      {task.repeatRule !== 'none' ? ' · Repeats ' + task.repeatRule : ''}
                    </span>
                  </button>
                  {task.assigneeId && people.find((person) => person.id === task.assigneeId) ? (
                    <PersonIdentity
                      person={people.find((person) => person.id === task.assigneeId)!}
                    />
                  ) : null}
                </div>
              ))
            ) : (
              <div className="today-empty">
                <CircleCheck size={24} aria-hidden="true" />
                <div>
                  <strong>Nothing due today</strong>
                  <p>
                    {tasks.length} open task{tasks.length === 1 ? '' : 's'} for later or without a
                    date.
                  </p>
                </div>
              </div>
            )
          ) : null}
          <button
            type="button"
            className="small-primary pressable"
            onClick={() => onNavigate('tasks')}
          >
            Manage tasks
          </button>
        </section>
        <section className="today-card" data-tone="calendar" aria-labelledby="upcoming-heading">
          <div className="section-title-row">
            <h2 id="upcoming-heading">
              <CalendarDays size={20} aria-hidden="true" /> Coming up
            </h2>
            <button
              type="button"
              className="text-button pressable"
              onClick={() => onNavigate('calendar')}
            >
              Calendar <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
          {events === null && !eventsError ? (
            <p role="status" className="quiet-empty">
              Loading events…
            </p>
          ) : null}
          {events && !eventsError ? (
            events.length ? (
              <div className="event-list">
                {events.slice(0, 4).map((event) => (
                  <EventRow
                    key={event.id}
                    event={event}
                    showDate
                    timezone={household.timezone}
                    onClick={() => onOpenEvent(event)}
                  />
                ))}
              </div>
            ) : (
              <p className="quiet-empty">Nothing planned ahead.</p>
            )
          ) : null}
        </section>
        <section className="today-card" data-tone="library" aria-label="Household deadlines">
          <HomeAttention refreshKey={refreshKey} onNavigate={onNavigate} />
          {deadlines.length && !plannerError ? (
            <div className="today-deadlines">
              <h3>Plans and warranties</h3>
              {deadlines.map((group) => (
                <button
                  type="button"
                  key={group.id}
                  className="knowledge-row pressable"
                  onClick={() =>
                    onPlannerResult({
                      id: group.id,
                      type: group.kind,
                      title: group.title,
                      subtitle: group.targetDate ?? group.warrantyDate,
                      score: 0
                    })
                  }
                >
                  <Clock size={18} aria-hidden="true" />
                  <span className="knowledge-row-main">
                    <strong>{group.title}</strong>
                    <span>
                      {group.kind === 'plan' ? 'Target' : 'Warranty'} ·{' '}
                      {group.targetDate ?? group.warrantyDate}
                    </span>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : null}
        </section>
        <section className="today-card" data-tone="household">
          <div className="section-title-row">
            <h2>
              <Repeat size={20} aria-hidden="true" /> Responsibilities
            </h2>
            <button
              type="button"
              className="text-button pressable"
              onClick={() => onNavigate('schedule')}
            >
              Agenda <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
          {snapshot && !plannerError ? (
            <PlannerSchedulePanel
              today={snapshot.today}
              people={people}
              refreshKey={refreshKey + retry}
              onChanged={onChanged}
              compact
            />
          ) : null}
        </section>
      </div>
    </div>
  );
}
