import { ChevronRight, FolderOpen } from 'lucide-react';
import { librarySections, type Tab } from '../navigation';
export function LibraryPage({ onNavigate }: { onNavigate: (tab: Tab) => void }) {
  return (
    <div className="page-content library-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Your household knowledge</span>
          <h1>Library</h1>
          <p className="planner-detail">Find the information you need, when you need it.</p>
        </div>
        <FolderOpen size={28} aria-hidden="true" />
      </header>
      <div className="library-grid">
        {librarySections.map(({ id, label, description, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className="library-tile pressable"
            data-tone={id}
            onClick={() => onNavigate(id)}
          >
            <span className="semantic-icon">
              <Icon size={23} aria-hidden="true" />
            </span>
            <span className="library-tile-copy">
              <strong>{label}</strong>
              <span>{description}</span>
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
