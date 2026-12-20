import { useState } from 'react';
import { api } from '../api';
import {
  ROTA_DURATION_OPTIONS,
  WEEKDAYS,
  formatDuration,
  minutesToTime,
  timeToMinutes
} from '../rota';
import type { Person, RotaItem } from '../types';
import { PersonPicker } from './PersonPicker';
import { Sheet } from './Sheet';

const COLORS = ['#5B7CFA', '#E56B6F', '#4D9F82', '#A56CC1', '#D28C3C', '#7A8FA6'];

export function RotaItemSheet({
  item,
  people,
  defaultWeekday,
  onPeopleChange,
  onClose,
  onSaved,
  onDeleted
}: {
  item?: RotaItem | null;
  people: Person[];
  defaultWeekday: number;
  onPeopleChange: (people: Person[]) => void;
  onClose: () => void;
  onSaved: (item: RotaItem) => void;
  onDeleted: (item: RotaItem) => void;
}) {
  const [title, setTitle] = useState(item?.title ?? '');
  const [startTime, setStartTime] = useState(minutesToTime(item?.startMinute ?? 420));
  const [durationMinutes, setDurationMinutes] = useState(item?.durationMinutes ?? 60);
  const [color, setColor] = useState(item?.color ?? COLORS[0]);
  const [weekdays, setWeekdays] = useState<number[]>(item?.weekdays ?? [defaultWeekday]);
  const [personIds, setPersonIds] = useState<string[]>(
    item?.people.map((person) => person.id) ?? []
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const hasPresetDuration = ROTA_DURATION_OPTIONS.some(
    (option) => option.minutes === durationMinutes
  );
  const durationOptions = hasPresetDuration
    ? ROTA_DURATION_OPTIONS
    : [
        { minutes: durationMinutes, label: `Current · ${formatDuration(durationMinutes)}` },
        ...ROTA_DURATION_OPTIONS
      ].sort((a, b) => a.minutes - b.minutes);

  const toggleDay = (day: number) => {
    setWeekdays((current) =>
      current.includes(day) ? current.filter((value) => value !== day) : [...current, day]
    );
  };

  const save = async () => {
    if (!title.trim()) {
      setError('Add a name for this responsibility.');
      return;
    }
    if (!weekdays.length) {
      setError('Choose at least one day.');
      return;
    }
    if (!personIds.length) {
      setError('Choose at least one person.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        title: title.trim(),
        startMinute: timeToMinutes(startTime),
        durationMinutes,
        color,
        weekdays: [...weekdays].sort((a, b) => a - b),
        personIds
      };
      const saved = item
        ? await api.updateRotaItem(item.id, payload)
        : await api.createRotaItem(payload);
      onSaved(saved);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Casa could not save this rota item.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!item || saving) return;
    setSaving(true);
    setError('');
    try {
      onDeleted(await api.deleteRotaItem(item.id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Casa could not delete this rota item.');
      setSaving(false);
    }
  };

  return (
    <Sheet title={item ? 'Edit rota item' : 'Add rota item'} onClose={onClose} busy={saving}>
      <div className="rota-form">
        <label>
          <span className="field-label">Responsibility</span>
          <input
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Morning with Luca"
            maxLength={120}
          />
        </label>
        <div className="rota-form-row">
          <label>
            <span className="field-label">Starts</span>
            <input
              type="time"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
            />
          </label>
          <label>
            <span className="field-label">Duration</span>
            <select
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(Number(event.target.value))}
              aria-label="Duration"
            >
              {durationOptions.map((option) => (
                <option key={option.minutes} value={option.minutes}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset className="rota-fieldset">
          <legend className="field-label">Repeats</legend>
          <div className="rota-day-choices">
            {WEEKDAYS.map((day) => (
              <button
                key={day.index}
                type="button"
                className={`rota-day-choice pressable ${
                  weekdays.includes(day.index) ? 'selected' : ''
                }`}
                aria-pressed={weekdays.includes(day.index)}
                onClick={() => toggleDay(day.index)}
              >
                {day.short}
              </button>
            ))}
          </div>
        </fieldset>
        <PersonPicker
          people={people}
          selected={personIds}
          onChange={setPersonIds}
          onPersonCreated={(person) => onPeopleChange([...people, person])}
        />
        <fieldset className="rota-fieldset">
          <legend className="field-label">Colour</legend>
          <div className="color-options" aria-label="Rota colour">
            {COLORS.map((value) => (
              <button
                key={value}
                type="button"
                className={`color-choice pressable ${color === value ? 'selected' : ''}`}
                style={{ backgroundColor: value }}
                aria-label={`Choose colour ${value}`}
                aria-pressed={color === value}
                onClick={() => setColor(value)}
              />
            ))}
          </div>
        </fieldset>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="sheet-actions">
          {item ? (
            <button
              className="danger-button pressable"
              type="button"
              disabled={saving}
              onClick={() => void remove()}
            >
              Delete
            </button>
          ) : (
            <span />
          )}
          <button
            className="primary-button pressable"
            type="button"
            disabled={saving}
            onClick={() => void save()}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
