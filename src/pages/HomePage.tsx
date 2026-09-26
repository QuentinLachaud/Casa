import { useEffect, useState } from 'react';
import { api } from '../api';
import type { CalendarEvent, HomeRegistry, Household, Person } from '../types';
import { EventRow } from '../components/EventRow';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function pounds(value: number | null | undefined) {
  return typeof value === 'number' ? `£${(value / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—';
}

const emptyProfile = {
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

export function HomePage({
  household,
  people,
  refreshKey,
  onOpenEvent
}: {
  household: Household;
  people: Person[];
  refreshKey: number;
  onOpenEvent: (event: CalendarEvent) => void;
}) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [registry, setRegistry] = useState<HomeRegistry | null>(null);
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState<any>(emptyProfile);
  const [error, setError] = useState('');

  const load = () => {
    const from = new Date();
    const to = new Date(from.getTime() + 365 * 24 * 60 * 60 * 1000);
    void api.events(from.toISOString(), to.toISOString()).then(setEvents).catch(() => setEvents([]));
    void api.home().then((data) => {
      setRegistry(data);
      setProfile({ ...emptyProfile, ...(data.profile ?? {}) });
    }).catch(() => setRegistry(null));
  };
  useEffect(load, [refreshKey]);

  const saveHome = async () => {
    setError('');
    try {
      const next = await api.updateHome(profile);
      setRegistry(next);
      setEditing(false);
      load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Home details could not be saved.');
    }
  };

  const addService = async () => {
    const provider = window.prompt('Provider');
    if (!provider) return;
    const category = window.prompt('Type, for example Energy or Broadband') ?? 'Service';
    const renewalDate = window.prompt('Renewal date (YYYY-MM-DD), optional') || null;
    const amount = window.prompt('Regular payment in pounds, optional') || '';
    await api.createService({ provider, category, renewalDate, amountPence: amount ? Math.round(Number(amount) * 100) : null });
    load();
  };

  const addDocument = async () => {
    const title = window.prompt('Document title');
    if (!title) return;
    const documentType = window.prompt('Document type, for example Insurance or Identity') ?? 'Other';
    const person = people.length ? window.prompt(`Person ID (optional): ${people.map((p) => `${p.displayName}=${p.id}`).join(', ')}`) : null;
    const expiryDate = window.prompt('Expiry date (YYYY-MM-DD), optional') || null;
    const tags = (window.prompt('Tags, comma separated, optional') || '').split(',').map((tag) => tag.trim()).filter(Boolean);
    const important = window.confirm('Mark this as important household information?');
    const permanent = important ? window.confirm('Is this also permanent/archive information?') : false;
    await api.createDocument({
      title,
      documentType,
      personIds: person ? [person] : [],
      tags,
      important,
      permanent,
      expiryDate
    });
    load();
  };

  return (
    <div className="page-content home-page">
      <header className="home-header compact">
        <span className="wordmark small">Casa</span>
        <h1>{greeting()}.</h1>
        <p>{registry?.profile?.addressLine1 || household.name}</p>
      </header>

      <section className="section-block home-summary" aria-labelledby="home-heading">
        <div className="section-title-row">
          <div>
            <span className="eyebrow">Home</span>
            <h2 id="home-heading">{registry?.profile?.addressLine1 || 'Household details'}</h2>
          </div>
          <button className="text-button pressable" type="button" onClick={() => setEditing((value) => !value)}>
            {editing ? 'Close' : 'Edit'}
          </button>
        </div>
        {editing ? (
          <div className="home-editor">
            <label className="field-label">Address<input value={profile.addressLine1 ?? ''} onChange={(e) => setProfile({ ...profile, addressLine1: e.target.value })} /></label>
            <label className="field-label">Postcode<input value={profile.postcode ?? ''} onChange={(e) => setProfile({ ...profile, postcode: e.target.value })} /></label>
            <label className="field-label">Council<input value={profile.localAuthority ?? ''} onChange={(e) => setProfile({ ...profile, localAuthority: e.target.value })} /></label>
            <label className="field-label">Council tax band<input value={profile.councilTaxBand ?? ''} onChange={(e) => setProfile({ ...profile, councilTaxBand: e.target.value })} /></label>
            <label className="field-label">Council tax account<input value={profile.councilTaxAccountRef ?? ''} onChange={(e) => setProfile({ ...profile, councilTaxAccountRef: e.target.value })} /></label>
            <label className="field-label">Council tax payment (£)<input type="number" min="0" step="0.01" value={profile.councilTaxAmountPence == null ? '' : profile.councilTaxAmountPence / 100} onChange={(e) => setProfile({ ...profile, councilTaxAmountPence: e.target.value ? Math.round(Number(e.target.value) * 100) : null })} /></label>
            <label className="field-label">Mortgage lender<input value={profile.mortgageLender ?? ''} onChange={(e) => setProfile({ ...profile, mortgageLender: e.target.value })} /></label>
            <label className="field-label">Mortgage account<input value={profile.mortgageAccountRef ?? ''} onChange={(e) => setProfile({ ...profile, mortgageAccountRef: e.target.value })} /></label>
            <label className="field-label">Mortgage payment (£)<input type="number" min="0" step="0.01" value={profile.mortgagePaymentPence == null ? '' : profile.mortgagePaymentPence / 100} onChange={(e) => setProfile({ ...profile, mortgagePaymentPence: e.target.value ? Math.round(Number(e.target.value) * 100) : null })} /></label>
            <label className="field-label">Fixed rate ends<input type="date" value={profile.mortgageFixedEnd ?? ''} onChange={(e) => setProfile({ ...profile, mortgageFixedEnd: e.target.value || null })} /></label>
            <label className="field-label">Home insurer<input value={profile.insuranceProvider ?? ''} onChange={(e) => setProfile({ ...profile, insuranceProvider: e.target.value })} /></label>
            <label className="field-label">Policy number<input value={profile.insurancePolicyRef ?? ''} onChange={(e) => setProfile({ ...profile, insurancePolicyRef: e.target.value })} /></label>
            <label className="field-label">Insurance premium (£)<input type="number" min="0" step="0.01" value={profile.insurancePremiumPence == null ? '' : profile.insurancePremiumPence / 100} onChange={(e) => setProfile({ ...profile, insurancePremiumPence: e.target.value ? Math.round(Number(e.target.value) * 100) : null })} /></label>
            <label className="field-label">Insurance renewal<input type="date" value={profile.insuranceRenewalDate ?? ''} onChange={(e) => setProfile({ ...profile, insuranceRenewalDate: e.target.value || null })} /></label>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <button className="primary-button pressable" type="button" onClick={() => void saveHome()}>Save home</button>
          </div>
        ) : (
          <div className="home-facts">
            <div><span>Council tax</span><strong>{registry?.profile?.councilTaxBand ? `Band ${registry.profile.councilTaxBand}` : 'Not set'}</strong></div>
            <div><span>Mortgage</span><strong>{registry?.profile?.mortgageLender || 'Not set'}</strong></div>
            <div><span>Payment</span><strong>{pounds(registry?.profile?.mortgagePaymentPence)}</strong></div>
            <div><span>Insurance</span><strong>{registry?.profile?.insuranceProvider || 'Not set'}</strong></div>
          </div>
        )}
      </section>

      <section className="section-block" aria-labelledby="upcoming-heading">
        <div className="section-title-row"><h2 id="upcoming-heading">Important dates</h2></div>
        <div className="event-list">
          {events.length ? events.slice(0, 5).map((event) => (
            <EventRow key={event.id} event={event} onClick={() => onOpenEvent(event)} />
          )) : <p className="quiet-empty">No upcoming household dates.</p>}
        </div>
      </section>

      <section className="section-block">
        <div className="section-title-row"><h2>Services</h2><button className="text-button pressable" type="button" onClick={() => void addService()}>Add</button></div>
        <div className="registry-list">
          {registry?.services.length ? registry.services.map((service) => (
            <div className="registry-row" key={service.id}><div><strong>{service.provider}</strong><span>{service.category}</span></div><span>{pounds(service.amountPence)}</span></div>
          )) : <p className="quiet-empty">Add energy, broadband and other household services.</p>}
        </div>
      </section>

      <section className="section-block">
        <div className="section-title-row"><h2>Documents</h2><button className="text-button pressable" type="button" onClick={() => void addDocument()}>Add</button></div>
        <div className="registry-list">
          {registry?.documents.length ? registry.documents.map((document) => (
            <div className="registry-row" key={document.id}><div><strong>{document.title}</strong><span>{document.documentType}{document.important ? ' · Important' : ''}{document.permanent ? ' · Permanent' : ''}</span></div><span>{document.expiryDate || ''}</span></div>
          )) : <p className="quiet-empty">Organise important household documents by person and type.</p>}
        </div>
      </section>
    </div>
  );
}
