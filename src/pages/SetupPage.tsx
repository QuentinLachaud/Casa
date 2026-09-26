import { useState } from 'react';
import { api } from '../api';
import { CasaLogo } from '../components/CasaLogo';

const COLORS = ['#5B7CFA', '#E56B6F', '#4D9F82', '#A56CC1', '#D28C3C', '#7A8FA6'];

export function SetupPage({
  defaultName,
  onCreated
}: {
  defaultName: string;
  onCreated: () => void;
}) {
  const [householdName, setHouseholdName] = useState('Home');
  const [displayName, setDisplayName] = useState(defaultName);
  const [color, setColor] = useState(COLORS[0]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    setError('');
    try {
      await api.createHousehold({
        name: householdName.trim(),
        displayName: displayName.trim(),
        color,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        locale: navigator.language || 'en'
      });
      onCreated();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create household.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="setup-page">
      <section className="setup-card">
        <CasaLogo compact />
        <h1>Make it yours.</h1>
        <div className="form-stack">
          <label>
            <span className="field-label">Household</span>
            <input
              value={householdName}
              onChange={(e) => setHouseholdName(e.target.value)}
              placeholder="Home"
            />
          </label>
          <label>
            <span className="field-label">Your name</span>
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </label>
          <div>
            <span className="field-label">Your color</span>
            <div className="color-options roomy" aria-label="Your color">
              {COLORS.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`color-choice large pressable ${color === value ? 'selected' : ''}`}
                  style={{ backgroundColor: value }}
                  aria-label={`Choose color ${value}`}
                  aria-pressed={color === value}
                  onClick={() => setColor(value)}
                />
              ))}
            </div>
          </div>
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
          <button
            className="primary-button pressable full"
            type="button"
            disabled={busy || !householdName.trim() || !displayName.trim()}
            onClick={() => void create()}
          >
            {busy ? 'Creating…' : 'Create household'}
          </button>
        </div>
      </section>
    </main>
  );
}
