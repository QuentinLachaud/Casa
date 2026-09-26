export function CasaLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`casa-logo ${compact ? 'compact' : ''}`} aria-label="Casa">
      <span className="casa-logo-square" aria-hidden="true" />
      <span className="casa-logo-word">CASA</span>
    </span>
  );
}
