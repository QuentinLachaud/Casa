import {
  CalendarDays,
  CalendarRange,
  FileText,
  FolderOpen,
  House,
  LayoutList,
  ListChecks,
  ShoppingBasket,
  Users,
  Wallet,
  Wrench,
  Package,
  Flag
} from 'lucide-react';

export type Tab =
  | 'home'
  | 'tasks'
  | 'shopping'
  | 'plans'
  | 'calendar'
  | 'rota'
  | 'schedule'
  | 'library'
  | 'property'
  | 'services'
  | 'documents'
  | 'assets'
  | 'money'
  | 'household';
export type Destination = 'home' | 'tasks' | 'calendar' | 'library' | 'household';
export const destinations = [
  { id: 'home', label: 'Today', icon: House },
  { id: 'tasks', label: 'Tasks', icon: ListChecks },
  { id: 'calendar', label: 'Schedule', icon: CalendarDays },
  { id: 'library', label: 'Library', icon: FolderOpen },
  { id: 'household', label: 'Family', icon: Users }
] as const;
export const taskSections = [
  { id: 'tasks', label: 'To-do', icon: ListChecks },
  { id: 'shopping', label: 'Shopping', icon: ShoppingBasket },
  { id: 'plans', label: 'Plans', icon: Flag }
] as const;
export const scheduleSections = [
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'rota', label: 'Weekly rota', icon: CalendarRange },
  { id: 'schedule', label: 'Agenda', icon: LayoutList }
] as const;
export const librarySections = [
  {
    id: 'property',
    label: 'Property',
    icon: House,
    description: 'Address, mortgage and insurance'
  },
  {
    id: 'services',
    label: 'Services',
    icon: Wrench,
    description: 'Providers, contracts and renewals'
  },
  {
    id: 'documents',
    label: 'Documents',
    icon: FileText,
    description: 'Important records and private files'
  },
  { id: 'assets', label: 'Assets', icon: Package, description: 'Warranties and maintenance' },
  { id: 'money', label: 'Money', icon: Wallet, description: 'Household costs and budget' }
] as const;
export function destinationFor(tab: Tab): Destination {
  if (taskSections.some((item) => item.id === tab)) return 'tasks';
  if (scheduleSections.some((item) => item.id === tab)) return 'calendar';
  if (tab === 'library' || librarySections.some((item) => item.id === tab)) return 'library';
  return tab === 'household' ? 'household' : 'home';
}
