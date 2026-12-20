import { useEffect, useState } from 'react';
import { House, Landmark, ShieldCheck } from 'lucide-react';
import { DateStatus } from '../components/RecordPreview';
import { api } from '../api';
import { RegistrySheet } from '../components/RegistrySheet';
import type { HomeProfile, HomeRegistry } from '../types';

const emptyProfile: HomeProfile = {
  addressLine1: '',
  addressLine2: '',
  city: '',
  postcode: '',
  country: 'United Kingdom',
  localAuthority: '',
  councilTaxBand: '',
  councilTaxAccountRef: '',
  councilTaxAmountPence: null,
  councilTaxFrequency: 'monthly',
  mortgageLender: '',
  mortgageAccountRef: '',
  mortgageBalancePence: null,
  mortgagePaymentPence: null,
  mortgageRateBps: null,
  mortgageType: '',
  mortgageFixedEnd: '',
  mortgageTermEnd: '',
  insuranceProvider: '',
  insurancePolicyRef: '',
  insurancePremiumPence: null,
  insuranceFrequency: 'annual',
  insuranceRenewalDate: '',
  insuranceAutoRenew: false
};

function pounds(value: number | null | undefined) {
  return typeof value === 'number'
    ? `£${(value / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
    : 'Not set';
}

function rate(value: number | null | undefined) {
  return typeof value === 'number' ? `${(value / 100).toFixed(2)}%` : 'Not set';
}

function address(profile: HomeProfile | null) {
  if (!profile) return 'Not set';
  const parts = [
    profile.addressLine1,
    profile.addressLine2,
    profile.city,
    profile.postcode,
    profile.country
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : 'Not set';
}

function fromPounds(value: string) {
  return value.trim() ? Math.round(Number(value) * 100) : null;
}

function fromPercent(value: string) {
  return value.trim() ? Math.round(Number(value) * 100) : null;
}

export function PropertyPage({
  refreshKey,
  onChanged,
  timezone
}: {
  refreshKey: number;
  onChanged: () => void;
  timezone: string;
}) {
  const [registry, setRegistry] = useState<HomeRegistry | null>(null);
  const [draft, setDraft] = useState<HomeProfile>(emptyProfile);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState(false);

  const load = async () => {
    setLoadError(false);
    try {
      const next = await api.home();
      setRegistry(next);
      if (!editing) setDraft({ ...emptyProfile, ...(next.profile ?? {}) });
    } catch {
      setLoadError(true);
    }
  };

  useEffect(() => {
    void load();
  }, [refreshKey]);

  const profile = registry?.profile ?? null;
  const update = <K extends keyof HomeProfile>(key: K, value: HomeProfile[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setError('');
    try {
      const next = await api.updateHome({ ...draft });
      setRegistry(next);
      setDraft({ ...emptyProfile, ...(next.profile ?? {}) });
      setEditing(false);
      onChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Property details could not be saved.');
    }
  };

  return (
    <div className="page-content registry-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Household administration</span>
          <h1>Property</h1>
        </div>
        <button
          className="small-primary pressable"
          type="button"
          disabled={!registry || loadError}
          onClick={() => {
            setDraft({ ...emptyProfile, ...(profile ?? {}) });
            setEditing(true);
          }}
        >
          Edit details
        </button>
      </header>

      {loadError ? (
        <p role="alert" className="knowledge-error">
          Could not load property details.{' '}
          <button type="button" className="text-button pressable" onClick={() => void load()}>
            Try again
          </button>
        </p>
      ) : !registry ? (
        <p role="status" className="quiet-empty">
          Loading property…
        </p>
      ) : (
        <div className="property-grid">
          <section className="settings-section property-card">
            <h2 className="icon-heading">
              <House size={22} aria-hidden="true" /> Address & council tax
            </h2>
            <div className="detail-list">
              <div className="detail-row">
                <span>Address</span>
                <strong>{address(profile)}</strong>
              </div>
              <div className="detail-row">
                <span>Council</span>
                <strong>{profile?.localAuthority || 'Not set'}</strong>
              </div>
              <div className="detail-row">
                <span>Band</span>
                <strong>
                  {profile?.councilTaxBand ? `Band ${profile.councilTaxBand}` : 'Not set'}
                </strong>
              </div>
              <div className="detail-row">
                <span>Payment</span>
                <strong>{pounds(profile?.councilTaxAmountPence)}</strong>
              </div>
            </div>
          </section>

          <section className="settings-section property-card">
            <h2 className="icon-heading">
              <Landmark size={22} aria-hidden="true" /> Mortgage
            </h2>
            <div className="detail-list">
              <div className="detail-row">
                <span>Lender</span>
                <strong>{profile?.mortgageLender || 'Not set'}</strong>
              </div>
              <div className="detail-row">
                <span>Balance</span>
                <strong>{pounds(profile?.mortgageBalancePence)}</strong>
              </div>
              <div className="detail-row">
                <span>Payment</span>
                <strong>{pounds(profile?.mortgagePaymentPence)}</strong>
              </div>
              <div className="detail-row">
                <span>Rate</span>
                <strong>{rate(profile?.mortgageRateBps)}</strong>
              </div>
              <div className="detail-row">
                <span>Fixed period ends</span>
                <strong>
                  <DateStatus
                    date={profile?.mortgageFixedEnd ?? null}
                    label="Ends"
                    empty="Not set"
                    timezone={timezone}
                  />
                </strong>
              </div>
            </div>
          </section>

          <section className="settings-section property-card">
            <h2 className="icon-heading">
              <ShieldCheck size={22} aria-hidden="true" /> Home insurance
            </h2>
            <div className="detail-list">
              <div className="detail-row">
                <span>Provider</span>
                <strong>{profile?.insuranceProvider || 'Not set'}</strong>
              </div>
              <div className="detail-row">
                <span>Policy</span>
                <strong>{profile?.insurancePolicyRef || 'Not set'}</strong>
              </div>
              <div className="detail-row">
                <span>Premium</span>
                <strong>{pounds(profile?.insurancePremiumPence)}</strong>
              </div>
              <div className="detail-row">
                <span>Renewal</span>
                <strong>
                  <DateStatus
                    date={profile?.insuranceRenewalDate ?? null}
                    label="Renews"
                    empty="Not set"
                    timezone={timezone}
                  />
                </strong>
              </div>
            </div>
          </section>
        </div>
      )}

      {editing ? (
        <RegistrySheet title="Edit property" onClose={() => setEditing(false)}>
          <form
            className="registry-form"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <fieldset>
              <legend>Address & council tax</legend>
              <label className="field-label">
                Address
                <input
                  value={draft.addressLine1 ?? ''}
                  onChange={(e) => update('addressLine1', e.target.value)}
                />
              </label>
              <label className="field-label">
                Address line 2
                <input
                  value={draft.addressLine2 ?? ''}
                  onChange={(e) => update('addressLine2', e.target.value)}
                />
              </label>
              <div className="form-two">
                <label className="field-label">
                  Town / city
                  <input
                    value={draft.city ?? ''}
                    onChange={(e) => update('city', e.target.value)}
                  />
                </label>
                <label className="field-label">
                  Postcode
                  <input
                    value={draft.postcode ?? ''}
                    onChange={(e) => update('postcode', e.target.value)}
                  />
                </label>
              </div>
              <label className="field-label">
                Country
                <input
                  value={draft.country ?? ''}
                  onChange={(e) => update('country', e.target.value)}
                />
              </label>
              <label className="field-label">
                Council
                <input
                  value={draft.localAuthority ?? ''}
                  onChange={(e) => update('localAuthority', e.target.value)}
                />
              </label>
              <div className="form-two">
                <label className="field-label">
                  Council tax band
                  <input
                    value={draft.councilTaxBand ?? ''}
                    onChange={(e) => update('councilTaxBand', e.target.value)}
                  />
                </label>
                <label className="field-label">
                  Account reference
                  <input
                    value={draft.councilTaxAccountRef ?? ''}
                    onChange={(e) => update('councilTaxAccountRef', e.target.value)}
                  />
                </label>
              </div>
              <div className="form-two">
                <label className="field-label">
                  Payment (£)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      draft.councilTaxAmountPence == null ? '' : draft.councilTaxAmountPence / 100
                    }
                    onChange={(e) => update('councilTaxAmountPence', fromPounds(e.target.value))}
                  />
                </label>
                <label className="field-label">
                  Frequency
                  <select
                    value={draft.councilTaxFrequency ?? ''}
                    onChange={(e) => update('councilTaxFrequency', e.target.value)}
                  >
                    <option value="">Not set</option>
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual</option>
                  </select>
                </label>
              </div>
            </fieldset>

            <fieldset>
              <legend>Mortgage</legend>
              <div className="form-two">
                <label className="field-label">
                  Lender
                  <input
                    value={draft.mortgageLender ?? ''}
                    onChange={(e) => update('mortgageLender', e.target.value)}
                  />
                </label>
                <label className="field-label">
                  Account reference
                  <input
                    value={draft.mortgageAccountRef ?? ''}
                    onChange={(e) => update('mortgageAccountRef', e.target.value)}
                  />
                </label>
              </div>
              <div className="form-two">
                <label className="field-label">
                  Balance (£)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      draft.mortgageBalancePence == null ? '' : draft.mortgageBalancePence / 100
                    }
                    onChange={(e) => update('mortgageBalancePence', fromPounds(e.target.value))}
                  />
                </label>
                <label className="field-label">
                  Payment (£)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      draft.mortgagePaymentPence == null ? '' : draft.mortgagePaymentPence / 100
                    }
                    onChange={(e) => update('mortgagePaymentPence', fromPounds(e.target.value))}
                  />
                </label>
              </div>
              <div className="form-two">
                <label className="field-label">
                  Rate (%)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={draft.mortgageRateBps == null ? '' : draft.mortgageRateBps / 100}
                    onChange={(e) => update('mortgageRateBps', fromPercent(e.target.value))}
                  />
                </label>
                <label className="field-label">
                  Type
                  <input
                    value={draft.mortgageType ?? ''}
                    onChange={(e) => update('mortgageType', e.target.value)}
                    placeholder="Fixed, tracker…"
                  />
                </label>
              </div>
              <div className="form-two">
                <label className="field-label">
                  Fixed period ends
                  <input
                    type="date"
                    value={draft.mortgageFixedEnd ?? ''}
                    onChange={(e) => update('mortgageFixedEnd', e.target.value || null)}
                  />
                </label>
                <label className="field-label">
                  Mortgage term ends
                  <input
                    type="date"
                    value={draft.mortgageTermEnd ?? ''}
                    onChange={(e) => update('mortgageTermEnd', e.target.value || null)}
                  />
                </label>
              </div>
            </fieldset>

            <fieldset>
              <legend>Home insurance</legend>
              <div className="form-two">
                <label className="field-label">
                  Provider
                  <input
                    value={draft.insuranceProvider ?? ''}
                    onChange={(e) => update('insuranceProvider', e.target.value)}
                  />
                </label>
                <label className="field-label">
                  Policy reference
                  <input
                    value={draft.insurancePolicyRef ?? ''}
                    onChange={(e) => update('insurancePolicyRef', e.target.value)}
                  />
                </label>
              </div>
              <div className="form-two">
                <label className="field-label">
                  Premium (£)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      draft.insurancePremiumPence == null ? '' : draft.insurancePremiumPence / 100
                    }
                    onChange={(e) => update('insurancePremiumPence', fromPounds(e.target.value))}
                  />
                </label>
                <label className="field-label">
                  Frequency
                  <select
                    value={draft.insuranceFrequency ?? ''}
                    onChange={(e) => update('insuranceFrequency', e.target.value)}
                  >
                    <option value="">Not set</option>
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual</option>
                  </select>
                </label>
              </div>
              <label className="field-label">
                Renewal date
                <input
                  type="date"
                  value={draft.insuranceRenewalDate ?? ''}
                  onChange={(e) => update('insuranceRenewalDate', e.target.value || null)}
                />
              </label>
              <label className="toggle-row registry-toggle">
                <span>Auto-renew</span>
                <input
                  type="checkbox"
                  checked={draft.insuranceAutoRenew}
                  onChange={(e) => update('insuranceAutoRenew', e.target.checked)}
                />
              </label>
            </fieldset>

            {error ? (
              <p className="form-error" role="alert">
                {error}
              </p>
            ) : null}
            <div className="registry-form-actions">
              <button
                className="text-button pressable"
                type="button"
                onClick={() => setEditing(false)}
              >
                Cancel
              </button>
              <button className="primary-button pressable" type="submit">
                Save property
              </button>
            </div>
          </form>
        </RegistrySheet>
      ) : null}
    </div>
  );
}
