import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventRow } from '../../src/components/EventRow';
import { PersonDots } from '../../src/components/PersonDots';
import { RotaBlock } from '../../src/components/RotaBlock';

const person = { id: 'p', displayName: 'Luca', color: '#4D9F82', linkedUserId: null };
const event = {
  id: 'e',
  title: 'Swimming',
  startsAt: '2026-10-01T09:00:00.000Z',
  endsAt: '2026-10-01T10:00:00.000Z',
  allDay: false,
  note: 'Bring towel',
  people: [person],
  createdAt: '2026-09-23T08:00:00.000Z',
  updatedAt: '2026-09-23T08:00:00.000Z'
};

afterEach(cleanup);

describe('accessible calendar presentation', () => {
  it('exposes person identity beyond color', () => {
    render(<PersonDots people={[person]} />);
    expect(screen.getByLabelText('Luca')).toBeInTheDocument();
    expect(screen.getByText('L', { exact: true })).toBeVisible();
  });

  it('shows the calendar date on upcoming events', () => {
    render(<EventRow event={event} showDate timezone="Europe/London" />);
    expect(screen.getByText(/1 Oct/i)).toBeVisible();
  });

  it('renders an event as a keyboard-operable button', () => {
    const onClick = vi.fn();
    render(<EventRow event={event} onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Open Swimming' });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByText('Bring towel')).toBeInTheDocument();
  });
  it('makes the rota assignee primary while keeping task and timing in accessible context', () => {
    const onClick = vi.fn();
    const { container } = render(
      <RotaBlock
        item={{
          id: 'r',
          title: 'Bedtime',
          startMinute: 1140,
          durationMinutes: 60,
          color: '#E56B6F',
          weekdays: [0, 2, 4],
          people: [person],
          createdAt: '2026-09-23T08:00:00.000Z',
          updatedAt: '2026-09-23T08:00:00.000Z'
        }}
        lane={0}
        laneCount={1}
        topPercent={0}
        heightPercent={10}
        compact={false}
        onClick={onClick}
      />
    );
    const button = screen.getByRole('button', { name: /Edit Bedtime, 19:00, 1 hr, Luca/i });
    expect(container.querySelector('.rota-block-assignee')).toHaveTextContent('Luca');
    expect(container.querySelector('.rota-block-task')).toHaveTextContent('Bedtime');
    expect(screen.queryByText('19:00')).not.toBeInTheDocument();
    expect(screen.queryByText('1 hr')).not.toBeInTheDocument();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('uses scarce compact rota-card space for the assignee rather than the task title', () => {
    const { container } = render(
      <RotaBlock
        item={{
          id: 'r-compact',
          title: 'Bedtime',
          startMinute: 1140,
          durationMinutes: 30,
          color: '#E56B6F',
          weekdays: [0],
          people: [person],
          createdAt: '2026-09-23T08:00:00.000Z',
          updatedAt: '2026-09-23T08:00:00.000Z'
        }}
        lane={0}
        laneCount={1}
        topPercent={0}
        heightPercent={3}
        compact
        onClick={vi.fn()}
      />
    );
    expect(container.querySelector('.rota-block-assignee')).toHaveTextContent('Luca');
    expect(container.querySelector('.rota-block-task')).not.toBeInTheDocument();
  });

  it('falls back to the task title when a rota responsibility has no assignee', () => {
    const { container } = render(
      <RotaBlock
        item={{
          id: 'r-unassigned',
          title: 'Bins',
          startMinute: 420,
          durationMinutes: 15,
          color: '#5B7CFA',
          weekdays: [1],
          people: [],
          createdAt: '2026-09-23T08:00:00.000Z',
          updatedAt: '2026-09-23T08:00:00.000Z'
        }}
        lane={0}
        laneCount={1}
        topPercent={0}
        heightPercent={3}
        compact
        onClick={vi.fn()}
      />
    );
    expect(container.querySelector('.rota-block-assignee')).toHaveTextContent('Bins');
    expect(screen.getByRole('button', { name: /Edit Bins, 07:00, 15 min/i })).toBeInTheDocument();
  });
});
