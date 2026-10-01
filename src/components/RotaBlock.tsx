import type { CSSProperties } from 'react';
import { formatDuration, minutesToTime } from '../rota';
import type { RotaItem } from '../types';

export function RotaBlock({
  item,
  lane,
  laneCount,
  topPercent,
  heightPercent,
  compact,
  onClick
}: {
  item: RotaItem;
  lane: number;
  laneCount: number;
  topPercent: number;
  heightPercent: number;
  compact: boolean;
  onClick: () => void;
}) {
  const width = 100 / laneCount;
  const people = item.people.map((person) => person.displayName).join(', ');
  const style: CSSProperties = {
    top: `${topPercent}%`,
    height: `${Math.max(0.5, heightPercent)}%`,
    left: `calc(${lane * width}% + 2px)`,
    width: `calc(${width}% - 4px)`,
    borderLeftColor: item.color
  };
  const label = `${item.title}, ${minutesToTime(item.startMinute)}, ${formatDuration(
    item.durationMinutes
  )}, ${people}`;
  const showDetails = !compact && heightPercent >= 7.5;

  return (
    <button
      type="button"
      className={`rota-block pressable ${compact ? 'compact' : ''}`}
      style={style}
      onClick={onClick}
      aria-label={`Edit ${label}`}
      title={label}
    >
      <span className="rota-block-main">
        <strong>{item.title}</strong>
        {!compact ? <time>{minutesToTime(item.startMinute)}</time> : null}
      </span>
      {showDetails ? (
        <span className="rota-block-details">
          {formatDuration(item.durationMinutes)}
          {people ? ` · ${people}` : ''}
        </span>
      ) : null}
    </button>
  );
}
