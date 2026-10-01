import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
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

describe('accessible calendar presentation', () => {
  it('exposes person identity beyond color', () => {
    render(<PersonDots people={[person]} />);
    expect(screen.getByLabelText('Luca')).toBeInTheDocument();
  });

  it('renders an event as a keyboard-operable button', () => {
    const onClick = vi.fn();
    render(<EventRow event={event} onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Open Swimming' });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByText('Bring towel')).toBeInTheDocument();
  });
  it('renders rota responsibility, time and assignees beyond colour', () => {
    const onClick = vi.fn();
    render(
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
    expect(screen.getByText('Bedtime')).toBeInTheDocument();
    expect(screen.getByText(/Luca/)).toBeInTheDocument();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });
});
