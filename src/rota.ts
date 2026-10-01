import type { RotaItem } from './types';

export const WEEKDAYS = [
  { index: 0, short: 'Mon', label: 'Monday' },
  { index: 1, short: 'Tue', label: 'Tuesday' },
  { index: 2, short: 'Wed', label: 'Wednesday' },
  { index: 3, short: 'Thu', label: 'Thursday' },
  { index: 4, short: 'Fri', label: 'Friday' },
  { index: 5, short: 'Sat', label: 'Saturday' },
  { index: 6, short: 'Sun', label: 'Sunday' }
] as const;

export const ROTA_DURATION_OPTIONS = [
  { minutes: 15, label: '15 min' },
  { minutes: 30, label: '30 min' },
  { minutes: 45, label: '45 min' },
  { minutes: 60, label: '1h' },
  { minutes: 90, label: '1.5h' },
  ...Array.from({ length: 23 }, (_, index) => {
    const hours = index + 2;
    return { minutes: hours * 60, label: `${hours}h` };
  })
];

export function occursOnDay(item: Pick<RotaItem, 'weekdays'>, weekday: number): boolean {
  return item.weekdays.includes(weekday);
}

export function minutesToTime(minutes: number): string {
  const safe = Math.max(0, Math.min(1439, Math.round(minutes)));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

export function timeToMinutes(value: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return 0;
  const hours = Math.max(0, Math.min(23, Number(match[1])));
  const minutes = Math.max(0, Math.min(59, Number(match[2])));
  return hours * 60 + minutes;
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (!hours) return `${remainder} min`;
  if (!remainder) return `${hours} hr${hours === 1 ? '' : 's'}`;
  return `${hours} hr ${remainder} min`;
}

export interface LaidOutRotaItem {
  item: RotaItem;
  lane: number;
  laneCount: number;
}

export function layoutOverlaps(
  items: RotaItem[],
  minimumVisualDurationMinutes = 0
): LaidOutRotaItem[] {
  const sorted = [...items].sort(
    (a, b) => a.startMinute - b.startMinute || b.durationMinutes - a.durationMinutes
  );
  const laneEnds: number[] = [];
  const placed = sorted.map((item) => {
    const start = item.startMinute;
    const end = start + Math.max(item.durationMinutes, minimumVisualDurationMinutes);
    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(end);
    } else {
      laneEnds[lane] = end;
    }
    return { item, lane };
  });
  const laneCount = Math.max(1, laneEnds.length);
  return placed.map(({ item, lane }) => ({ item, lane, laneCount }));
}
