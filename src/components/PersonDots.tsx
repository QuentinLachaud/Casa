import type { Person } from '../types';

export function PersonDots({ people }: { people: Person[] }) {
  if (!people.length) return null;
  return (
    <span
      className="person-dots"
      aria-label={people.map((person) => person.displayName).join(', ')}
    >
      {people.slice(0, 4).map((person) => (
        <span
          key={person.id}
          className="person-dot"
          style={{ backgroundColor: person.color }}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}
