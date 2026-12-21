import {
  Plus,
  Search,
  ChevronRight,
  ChevronDown,
  Wrench,
  Zap,
  Wifi,
  Droplets,
  Flame
} from 'lucide-react';
import { RecordPreview, DateStatus } from '../components/RecordPreview';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { RegistrySheet } from '../components/RegistrySheet';
import type { HomeRegistry, HouseholdService } from '../types';

type ServiceDraft = {
  id: string | null;
  category: string;
  provider: string;
  accountRef: string;
  amount: string;
  frequency: string;
  contractName: string;
  renewalDate: string;
  notes: string;
};

const emptyDraft: ServiceDraft = {
  id: null,
  category: '',
  provider: '',
  accountRef: '',
  amount: '',
  frequency: 'monthly',
  contractName: '',
  renewalDate: '',
  notes: ''
};

function draftFrom(service: HouseholdService): ServiceDraft {
  return {
    id: service.id,
    category: service.category,
    provider: service.provider,
    accountRef: service.accountRef ?? '',
    amount: service.amountPence == null ? '' : String(service.amountPence / 100),
    frequency: service.frequency ?? '',
    contractName: service.contractName ?? '',
    renewalDate: service.renewalDate ?? '',
    notes: service.notes ?? ''
  };
}

function money(value: number | null) {
  return value == null
    ? null
    : `£${(value / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

export function ServicesPage({
  refreshKey,
  onChanged,
  initialRecordId,
  timezone
}: {
  refreshKey: number;
  onChanged: () => void;
  initialRecordId?: string;
  timezone: string;
}) {
  const [registry, setRegistry] = useState<HomeRegistry | null>(null);
  const [draft, setDraft] = useState<ServiceDraft | null>(null);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [previewId, setPreviewId] = useState<string | null>(initialRecordId ?? null);
  const preview = registry?.services.find((item) => item.id === previewId);
  const categories = [...new Set(registry?.services.map((item) => item.category) ?? [])].sort();
  const filtered = (registry?.services ?? []).filter(
    (item) =>
      (!category || item.category === category) &&
      [item.provider, item.category, item.contractName ?? '']
        .join(' ')
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase())
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = async () => {
    setLoadError(false);
    try {
      setRegistry(await api.home());
    } catch {
      setLoadError(true);
    }
  };

  useEffect(() => {
    void load();
  }, [refreshKey]);

  const save = async () => {
    if (!draft) return;
    setError('');
    const payload = {
      category: draft.category,
      provider: draft.provider,
      accountRef: draft.accountRef || null,
      amountPence: draft.amount.trim() ? Math.round(Number(draft.amount) * 100) : null,
      frequency: draft.frequency || null,
      contractName: draft.contractName || null,
      renewalDate: draft.renewalDate || null,
      notes: draft.notes || null
    };
    try {
      if (draft.id) await api.updateService(draft.id, payload);
      else await api.createService(payload);
      setDraft(null);
      setConfirmDelete(false);
      await load();
      onChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Service could not be saved.');
    }
  };

  const remove = async () => {
    if (!draft?.id) return;
    try {
      await api.deleteService(draft.id);
      setDraft(null);
      setPreviewId(null);
      setConfirmDelete(false);
      await load();
      onChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete record.');
    }
  };

  return (
    <div className="page-content registry-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Household administration</span>
          <h1>Services</h1>
        </div>
        <button
          className="round-primary pressable"
          type="button"
          aria-label="Add service"
          onClick={() => setDraft({ ...emptyDraft })}
        >
          <Plus size={21} />
        </button>
      </header>

      <section className="settings-section registry-list-section">
        <details className="disclosure">
          <summary>
            <Search size={17} aria-hidden="true" />
            <span>Search and filter</span>
            {query.trim() || category ? <span className="disclosure-indicator">Active</span> : null}
            <ChevronDown className="disclosure-chevron" size={16} aria-hidden="true" />
          </summary>
          <div className="record-filters">
            <label className="field-label">
              <Search size={15} aria-hidden="true" /> Search services
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name or type"
              />
            </label>
            <label className="field-label">
              Category
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="">All categories</option>
                {categories.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </details>
        {loadError ? (
          <p role="alert" className="knowledge-error">
            Could not load services.{' '}
            <button type="button" className="text-button pressable" onClick={() => void load()}>
              Try again
            </button>
          </p>
        ) : !registry ? (
          <p role="status" className="quiet-empty">
            Loading services…
          </p>
        ) : registry.services.length ? (
          <div className="registry-list">
            {filtered.map((service) => (
              <button
                className="registry-row registry-row-button pressable"
                key={service.id}
                type="button"
                onClick={() => setPreviewId(service.id)}
              >
                <span className="semantic-icon">
                  {service.category.toLowerCase().includes('energy') ||
                  service.category.toLowerCase().includes('electric') ? (
                    <Zap size={21} aria-hidden="true" />
                  ) : service.category.toLowerCase().includes('broadband') ||
                    service.category.toLowerCase().includes('internet') ? (
                    <Wifi size={21} aria-hidden="true" />
                  ) : service.category.toLowerCase().includes('water') ? (
                    <Droplets size={21} aria-hidden="true" />
                  ) : service.category.toLowerCase().includes('gas') ? (
                    <Flame size={21} aria-hidden="true" />
                  ) : (
                    <Wrench size={21} aria-hidden="true" />
                  )}
                </span>
                <div>
                  <strong>{service.provider}</strong>
                  <span>
                    {[service.category, service.contractName].filter(Boolean).join(' · ')}
                  </span>
                </div>
                <div className="registry-row-meta">
                  {money(service.amountPence) ? (
                    <strong>
                      {money(service.amountPence)}
                      {service.frequency ? ' / ' + service.frequency : ''}
                    </strong>
                  ) : null}
                  <span>
                    <DateStatus
                      date={service.renewalDate}
                      label="Renews"
                      empty="No renewal date"
                      timezone={timezone}
                    />
                  </span>
                </div>
                <ChevronRight className="record-chevron" size={17} aria-hidden="true" />
              </button>
            ))}
            {!filtered.length ? <p className="quiet-empty">No matching records.</p> : null}
          </div>
        ) : (
          <div className="registry-empty">
            <h2>No services yet</h2>
            <p>
              Add energy, broadband, water and other household providers here rather than on the
              daily Home screen.
            </p>
            <button
              className="small-primary pressable"
              type="button"
              onClick={() => setDraft({ ...emptyDraft })}
            >
              Add first service
            </button>
          </div>
        )}
      </section>

      {loadError ? null : registry && previewId && !preview && !draft ? (
        <p className="quiet-empty">The selected record is no longer available.</p>
      ) : null}
      {preview && !draft ? (
        <RecordPreview
          title={preview.provider}
          icon={<Wrench size={24} aria-hidden="true" />}
          onClose={() => setPreviewId(null)}
          onEdit={() => {
            setDraft(draftFrom(preview));
            setError('');
          }}
          details={[
            ['Category', preview.category],
            ['Contract', preview.contractName || 'Not recorded'],
            [
              'Payment',
              preview.amountPence === null
                ? 'Not recorded'
                : money(preview.amountPence) +
                  (preview.frequency ? ' / ' + preview.frequency : ' (frequency not recorded)')
            ],
            [
              'Renewal',
              <DateStatus
                key="renewal"
                date={preview.renewalDate}
                label="Renews"
                empty="No renewal date"
                timezone={timezone}
              />
            ],
            ['Account reference', preview.accountRef || 'Not recorded']
          ]}
          notes={preview.notes}
        />
      ) : null}
      {draft ? (
        <RegistrySheet
          title={draft.id ? 'Edit service' : 'Add service'}
          onClose={() => setDraft(null)}
        >
          <form
            className="registry-form"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <div className="form-two">
              <label className="field-label">
                Provider
                <input
                  required
                  value={draft.provider}
                  onChange={(e) => setDraft({ ...draft, provider: e.target.value })}
                  placeholder="Octopus Energy"
                />
              </label>
              <label className="field-label">
                Type
                <input
                  required
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                  placeholder="Energy"
                />
              </label>
            </div>
            <label className="field-label">
              Contract / plan
              <input
                value={draft.contractName}
                onChange={(e) => setDraft({ ...draft, contractName: e.target.value })}
              />
            </label>
            <label className="field-label">
              Account reference
              <input
                value={draft.accountRef}
                onChange={(e) => setDraft({ ...draft, accountRef: e.target.value })}
              />
            </label>
            <div className="form-two">
              <label className="field-label">
                Regular payment (£)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.amount}
                  onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
                />
              </label>
              <label className="field-label">
                Frequency
                <select
                  value={draft.frequency}
                  onChange={(e) => setDraft({ ...draft, frequency: e.target.value })}
                >
                  <option value="">Not set</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="annual">Annual</option>
                </select>
              </label>
            </div>
            <label className="field-label">
              Renewal / contract end
              <input
                type="date"
                value={draft.renewalDate}
                onChange={(e) => setDraft({ ...draft, renewalDate: e.target.value })}
              />
            </label>
            <label className="field-label">
              Notes
              <textarea
                rows={4}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </label>
            {error ? (
              <p className="form-error" role="alert">
                {error}
              </p>
            ) : null}

            {draft.id && confirmDelete ? (
              <div className="inline-confirmation" role="alert">
                <span>Delete this service?</span>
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
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete
                </button>
              ) : (
                <span />
              )}
              <button className="primary-button pressable" type="submit">
                {draft.id ? 'Save changes' : 'Add service'}
              </button>
            </div>
          </form>
        </RegistrySheet>
      ) : null}
    </div>
  );
}
