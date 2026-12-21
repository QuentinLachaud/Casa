import type { ReactNode } from 'react';
import type { CasaUiEffect } from '../types';
import {
  destinations,
  destinationFor,
  taskSections,
  scheduleSections,
  librarySections,
  type Tab
} from '../navigation';
import { CasaBar } from './CasaBar';

export type { Tab } from '../navigation';

export function AppShell({
  tab,
  onTab,
  children,
  onCasaChanged,
  onCasaEffect
}: {
  tab: Tab;
  onTab: (tab: Tab) => void;
  children: ReactNode;
  onCasaChanged: () => void;
  onCasaEffect: (effect: CasaUiEffect) => void;
}) {
  const destination = destinationFor(tab);
  const sections =
    destination === 'tasks'
      ? taskSections
      : destination === 'calendar'
        ? scheduleSections
        : destination === 'library' && tab !== 'library'
          ? librarySections
          : [];
  return (
    <div className="app-shell" data-area={destination}>
      <main className="app-main">
        {sections.length ? (
          <nav
            className="section-nav"
            aria-label={
              destination === 'tasks'
                ? 'Task views'
                : destination === 'calendar'
                  ? 'Schedule views'
                  : 'Library views'
            }
          >
            {sections.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className="section-nav-item pressable"
                data-tone={id}
                type="button"
                aria-current={tab === id ? 'page' : undefined}
                onClick={() => onTab(id)}
              >
                <Icon size={17} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        ) : null}
        {children}
      </main>
      <nav className="bottom-nav" aria-label="Casa navigation">
        {destinations.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`nav-item pressable ${destination === id ? 'active' : ''}`}
            data-tone={id}
            aria-current={destination === id ? 'page' : undefined}
            onClick={() => onTab(id)}
          >
            <Icon size={22} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <CasaBar onChanged={onCasaChanged} onEffect={onCasaEffect} destination={destination} />
    </div>
  );
}
