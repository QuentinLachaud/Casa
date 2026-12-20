import type { Person } from '../types';
import { PersonIdentity } from './PersonIdentity';
export function PersonDots({ people }: { people: Person[] }) {
  if (!people.length) return null;
  return (
    <span
      className="person-dots"
      role="img"
      aria-label={people.map((person) => person.displayName).join(', ')}
    >
      {people.slice(0, 3).map((person) => (
        <PersonIdentity key={person.id} person={person} decorative />
      ))}
      {people.length > 3 ? <span className="identity-initials">+{people.length - 3}</span> : null}
    </span>
  );
}
