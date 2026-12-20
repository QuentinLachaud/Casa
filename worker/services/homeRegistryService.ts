import { z } from 'zod';
import type { Env } from '../env';
import type { RequestContext } from '../domain';
import { CasaError } from '../errors';

const dateString = z
  .union([
    z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/),
    z.literal(''),
    z.null()
  ])
  .optional();
const money = z.number().int().min(0).nullable().optional();

export const homeUpdateSchema = z
  .object({
    addressLine1: z.string().trim().max(160).nullable().optional(),
    addressLine2: z.string().trim().max(160).nullable().optional(),
    city: z.string().trim().max(120).nullable().optional(),
    postcode: z.string().trim().max(24).nullable().optional(),
    country: z.string().trim().max(80).nullable().optional(),
    localAuthority: z.string().trim().max(160).nullable().optional(),
    councilTaxBand: z.string().trim().max(12).nullable().optional(),
    councilTaxAccountRef: z.string().trim().max(120).nullable().optional(),
    councilTaxAmountPence: money,
    councilTaxFrequency: z.string().trim().max(40).nullable().optional(),
    mortgageLender: z.string().trim().max(160).nullable().optional(),
    mortgageAccountRef: z.string().trim().max(120).nullable().optional(),
    mortgageBalancePence: money,
    mortgagePaymentPence: money,
    mortgageRateBps: z.number().int().min(0).max(100000).nullable().optional(),
    mortgageType: z.string().trim().max(40).nullable().optional(),
    mortgageFixedEnd: dateString,
    mortgageTermEnd: dateString,
    insuranceProvider: z.string().trim().max(160).nullable().optional(),
    insurancePolicyRef: z.string().trim().max(120).nullable().optional(),
    insurancePremiumPence: money,
    insuranceFrequency: z.string().trim().max(40).nullable().optional(),
    insuranceRenewalDate: dateString,
    insuranceAutoRenew: z.boolean().optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'At least one home field must change');

const serviceSchema = z.object({
  category: z.string().trim().min(1).max(60),
  provider: z.string().trim().min(1).max(160),
  accountRef: z.string().trim().max(120).nullable().optional(),
  amountPence: money,
  frequency: z.string().trim().max(40).nullable().optional(),
  contractName: z.string().trim().max(120).nullable().optional(),
  renewalDate: dateString,
  notes: z.string().trim().max(1200).nullable().optional()
});

const documentSchema = z.object({
  title: z.string().trim().min(1).max(180),
  documentType: z.string().trim().min(1).max(80),
  personIds: z.array(z.string().uuid()).max(20).default([]),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  issueDate: dateString,
  expiryDate: dateString,
  important: z.boolean().default(false),
  permanent: z.boolean().default(false),
  notes: z.string().trim().max(2000).nullable().optional()
});

function ms(value?: string | null) {
  return value ? new Date(`${value}T12:00:00.000Z`).getTime() : null;
}

function isoDate(value: number | null) {
  return value ? new Date(value).toISOString().slice(0, 10) : null;
}

function parseJsonArray(value: string | null): string[] {
  try {
    const parsed = JSON.parse(value ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((entry) => typeof entry === 'string') : [];
  } catch {
    return [];
  }
}

async function rows<T>(statement: D1PreparedStatement) {
  const result = await statement.all<T>();
  return result.results ?? [];
}

export class HomeRegistryService {
  constructor(private readonly env: Env) {}

  private async assertPeople(context: RequestContext, personIds: string[]) {
    if (!personIds.length) return;
    const placeholders = personIds.map(() => '?').join(',');
    const found = await rows<{ id: string }>(
      this.env.DB.prepare(
        `SELECT id FROM people WHERE household_id = ? AND id IN (${placeholders})`
      ).bind(context.householdId, ...personIds)
    );
    if (found.length !== new Set(personIds).size)
      throw new CasaError('invalid', 'One or more people are unavailable.');
  }

  private async derivedEvent(
    context: RequestContext,
    sourceKind: string,
    sourceId: string,
    title: string,
    date: string | null | undefined,
    note: string | null = null
  ) {
    const existing = (
      await rows<{ event_id: string }>(
        this.env.DB.prepare(
          'SELECT event_id FROM derived_event_sources WHERE household_id = ? AND source_kind = ? AND source_id = ?'
        ).bind(context.householdId, sourceKind, sourceId)
      )
    )[0];

    if (!date) {
      if (existing) {
        await this.env.DB.batch([
          this.env.DB.prepare('DELETE FROM calendar_events WHERE id = ? AND household_id = ?').bind(
            existing.event_id,
            context.householdId
          )
        ]);
      }
      return;
    }

    const startsAt = ms(date)!;
    const endsAt = startsAt + 24 * 60 * 60 * 1000;
    const now = Date.now();
    if (existing) {
      await this.env.DB.prepare(
        'UPDATE calendar_events SET title = ?, starts_at = ?, ends_at = ?, all_day = 1, note = ?, updated_at = ? WHERE id = ? AND household_id = ?'
      )
        .bind(title, startsAt, endsAt, note, now, existing.event_id, context.householdId)
        .run();
      return;
    }

    const eventId = crypto.randomUUID();
    await this.env.DB.batch([
      this.env.DB.prepare(
        'INSERT INTO calendar_events (id,household_id,title,starts_at,ends_at,all_day,note,created_by_user_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)'
      ).bind(
        eventId,
        context.householdId,
        title,
        startsAt,
        endsAt,
        1,
        note,
        context.userId,
        now,
        now
      ),
      this.env.DB.prepare(
        'INSERT INTO derived_event_sources (household_id,source_kind,source_id,event_id) VALUES (?,?,?,?)'
      ).bind(context.householdId, sourceKind, sourceId, eventId)
    ]);
  }

  async get(context: RequestContext) {
    const profile =
      (
        await rows<Record<string, unknown>>(
          this.env.DB.prepare('SELECT * FROM home_profiles WHERE household_id = ?').bind(
            context.householdId
          )
        )
      )[0] ?? null;
    const services = await rows<Record<string, unknown>>(
      this.env.DB.prepare(
        'SELECT * FROM household_services WHERE household_id = ? ORDER BY category, provider'
      ).bind(context.householdId)
    );
    const documents = await rows<Record<string, unknown>>(
      this.env.DB.prepare(
        'SELECT d.*, EXISTS (SELECT 1 FROM document_attachments a WHERE a.document_id = d.id AND a.household_id = d.household_id) AS has_attached_file FROM household_documents d WHERE d.household_id = ? ORDER BY important DESC, permanent DESC, title'
      ).bind(context.householdId)
    );

    const p = profile as any;
    return {
      profile: profile
        ? {
            addressLine1: p.address_line1,
            addressLine2: p.address_line2,
            city: p.city,
            postcode: p.postcode,
            country: p.country,
            localAuthority: p.local_authority,
            councilTaxBand: p.council_tax_band,
            councilTaxAccountRef: p.council_tax_account_ref,
            councilTaxAmountPence: p.council_tax_amount_pence,
            councilTaxFrequency: p.council_tax_frequency,
            mortgageLender: p.mortgage_lender,
            mortgageAccountRef: p.mortgage_account_ref,
            mortgageBalancePence: p.mortgage_balance_pence,
            mortgagePaymentPence: p.mortgage_payment_pence,
            mortgageRateBps: p.mortgage_rate_bps,
            mortgageType: p.mortgage_type,
            mortgageFixedEnd: isoDate(p.mortgage_fixed_end),
            mortgageTermEnd: isoDate(p.mortgage_term_end),
            insuranceProvider: p.insurance_provider,
            insurancePolicyRef: p.insurance_policy_ref,
            insurancePremiumPence: p.insurance_premium_pence,
            insuranceFrequency: p.insurance_frequency,
            insuranceRenewalDate: isoDate(p.insurance_renewal_date),
            insuranceAutoRenew: Boolean(p.insurance_auto_renew)
          }
        : null,
      services: services.map((entry: any) => ({
        id: entry.id,
        category: entry.category,
        provider: entry.provider,
        accountRef: entry.account_ref,
        amountPence: entry.amount_pence,
        frequency: entry.frequency,
        contractName: entry.contract_name,
        renewalDate: isoDate(entry.renewal_date),
        notes: entry.notes
      })),
      documents: documents.map((entry: any) => ({
        id: entry.id,
        title: entry.title,
        documentType: entry.document_type,
        personIds: parseJsonArray(entry.person_ids_json),
        tags: parseJsonArray(entry.tags_json),
        issueDate: isoDate(entry.issue_date),
        expiryDate: isoDate(entry.expiry_date),
        important: Boolean(entry.important),
        permanent: Boolean(entry.permanent),
        notes: entry.notes,
        hasFile: Boolean(entry.storage_key || entry.has_attached_file)
      }))
    };
  }

  async updateHome(context: RequestContext, raw: unknown) {
    const input = homeUpdateSchema.parse(raw);
    const current = (await this.get(context)).profile ?? {};
    const value = { ...current, ...input } as Record<string, any>;
    await this.env.DB.prepare(
      `INSERT INTO home_profiles (
        household_id,address_line1,address_line2,city,postcode,country,local_authority,council_tax_band,
        council_tax_account_ref,council_tax_amount_pence,council_tax_frequency,mortgage_lender,mortgage_account_ref,
        mortgage_balance_pence,mortgage_payment_pence,mortgage_rate_bps,mortgage_type,mortgage_fixed_end,mortgage_term_end,
        insurance_provider,insurance_policy_ref,insurance_premium_pence,insurance_frequency,insurance_renewal_date,
        insurance_auto_renew,updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(household_id) DO UPDATE SET
        address_line1=excluded.address_line1,address_line2=excluded.address_line2,city=excluded.city,postcode=excluded.postcode,
        country=excluded.country,local_authority=excluded.local_authority,council_tax_band=excluded.council_tax_band,
        council_tax_account_ref=excluded.council_tax_account_ref,council_tax_amount_pence=excluded.council_tax_amount_pence,
        council_tax_frequency=excluded.council_tax_frequency,mortgage_lender=excluded.mortgage_lender,
        mortgage_account_ref=excluded.mortgage_account_ref,mortgage_balance_pence=excluded.mortgage_balance_pence,
        mortgage_payment_pence=excluded.mortgage_payment_pence,mortgage_rate_bps=excluded.mortgage_rate_bps,
        mortgage_type=excluded.mortgage_type,mortgage_fixed_end=excluded.mortgage_fixed_end,mortgage_term_end=excluded.mortgage_term_end,
        insurance_provider=excluded.insurance_provider,insurance_policy_ref=excluded.insurance_policy_ref,
        insurance_premium_pence=excluded.insurance_premium_pence,insurance_frequency=excluded.insurance_frequency,
        insurance_renewal_date=excluded.insurance_renewal_date,insurance_auto_renew=excluded.insurance_auto_renew,
        updated_at=excluded.updated_at`
    )
      .bind(
        context.householdId,
        value.addressLine1 ?? null,
        value.addressLine2 ?? null,
        value.city ?? null,
        value.postcode ?? null,
        value.country ?? null,
        value.localAuthority ?? null,
        value.councilTaxBand ?? null,
        value.councilTaxAccountRef ?? null,
        value.councilTaxAmountPence ?? null,
        value.councilTaxFrequency ?? null,
        value.mortgageLender ?? null,
        value.mortgageAccountRef ?? null,
        value.mortgageBalancePence ?? null,
        value.mortgagePaymentPence ?? null,
        value.mortgageRateBps ?? null,
        value.mortgageType ?? null,
        ms(value.mortgageFixedEnd),
        ms(value.mortgageTermEnd),
        value.insuranceProvider ?? null,
        value.insurancePolicyRef ?? null,
        value.insurancePremiumPence ?? null,
        value.insuranceFrequency ?? null,
        ms(value.insuranceRenewalDate),
        value.insuranceAutoRenew ? 1 : 0,
        Date.now()
      )
      .run();

    await this.derivedEvent(
      context,
      'mortgage',
      'primary',
      'Mortgage fixed period ends',
      value.mortgageFixedEnd,
      value.mortgageLender ? `Mortgage with ${value.mortgageLender}` : null
    );
    await this.derivedEvent(
      context,
      'home-insurance',
      'primary',
      'Home insurance renewal',
      value.insuranceRenewalDate,
      value.insuranceProvider ? `Home insurance with ${value.insuranceProvider}` : null
    );
    return this.get(context);
  }

  async createService(context: RequestContext, raw: unknown) {
    const input = serviceSchema.parse(raw);
    const id = crypto.randomUUID();
    const now = Date.now();
    await this.env.DB.prepare(
      'INSERT INTO household_services (id,household_id,category,provider,account_ref,amount_pence,frequency,contract_name,renewal_date,notes,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
    )
      .bind(
        id,
        context.householdId,
        input.category,
        input.provider,
        input.accountRef ?? null,
        input.amountPence ?? null,
        input.frequency ?? null,
        input.contractName ?? null,
        ms(input.renewalDate),
        input.notes ?? null,
        now,
        now
      )
      .run();
    await this.derivedEvent(
      context,
      'service',
      id,
      `${input.provider} contract renewal`,
      input.renewalDate,
      input.category
    );
    return this.get(context);
  }

  async updateService(context: RequestContext, id: string, raw: unknown) {
    const input = serviceSchema.partial().parse(raw);
    const existing = (
      await rows<any>(
        this.env.DB.prepare(
          'SELECT * FROM household_services WHERE household_id = ? AND id = ?'
        ).bind(context.householdId, id)
      )
    )[0];
    if (!existing) throw new CasaError('not-found', 'Service not found.');
    const value = {
      category: input.category ?? existing.category,
      provider: input.provider ?? existing.provider,
      accountRef: input.accountRef !== undefined ? input.accountRef : existing.account_ref,
      amountPence: input.amountPence !== undefined ? input.amountPence : existing.amount_pence,
      frequency: input.frequency !== undefined ? input.frequency : existing.frequency,
      contractName: input.contractName !== undefined ? input.contractName : existing.contract_name,
      renewalDate:
        input.renewalDate !== undefined ? input.renewalDate : isoDate(existing.renewal_date),
      notes: input.notes !== undefined ? input.notes : existing.notes
    };
    await this.env.DB.prepare(
      'UPDATE household_services SET category=?,provider=?,account_ref=?,amount_pence=?,frequency=?,contract_name=?,renewal_date=?,notes=?,updated_at=? WHERE household_id=? AND id=?'
    )
      .bind(
        value.category,
        value.provider,
        value.accountRef ?? null,
        value.amountPence ?? null,
        value.frequency ?? null,
        value.contractName ?? null,
        ms(value.renewalDate),
        value.notes ?? null,
        Date.now(),
        context.householdId,
        id
      )
      .run();
    await this.derivedEvent(
      context,
      'service',
      id,
      `${value.provider} contract renewal`,
      value.renewalDate,
      value.category
    );
    return this.get(context);
  }

  async deleteService(context: RequestContext, id: string) {
    await this.env.DB.prepare('DELETE FROM household_services WHERE household_id = ? AND id = ?')
      .bind(context.householdId, id)
      .run();
    await this.derivedEvent(context, 'service', id, '', null);
    return this.get(context);
  }

  async createDocument(context: RequestContext, raw: unknown) {
    const input = documentSchema.parse(raw);
    await this.assertPeople(context, input.personIds);
    const id = crypto.randomUUID();
    const now = Date.now();
    await this.env.DB.prepare(
      'INSERT INTO household_documents (id,household_id,title,document_type,person_ids_json,tags_json,issue_date,expiry_date,important,permanent,notes,storage_key,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
    )
      .bind(
        id,
        context.householdId,
        input.title,
        input.documentType,
        JSON.stringify(input.personIds),
        JSON.stringify(input.tags),
        ms(input.issueDate),
        ms(input.expiryDate),
        input.important ? 1 : 0,
        input.permanent ? 1 : 0,
        input.notes ?? null,
        null,
        now,
        now
      )
      .run();
    await this.derivedEvent(context, 'document', id, `${input.title} expires`, input.expiryDate);
    return this.get(context);
  }

  async updateDocument(context: RequestContext, id: string, raw: unknown) {
    const input = documentSchema.partial().parse(raw);
    const existing = (
      await rows<any>(
        this.env.DB.prepare(
          'SELECT * FROM household_documents WHERE household_id = ? AND id = ?'
        ).bind(context.householdId, id)
      )
    )[0];
    if (!existing) throw new CasaError('not-found', 'Document not found.');
    const people = input.personIds ?? parseJsonArray(existing.person_ids_json);
    await this.assertPeople(context, people);
    const value = {
      title: input.title ?? existing.title,
      documentType: input.documentType ?? existing.document_type,
      personIds: people,
      tags: input.tags ?? parseJsonArray(existing.tags_json),
      issueDate: input.issueDate !== undefined ? input.issueDate : isoDate(existing.issue_date),
      expiryDate: input.expiryDate !== undefined ? input.expiryDate : isoDate(existing.expiry_date),
      important: input.important ?? Boolean(existing.important),
      permanent: input.permanent ?? Boolean(existing.permanent),
      notes: input.notes !== undefined ? input.notes : existing.notes
    };
    await this.env.DB.prepare(
      'UPDATE household_documents SET title=?,document_type=?,person_ids_json=?,tags_json=?,issue_date=?,expiry_date=?,important=?,permanent=?,notes=?,updated_at=? WHERE household_id=? AND id=?'
    )
      .bind(
        value.title,
        value.documentType,
        JSON.stringify(value.personIds),
        JSON.stringify(value.tags),
        ms(value.issueDate),
        ms(value.expiryDate),
        value.important ? 1 : 0,
        value.permanent ? 1 : 0,
        value.notes ?? null,
        Date.now(),
        context.householdId,
        id
      )
      .run();
    await this.derivedEvent(context, 'document', id, `${value.title} expires`, value.expiryDate);
    return this.get(context);
  }

  async deleteDocument(context: RequestContext, id: string) {
    await this.env.DB.prepare('DELETE FROM household_documents WHERE household_id = ? AND id = ?')
      .bind(context.householdId, id)
      .run();
    await this.derivedEvent(context, 'document', id, '', null);
    return this.get(context);
  }
}
