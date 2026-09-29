import { describe, expect, it } from 'vitest';
import { layoutOverlaps, occursOnDay } from '../../src/rota';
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
});
