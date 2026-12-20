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
  showName = false,
  decorative = false
}: {
  person: Pick<Person, 'displayName' | 'color'>;
  showName?: boolean;
  decorative?: boolean;
}) {
  return (
    <span className="person-identity" title={person.displayName}>
      <span
        className="identity-initials"
        style={{ borderColor: person.color }}
        role={decorative || showName ? undefined : 'img'}
        aria-label={decorative || showName ? undefined : person.displayName}
        aria-hidden={decorative || showName ? true : undefined}
      >
        {initials(person.displayName)}
      </span>
      {showName ? <span>{person.displayName}</span> : null}
    </span>
  );
}
