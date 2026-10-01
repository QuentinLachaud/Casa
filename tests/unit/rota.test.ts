import { describe, expect, it } from 'vitest';
import { ROTA_DURATION_OPTIONS, layoutOverlaps, occursOnDay } from '../../src/rota';
import type { RotaItem } from '../../src/types';

const item = (overrides: Partial<RotaItem> = {}): RotaItem => ({
  id: '00000000-0000-4000-8000-000000000001',
  title: 'Morning',
  startMinute: 420,
  durationMinutes: 60,
  color: '#5B7CFA',
  weekdays: [0, 2, 4],
  people: [],
  createdAt: '2026-09-29T08:00:00.000Z',
  updatedAt: '2026-09-29T08:00:00.000Z',
  ...overrides
});

describe('rota recurrence and overlap layout', () => {
  it('expands one definition only onto its selected weekdays', () => {
    expect([0, 1, 2, 3, 4, 5, 6].filter((day) => occursOnDay(item(), day))).toEqual([0, 2, 4]);
  });

  it('places overlapping responsibilities into separate lanes', () => {
    const first = item({ id: '00000000-0000-4000-8000-000000000001', startMinute: 420 });
    const second = item({ id: '00000000-0000-4000-8000-000000000002', startMinute: 450 });
    const later = item({ id: '00000000-0000-4000-8000-000000000003', startMinute: 510 });
    const layout = layoutOverlaps([first, second, later]);
    expect(layout.find((entry) => entry.item.id === first.id)?.lane).toBe(0);
    expect(layout.find((entry) => entry.item.id === second.id)?.lane).toBe(1);
    expect(layout.find((entry) => entry.item.id === later.id)?.lane).toBe(0);
    expect(layout.every((entry) => entry.laneCount === 2)).toBe(true);
  });

  it('uses a visual minimum duration so adjacent short cards cannot cover each other', () => {
    const first = item({ startMinute: 420, durationMinutes: 15 });
    const second = item({
      id: '00000000-0000-4000-8000-000000000002',
      startMinute: 435,
      durationMinutes: 15
    });
    const layout = layoutOverlaps([first, second], 45);
    expect(layout.map((entry) => entry.lane)).toEqual([0, 1]);
    expect(layout.every((entry) => entry.laneCount === 2)).toBe(true);
  });
});

describe('rota duration presets', () => {
  it('offers the requested short presets followed by whole-hour multiples through 24 hours', () => {
    const minutes = ROTA_DURATION_OPTIONS.map((option) => option.minutes);
    expect(minutes.slice(0, 5)).toEqual([15, 30, 45, 60, 90]);
    expect(minutes.slice(5)).toEqual(Array.from({ length: 23 }, (_, index) => (index + 2) * 60));
  });
});
