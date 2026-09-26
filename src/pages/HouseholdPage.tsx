import { LogOut, Plus } from 'lucide-react';
import { useState } from 'react';
import { api } from '../api';
import { authClient } from '../auth';
import type { Household, Person } from '../types';
import { ThemeSetting } from '../components/ThemeSetting';

export function HouseholdPage({
  household,
  people,
  onPeopleChange
}: {
  household: Household;
  people: Person[];
  onPeopleChange: (people: Person[]) => void;
}) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteResult, setInviteResult] = useState('');
  const [addingPerson, setAddingPerson] = useState(false);
  const [personName, setPersonName] = useState('');

  const invite = async () => {
    const result = await api.invite(inviteEmail.trim() || null);
    setInviteResult(
      result.inviteUrl ?? `Invite sent · expires ${new Date(result.expiresAt).toLocaleDateString()}`
    );
  };

  const addPerson = async () => {
    if (!personName.trim()) return;
    const person = await api.createPerson({ displayName: personName.trim(), color: '#7A8FA6' });
    onPeopleChange([...people, person]);
    setPersonName('');
    setAddingPerson(false);
  };

  return (
    <div className="page-content household-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Household</span>
          <h1>{household.name}</h1>
        </div>
      </header>
      <section className="settings-section">
        <div className="settings-title">
          <h2>People</h2>
          <button
            className="icon-button pressable"
            type="button"
            aria-label="Add person"
            onClick={() => setAddingPerson((value) => !value)}
          >
            <Plus size={19} />
          </button>
        </div>
        <div className="people-list">
          {people.map((person) => (
            <div className="person-row" key={person.id}>
              <span
                className="person-avatar"
                style={{ backgroundColor: person.color }}
                aria-hidden="true"
              >
                {person.displayName.slice(0, 1).toUpperCase()}
              </span>
              <span>
                <strong>{person.displayName}</strong>
                <small>{person.linkedUserId ? 'Casa account' : 'Household person'}</small>
              </span>
            </div>
          ))}
        </div>
        {addingPerson ? (
          <div className="inline-add">
            <input
              aria-label="Person name"
              placeholder="Name"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
            />
            <button
              className="small-primary pressable"
              type="button"
              onClick={() => void addPerson()}
            >
              Add
            </button>
          </div>
        ) : null}
      </section>
      <section className="settings-section">
        <h2>Invite an adult</h2>
        <div className="inline-add">
          <input
            type="email"
            aria-label="Invite email"
            placeholder="Email (optional locally)"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
          />
          <button className="small-primary pressable" type="button" onClick={() => void invite()}>
            Invite
          </button>
        </div>
        {inviteResult ? <output className="invite-output">{inviteResult}</output> : null}
      </section>
      <ThemeSetting />
      <section className="settings-section subtle-boundary">
        <button
          className="settings-action pressable"
          type="button"
          onClick={() => void authClient.signOut()}
        >
          <LogOut size={19} /> Sign out
        </button>
      </section>
    </div>
  );
}
