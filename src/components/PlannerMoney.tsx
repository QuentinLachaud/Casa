import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import type { PlannerBudget, PlannerCosts } from '../../shared/planner';
import { parsePence } from './PlannerEditors';

const currency = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
export const pounds = (pence: number) => currency.format(pence / 100);
export function PlannerMoney({
  budget,
  refreshKey,
  onSaved
}: {
  budget: PlannerBudget;
  refreshKey: number;
  onSaved: () => void;
}) {
  const [costs, setCosts] = useState<PlannerCosts | null>(null);
  const [limit, setLimit] = useState(
    budget.monthlyLimitPence === null ? '' : (budget.monthlyLimitPence / 100).toFixed(2)
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [entryId, setEntryId] = useState('');
  const [quote, setQuote] = useState('');
  useEffect(() => {
    let active = true;
    setCosts(null);
    setError('');
    void api
      .plannerCosts()
      .then((value) => {
        if (active) setCosts(value);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not load costs.');
      });
    return () => {
      active = false;
    };
  }, [refreshKey, reload]);
  useEffect(() => {
    setLimit(budget.monthlyLimitPence === null ? '' : (budget.monthlyLimitPence / 100).toFixed(2));
  }, [budget.revision, budget.monthlyLimitPence]);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api.setPlannerBudget({
        monthlyLimitPence: parsePence(limit),
        revision: budget.revision
      });
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save budget.');
    } finally {
      setBusy(false);
    }
  };
  const entry = costs?.entries.find((value) => value.id === entryId);
  let comparison: number | null = null;
  try {
    const amount = parsePence(quote);
    if (entry?.annualPence != null && amount != null) comparison = entry.annualPence - amount * 12;
  } catch {
    /* incomplete what-if input */
  }
  return (
    <section className="planner-subsection" aria-labelledby="planner-money-heading">
      <h2 id="planner-money-heading">Household costs</h2>
      <p className="planner-detail">
        Recorded recurring costs only, not actual spending. Mortgage assumed monthly; monthly bills
        annualised over 12 payments. Excludes unknown prices and frequencies.
      </p>
      {error ? (
        <p role="alert" className="planner-error">
          {error}{' '}
          <button
            type="button"
            className="text-button pressable"
            onClick={() => setReload((value) => value + 1)}
          >
            Retry
          </button>
        </p>
      ) : null}
      {!costs && !error ? (
        <p role="status" className="planner-empty">
          Loading recorded costs…
        </p>
      ) : null}
      {costs ? (
        <>
          <div className="planner-metrics">
            <div>
              <strong className="planner-amount">{pounds(costs.monthlyPence)}</strong>
              <span>Monthly estimate</span>
            </div>
            <div>
              <strong className="planner-amount">{pounds(costs.annualPence)}</strong>
              <span>Annual estimate</span>
            </div>
            <div>
              <strong>{costs.excluded}</strong>
              <span>Missing details</span>
            </div>
          </div>
          {budget.monthlyLimitPence !== null ? (
            <div className="budget-summary">
              <progress
                aria-label="Recorded cost against monthly budget"
                max={Math.max(1, budget.monthlyLimitPence)}
                value={Math.min(costs.monthlyPence, Math.max(1, budget.monthlyLimitPence))}
              />
              <p
                className={
                  costs.monthlyPence > budget.monthlyLimitPence
                    ? 'planner-warning'
                    : 'planner-detail'
                }
              >
                {pounds(Math.abs(budget.monthlyLimitPence - costs.monthlyPence))}{' '}
                {costs.monthlyPence > budget.monthlyLimitPence ? 'above' : 'within'} recorded
                monthly budget
              </p>
            </div>
          ) : null}
          <div className="planner-list">
            {costs.entries.map((value) => (
              <div className="planner-row" key={value.id}>
                <div className="planner-row-main">
                  <strong>{value.title}</strong>
                  <span className="planner-detail">
                    {value.amountPence == null
                      ? 'Amount not recorded'
                      : pounds(value.amountPence) +
                        ' / ' +
                        (value.frequency ?? 'unknown frequency')}
                    {value.renewalDate ? ' · Review ' + value.renewalDate : ''}
                  </span>
                </div>
                <strong className="planner-amount">
                  {value.annualPence === null ? 'Excluded' : pounds(value.annualPence) + '/yr'}
                </strong>
              </div>
            ))}
          </div>
          {!costs.entries.length ? (
            <p className="planner-empty">
              Add your existing costs in Property and Services to populate this view.
            </p>
          ) : null}
          <form className="planner-capture" onSubmit={(event) => void save(event)}>
            <label className="field-label">
              Monthly recurring-cost target (£)
              <input
                value={limit}
                onChange={(event) => setLimit(event.target.value)}
                inputMode="decimal"
                placeholder="Not set"
                disabled={busy}
              />
            </label>
            <button type="submit" className="small-primary pressable" disabled={busy}>
              {busy ? 'Saving…' : 'Save budget'}
            </button>
          </form>
          <div className="planner-form">
            <h3>Compare a renewal quote</h3>
            <label className="field-label">
              Existing cost
              <select value={entryId} onChange={(event) => setEntryId(event.target.value)}>
                <option value="">Choose a recorded cost</option>
                {costs.entries
                  .filter((value) => value.annualPence !== null)
                  .map((value) => (
                    <option key={value.id} value={value.id}>
                      {value.title}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field-label">
              New monthly cost (£)
              <input
                inputMode="decimal"
                value={quote}
                onChange={(event) => setQuote(event.target.value)}
              />
            </label>
            {comparison !== null ? (
              <p className="planner-detail" role="status">
                Estimated {comparison >= 0 ? 'annual saving' : 'additional annual cost'}:{' '}
                <strong>{pounds(Math.abs(comparison))}</strong>
              </p>
            ) : null}
            <span className="planner-detail">
              What-if estimate only. Your saved contracts are unchanged.
            </span>
          </div>
        </>
      ) : null}
    </section>
  );
}
