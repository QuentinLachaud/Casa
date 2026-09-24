import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EventRow } from '../../src/components/EventRow';
import { PersonDots } from '../../src/components/PersonDots';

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
});
