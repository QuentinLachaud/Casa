import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { RegistrySheet } from '../components/RegistrySheet';
import { DocumentAttachment } from '../components/DocumentAttachment';
import type { HomeRegistry, HouseholdDocument, Person } from '../types';

type DocumentDraft = {
  id: string | null;
  title: string;
  documentType: string;
  personIds: string[];
  tags: string;
  issueDate: string;
  expiryDate: string;
  important: boolean;
  permanent: boolean;
  notes: string;
};

const emptyDraft: DocumentDraft = {
  id: null,
  title: '',
  documentType: '',
  personIds: [],
  tags: '',
  issueDate: '',
  expiryDate: '',
  important: false,
  permanent: false,
  notes: ''
};

function draftFrom(document: HouseholdDocument): DocumentDraft {
  return {
    id: document.id,
    title: document.title,
    documentType: document.documentType,
    personIds: document.personIds,
    tags: document.tags.join(', '),
    issueDate: document.issueDate ?? '',
    expiryDate: document.expiryDate ?? '',
    important: document.important,
    permanent: document.permanent,
    notes: document.notes ?? ''
  };
}

export function DocumentsPage({
  people,
  refreshKey,
  onChanged
}: {
  people: Person[];
  refreshKey: number;
  onChanged: () => void;
}) {
  const [registry, setRegistry] = useState<HomeRegistry | null>(null);
  const [draft, setDraft] = useState<DocumentDraft | null>(null);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);

  const load = async () => setRegistry(await api.home());

  useEffect(() => {
    void load();
  }, [refreshKey]);

  const personName = (id: string) =>
    people.find((person) => person.id === id)?.displayName ?? 'Unknown person';

  const togglePerson = (id: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      personIds: draft.personIds.includes(id)
        ? draft.personIds.filter((personId) => personId !== id)
        : [...draft.personIds, id]
    });
  };

  const save = async () => {
    if (!draft || fileBusy) return;
    setError('');
    const payload = {
      title: draft.title,
      documentType: draft.documentType,
      personIds: draft.personIds,
      tags: draft.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      issueDate: draft.issueDate || null,
      expiryDate: draft.expiryDate || null,
      important: draft.important,
      permanent: draft.permanent,
      notes: draft.notes || null
    };
    try {
      if (draft.id) await api.updateDocument(draft.id, payload);
      else await api.createDocument(payload);
      setDraft(null);
      setConfirmDelete(false);
      await load();
      onChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Document could not be saved.');
    }
  };

  const remove = async () => {
    if (!draft?.id) return;
    await api.deleteDocument(draft.id);
    setDraft(null);
    setConfirmDelete(false);
    await load();
    onChanged();
  };

  return (
    <div className="page-content registry-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Household administration</span>
          <h1>Documents</h1>
        </div>
        <button
          className="round-primary pressable"
          type="button"
          aria-label="Add document"
          onClick={() => setDraft({ ...emptyDraft })}
        >
          <Plus size={21} />
        </button>
      </header>

      <section className="settings-section registry-list-section">
        {registry?.documents.length ? (
          <div className="registry-list">
            {registry.documents.map((document) => (
              <button
                className="registry-row registry-row-button pressable"
                key={document.id}
                type="button"
                onClick={() => setDraft(draftFrom(document))}
              >
                <div>
                  <strong>{document.title}</strong>
                  <span>
                    {[document.documentType, ...document.personIds.map(personName)]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
                <div className="registry-row-meta">
                  <strong>
                    {document.important ? 'Important' : document.permanent ? 'Permanent' : ''}
                  </strong>
                  <span>
                    {document.expiryDate ? `Expires ${document.expiryDate}` : 'No expiry'}
                    {document.hasFile ? ' · File attached' : ''}
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="registry-empty">
            <h2>No documents yet</h2>
            <p>Keep household document metadata, ownership and expiry dates here.</p>
            <button
              className="small-primary pressable"
              type="button"
              onClick={() => setDraft({ ...emptyDraft })}
            >
              Add first document
            </button>
          </div>
        )}
      </section>

      {draft ? (
        <RegistrySheet
          title={draft.id ? 'Edit document' : 'Add document'}
          onClose={() => {
            if (!fileBusy) {
              setDraft(null);
              setConfirmDelete(false);
            }
          }}
        >
          <form
            className="registry-form"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <label className="field-label">
              Title
              <input
                required
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="Home insurance policy"
              />
            </label>
            <label className="field-label">
              Document type
              <input
                required
                value={draft.documentType}
                onChange={(e) => setDraft({ ...draft, documentType: e.target.value })}
                placeholder="Insurance"
              />
            </label>

            {people.length ? (
              <fieldset>
                <legend>People</legend>
                <div className="person-chips">
                  {people.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      className={`person-chip pressable ${draft.personIds.includes(person.id) ? 'selected' : ''}`}
                      aria-pressed={draft.personIds.includes(person.id)}
                      onClick={() => togglePerson(person.id)}
                    >
                      <span className="person-dot" style={{ backgroundColor: person.color }} />
                      {person.displayName}
                    </button>
                  ))}
                </div>
              </fieldset>
            ) : null}

            <label className="field-label">
              Tags
              <input
                value={draft.tags}
                onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
                placeholder="home, insurance, permanent"
              />
            </label>
            <div className="form-two">
              <label className="field-label">
                Issue date
                <input
                  type="date"
                  value={draft.issueDate}
                  onChange={(e) => setDraft({ ...draft, issueDate: e.target.value })}
                />
              </label>
              <label className="field-label">
                Expiry date
                <input
                  type="date"
                  value={draft.expiryDate}
                  onChange={(e) => setDraft({ ...draft, expiryDate: e.target.value })}
                />
              </label>
            </div>
            <label className="toggle-row registry-toggle">
              <span>Important household information</span>
              <input
                type="checkbox"
                checked={draft.important}
                onChange={(e) => setDraft({ ...draft, important: e.target.checked })}
              />
            </label>
            <label className="toggle-row registry-toggle">
              <span>Permanent / archive</span>
              <input
                type="checkbox"
                checked={draft.permanent}
                onChange={(e) => setDraft({ ...draft, permanent: e.target.checked })}
              />
            </label>
            <label className="field-label">
              Notes
              <textarea
                aria-label="Notes"
                rows={4}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </label>

            {draft.id ? (
              <DocumentAttachment
                key={draft.id}
                documentId={draft.id}
                onBusy={setFileBusy}
                onChanged={() => {
                  void load();
                  onChanged();
                }}
                onUseNotes={(notes) => {
                  if (
                    draft.notes.trim() &&
                    !window.confirm(
                      'Replace the current notes with this reviewed text? The document changes will not be saved until you press Save changes.'
                    )
                  )
                    return;
                  setDraft((current) => (current ? { ...current, notes } : current));
                }}
              />
            ) : (
              <p className="planner-detail">Save this document record to attach a private file.</p>
            )}

            {error ? (
              <p className="form-error" role="alert">
                {error}
              </p>
            ) : null}

            {draft.id && confirmDelete ? (
              <div className="inline-confirmation" role="alert">
                <span>Delete this document record and its attached file, if any?</span>
                <div>
                  <button
                    className="text-button pressable"
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Keep
                  </button>
                  <button
                    className="danger-button pressable"
                    type="button"
                    disabled={fileBusy}
                    onClick={() => void remove()}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ) : null}

            <div className="registry-form-actions">
              {draft.id && !confirmDelete ? (
                <button
                  className="text-button danger-text pressable"
                  type="button"
                  disabled={fileBusy}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete
                </button>
              ) : (
                <span />
              )}
              <button className="primary-button pressable" type="submit" disabled={fileBusy}>
                {draft.id ? 'Save changes' : 'Add document'}
              </button>
            </div>
          </form>
        </RegistrySheet>
      ) : null}
    </div>
  );
}
