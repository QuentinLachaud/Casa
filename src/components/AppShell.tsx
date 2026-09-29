import { CalendarDays, ClipboardList, FileText, Home, House, Users, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';
import type { CasaUiEffect } from '../types';
import { CasaBar } from './CasaBar';

export type Tab =
  'home' | 'calendar' | 'rota' | 'property' | 'services' | 'documents' | 'household';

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
  const items: Array<{ id: Tab; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays },
    { id: 'rota', label: 'Rota', icon: ClipboardList },
    { id: 'property', label: 'Property', icon: House },
    { id: 'services', label: 'Services', icon: Wrench },
    { id: 'documents', label: 'Documents', icon: FileText },
    { id: 'household', label: 'Household', icon: Users }
  ];

  return (
    <div className="app-shell">
      <main className="app-main">{children}</main>
      <nav className="bottom-nav" aria-label="Casa navigation">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item pressable ${tab === item.id ? 'active' : ''}`}
              aria-current={tab === item.id ? 'page' : undefined}
              onClick={() => onTab(item.id)}
            >
              <Icon size={21} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      <CasaBar onChanged={onCasaChanged} onEffect={onCasaEffect} />
    </div>
  );
}
