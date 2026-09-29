import type { CSSProperties } from 'react';
import { formatDuration, minutesToTime } from '../rota';
import type { RotaItem } from '../types';

export function RotaBlock({
  item,
  lane,
  laneCount,
  top,
  height,
  onClick
}: {
  item: RotaItem;
  lane: number;
  laneCount: number;
  top: number;
  height: number;
  onClick: () => void;
}) {
  const width = 100 / laneCount;
  const people = item.people.map((person) => person.displayName).join(', ');
  const style: CSSProperties = {
    top,
    minHeight: 44,
    height,
    left: `calc(${lane * width}% + 2px)`,
    width: `calc(${width}% - 4px)`,
    borderLeftColor: item.color
  };
  const label = `${item.title}, ${minutesToTime(item.startMinute)}, ${formatDuration(
    item.durationMinutes
  )}, ${people}`;

  return (
    <button
      type="button"
      className="rota-block pressable"
      style={style}
      onClick={onClick}
      aria-label={`Edit ${label}`}
    >
      <strong>{item.title}</strong>
      <span>
        {minutesToTime(item.startMinute)} · {formatDuration(item.durationMinutes)}
      </span>
      <small>{people}</small>
    </button>
  );
}
