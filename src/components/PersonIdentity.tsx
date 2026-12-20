import type { Person } from '../types';
export function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => Array.from(part)[0]?.toLocaleUpperCase() ?? '')
      .join('') || '?'
  );
}
export function PersonIdentity({
  person,
  showName = false
}: {
  person: Pick<Person, 'displayName' | 'color'>;
  showName?: boolean;
}) {
  return (
    <span className="person-identity" title={person.displayName}>
      <span
        className="identity-initials"
        style={{ borderColor: person.color }}
        aria-label={person.displayName}
      >
        {initials(person.displayName)}
      </span>
      {showName ? <span>{person.displayName}</span> : null}
    </span>
  );
}
