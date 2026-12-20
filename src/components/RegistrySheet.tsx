import type { ReactNode } from 'react';
import { Sheet } from './Sheet';
export function RegistrySheet({
  title,
  onClose,
  children,
  busy = false,
  protectChanges = true
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
  protectChanges?: boolean;
}) {
  return (
    <Sheet title={title} onClose={onClose} registry busy={busy} protectChanges={protectChanges}>
      {children}
    </Sheet>
  );
}
