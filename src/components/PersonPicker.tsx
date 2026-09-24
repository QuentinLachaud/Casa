import { Plus } from 'lucide-react';
import { useState } from 'react';
import { api } from '../api';
import type { Person } from '../types';

const COLORS = ['#5B7CFA', '#E56B6F', '#4D9F82', '#A56CC1', '#D28C3C', '#7A8FA6'];

export function PersonPicker({
  people,
  selected,
  onChange,
  onPersonCreated
}: {
  people: Person[];
  selected: string[];
  onChange: (ids: string[]) => void;
  onPersonCreated: (person: Person) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[0]);

  const toggle = (id: string) => {
    onChange(selected.includes(id) ? selected.filter((value) => value !== id) : [...selected, id]);
  };

  const add = async () => {
    if (!name.trim()) return;
    const person = await api.createPerson({ displayName: name.trim(), color });
    onPersonCreated(person);
    onChange([...selected, person.id]);
    setName('');
    setAdding(false);
  };

  return (
    <div className="person-picker">
      <span className="field-label">People</span>
      <div className="person-chips">
        {people.map((person) => {
          const active = selected.includes(person.id);
          return (
            <button
              key={person.id}
              type="button"
              className={`person-chip pressable ${active ? 'selected' : ''}`}
              aria-pressed={active}
              onClick={() => toggle(person.id)}
            >
              <span
                className="person-dot"
                style={{ backgroundColor: person.color }}
                aria-hidden="true"
              />
              {person.displayName}
            </button>
          );
        })}
        <button
          type="button"
          className="person-chip pressable"
          onClick={() => setAdding((value) => !value)}
        >
          <Plus size={16} aria-hidden="true" /> New
        </button>
      </div>
      {adding ? (
        <div className="inline-person-form">
          <input
            aria-label="New person name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Name"
          />
          <div className="color-options" aria-label="Person color">
            {COLORS.map((value) => (
              <button
                key={value}
                type="button"
                className={`color-choice pressable ${color === value ? 'selected' : ''}`}
                style={{ backgroundColor: value }}
                aria-label={`Choose color ${value}`}
                aria-pressed={color === value}
                onClick={() => setColor(value)}
              />
            ))}
          </div>
          <button className="small-primary pressable" type="button" onClick={() => void add()}>
            Add
          </button>
        </div>
      ) : null}
    </div>
  );
}
