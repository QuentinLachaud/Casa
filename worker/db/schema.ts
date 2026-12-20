import { relations, sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex
} from 'drizzle-orm/sqlite-core';

const timestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });

export const user = sqliteTable(
  'user',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
    image: text('image'),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [uniqueIndex('user_email_uidx').on(table.email)]
);

export const session = sqliteTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at').notNull(),
    token: text('token').notNull(),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' })
  },
  (table) => [
    uniqueIndex('session_token_uidx').on(table.token),
    index('session_user_idx').on(table.userId)
  ]
);

export const account = sqliteTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at'),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [
    index('account_user_idx').on(table.userId),
    uniqueIndex('account_provider_uidx').on(table.providerId, table.accountId)
  ]
);

export const verification = sqliteTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at'),
    updatedAt: timestamp('updated_at')
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)]
);

export const households = sqliteTable('households', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  timezone: text('timezone').notNull().default('UTC'),
  locale: text('locale').notNull().default('en'),
  createdAt: timestamp('created_at').notNull(),
  updatedAt: timestamp('updated_at').notNull()
});

export const householdMemberships = sqliteTable(
  'household_memberships',
  {
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['owner', 'adult'] })
      .notNull()
      .default('adult'),
    createdAt: timestamp('created_at').notNull()
  },
  (table) => [
    primaryKey({ columns: [table.householdId, table.userId] }),
    uniqueIndex('membership_user_uidx').on(table.userId)
  ]
);

export const people = sqliteTable(
  'people',
  {
    id: text('id').primaryKey(),
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    linkedUserId: text('linked_user_id').references(() => user.id, { onDelete: 'set null' }),
    displayName: text('display_name').notNull(),
    color: text('color').notNull(),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [
    index('people_household_idx').on(table.householdId),
    uniqueIndex('people_linked_user_uidx').on(table.householdId, table.linkedUserId)
  ]
);

export const householdInvites = sqliteTable(
  'household_invites',
  {
    id: text('id').primaryKey(),
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    intendedEmail: text('intended_email'),
    role: text('role', { enum: ['adult'] })
      .notNull()
      .default('adult'),
    expiresAt: timestamp('expires_at').notNull(),
    usedAt: timestamp('used_at'),
    createdByUserId: text('created_by_user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').notNull()
  },
  (table) => [
    uniqueIndex('invite_token_hash_uidx').on(table.tokenHash),
    index('invite_household_idx').on(table.householdId)
  ]
);

export const calendarEvents = sqliteTable(
  'calendar_events',
  {
    id: text('id').primaryKey(),
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    startsAt: timestamp('starts_at').notNull(),
    endsAt: timestamp('ends_at').notNull(),
    allDay: integer('all_day', { mode: 'boolean' }).notNull().default(false),
    note: text('note'),
    createdByUserId: text('created_by_user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    externalProvider: text('external_provider'),
    externalEventId: text('external_event_id'),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [
    index('events_household_start_idx').on(table.householdId, table.startsAt),
    uniqueIndex('events_external_uidx').on(
      table.householdId,
      table.externalProvider,
      table.externalEventId
    )
  ]
);

export const calendarEventPeople = sqliteTable(
  'calendar_event_people',
  {
    eventId: text('event_id')
      .notNull()
      .references(() => calendarEvents.id, { onDelete: 'cascade' }),
    personId: text('person_id')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' })
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.personId] }),
    index('event_people_person_idx').on(table.personId)
  ]
);

export const rotaItems = sqliteTable(
  'rota_items',
  {
    id: text('id').primaryKey(),
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    startMinute: integer('start_minute').notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    color: text('color').notNull(),
    weekdaysJson: text('weekdays_json').notNull().default('[]'),
    createdByUserId: text('created_by_user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [index('rota_items_household_start_idx').on(table.householdId, table.startMinute)]
);

export const rotaItemPeople = sqliteTable(
  'rota_item_people',
  {
    rotaItemId: text('rota_item_id')
      .notNull()
      .references(() => rotaItems.id, { onDelete: 'cascade' }),
    personId: text('person_id')
      .notNull()
      .references(() => people.id, { onDelete: 'cascade' })
  },
  (table) => [
    primaryKey({ columns: [table.rotaItemId, table.personId] }),
    index('rota_item_people_person_idx').on(table.personId)
  ]
);

export const casaConversationTurns = sqliteTable(
  'casa_conversation_turns',
  {
    id: text('id').primaryKey(),
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['user', 'assistant'] }).notNull(),
    content: text('content').notNull(),
    createdAt: timestamp('created_at').notNull()
  },
  (table) => [
    index('conversation_household_user_time_idx').on(
      table.householdId,
      table.userId,
      table.createdAt
    )
  ]
);

export const casaToolAudit = sqliteTable(
  'casa_tool_audit',
  {
    id: text('id').primaryKey(),
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    requestId: text('request_id').notNull(),
    source: text('source', { enum: ['assistant', 'mcp', 'api', 'system'] }).notNull(),
    toolName: text('tool_name').notNull(),
    status: text('status', { enum: ['success', 'error'] }).notNull(),
    errorName: text('error_name'),
    durationMs: integer('duration_ms').notNull(),
    createdAt: timestamp('created_at').notNull()
  },
  (table) => [index('tool_audit_household_time_idx').on(table.householdId, table.createdAt)]
);

export const homeProfiles = sqliteTable('home_profiles', {
  householdId: text('household_id')
    .primaryKey()
    .references(() => households.id, { onDelete: 'cascade' }),
  addressLine1: text('address_line1'),
  addressLine2: text('address_line2'),
  city: text('city'),
  postcode: text('postcode'),
  country: text('country'),
  localAuthority: text('local_authority'),
  councilTaxBand: text('council_tax_band'),
  councilTaxAccountRef: text('council_tax_account_ref'),
  councilTaxAmountPence: integer('council_tax_amount_pence'),
  councilTaxFrequency: text('council_tax_frequency'),
  mortgageLender: text('mortgage_lender'),
  mortgageAccountRef: text('mortgage_account_ref'),
  mortgageBalancePence: integer('mortgage_balance_pence'),
  mortgagePaymentPence: integer('mortgage_payment_pence'),
  mortgageRateBps: integer('mortgage_rate_bps'),
  mortgageType: text('mortgage_type'),
  mortgageFixedEnd: timestamp('mortgage_fixed_end'),
  mortgageTermEnd: timestamp('mortgage_term_end'),
  insuranceProvider: text('insurance_provider'),
  insurancePolicyRef: text('insurance_policy_ref'),
  insurancePremiumPence: integer('insurance_premium_pence'),
  insuranceFrequency: text('insurance_frequency'),
  insuranceRenewalDate: timestamp('insurance_renewal_date'),
  insuranceAutoRenew: integer('insurance_auto_renew', { mode: 'boolean' }).notNull().default(false),
  updatedAt: timestamp('updated_at').notNull()
});

export const householdServices = sqliteTable(
  'household_services',
  {
    id: text('id').primaryKey(),
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    category: text('category').notNull(),
    provider: text('provider').notNull(),
    accountRef: text('account_ref'),
    amountPence: integer('amount_pence'),
    frequency: text('frequency'),
    contractName: text('contract_name'),
    renewalDate: timestamp('renewal_date'),
    notes: text('notes'),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [index('household_services_household_idx').on(table.householdId)]
);

export const householdDocuments = sqliteTable(
  'household_documents',
  {
    id: text('id').primaryKey(),
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    documentType: text('document_type').notNull(),
    personIdsJson: text('person_ids_json').notNull().default('[]'),
    tagsJson: text('tags_json').notNull().default('[]'),
    issueDate: timestamp('issue_date'),
    expiryDate: timestamp('expiry_date'),
    important: integer('important', { mode: 'boolean' }).notNull().default(false),
    permanent: integer('permanent', { mode: 'boolean' }).notNull().default(false),
    notes: text('notes'),
    storageKey: text('storage_key'),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [index('household_documents_household_idx').on(table.householdId)]
);

export const derivedEventSources = sqliteTable(
  'derived_event_sources',
  {
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    sourceKind: text('source_kind').notNull(),
    sourceId: text('source_id').notNull(),
    eventId: text('event_id')
      .notNull()
      .references(() => calendarEvents.id, { onDelete: 'cascade' })
  },
  (table) => [
    primaryKey({ columns: [table.householdId, table.sourceKind, table.sourceId] }),
    uniqueIndex('derived_event_sources_event_uidx').on(table.eventId)
  ]
);

export const calendarPreferences = sqliteTable(
  'calendar_preferences',
  {
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    visibleCalendarIdsJson: text('visible_calendar_ids_json').notNull().default('[]'),
    writableCalendarId: text('writable_calendar_id'),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [primaryKey({ columns: [table.householdId, table.userId] })]
);

export const calendarSyncMappings = sqliteTable(
  'calendar_sync_mappings',
  {
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    localEventId: text('local_event_id')
      .notNull()
      .references(() => calendarEvents.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    providerCalendarId: text('provider_calendar_id').notNull(),
    providerEventId: text('provider_event_id').notNull(),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [
    primaryKey({ columns: [table.householdId, table.userId, table.localEventId, table.provider] }),
    uniqueIndex('calendar_sync_provider_event_uidx').on(
      table.householdId,
      table.userId,
      table.provider,
      table.providerCalendarId,
      table.providerEventId
    )
  ]
);

export const plannerGroups = sqliteTable(
  'planner_groups',
  {
    id: text('id').primaryKey().notNull(),
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['plan', 'asset'] }).notNull(),
    title: text('title').notNull(),
    category: text('category'),
    notes: text('notes'),
    targetDate: text('target_date'),
    purchaseDate: text('purchase_date'),
    warrantyDate: text('warranty_date'),
    documentId: text('document_id').references(() => householdDocuments.id, {
      onDelete: 'set null'
    }),
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    revision: integer('revision').notNull().default(1),
    updatedAt: text('updated_at').notNull()
  },
  (t) => [
    index('planner_groups_household_idx').on(t.householdId, t.kind, t.archived),
    check('planner_groups_kind_check', sql`${t.kind} IN ('plan','asset')`),
    check('planner_groups_title_check', sql`length(trim(${t.title})) BETWEEN 1 AND 160`),
    check('planner_groups_archive_check', sql`${t.archived} IN (0,1)`),
    check('planner_groups_revision_check', sql`${t.revision} > 0`),
    check(
      'planner_groups_date_check',
      sql`(${t.kind} = 'plan' AND ${t.purchaseDate} IS NULL AND ${t.warrantyDate} IS NULL) OR (${t.kind} = 'asset' AND ${t.targetDate} IS NULL)`
    )
  ]
);

export const plannerTasks = sqliteTable(
  'planner_tasks',
  {
    id: text('id').primaryKey().notNull(),
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['task', 'shopping', 'maintenance'] }).notNull(),
    title: text('title').notNull(),
    notes: text('notes'),
    assigneeId: text('assignee_id').references(() => people.id, { onDelete: 'set null' }),
    groupId: text('group_id').references(() => plannerGroups.id, { onDelete: 'set null' }),
    dueDate: text('due_date'),
    repeatRule: text('repeat_rule', { enum: ['none', 'daily', 'weekly'] })
      .notNull()
      .default('none'),
    quantity: text('quantity'),
    costPence: integer('cost_pence'),
    status: text('status', { enum: ['open', 'done'] })
      .notNull()
      .default('open'),
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    lastCompletedAt: text('last_completed_at'),
    previousDueDate: text('previous_due_date'),
    revision: integer('revision').notNull().default(1),
    updatedAt: text('updated_at').notNull()
  },
  (t) => [
    index('planner_tasks_household_idx').on(t.householdId, t.archived, t.status, t.dueDate),
    index('planner_tasks_group_idx').on(t.groupId),
    check('planner_tasks_kind_check', sql`${t.kind} IN ('task','shopping','maintenance')`),
    check('planner_tasks_title_check', sql`length(trim(${t.title})) BETWEEN 1 AND 160`),
    check('planner_tasks_repeat_check', sql`${t.repeatRule} IN ('none','daily','weekly')`),
    check('planner_tasks_cost_check', sql`${t.costPence} BETWEEN 0 AND 1000000000`),
    check('planner_tasks_status_check', sql`${t.status} IN ('open','done')`),
    check('planner_tasks_archive_check', sql`${t.archived} IN (0,1)`),
    check('planner_tasks_revision_check', sql`${t.revision} > 0`),
    check(
      'planner_tasks_repeat_date_check',
      sql`${t.repeatRule} = 'none' OR (${t.dueDate} IS NOT NULL AND ${t.kind} <> 'shopping')`
    ),
    check(
      'planner_tasks_kind_cost_check',
      sql`${t.kind} = 'maintenance' OR ${t.costPence} IS NULL`
    ),
    check('planner_tasks_quantity_check', sql`${t.kind} = 'shopping' OR ${t.quantity} IS NULL`)
  ]
);

export const plannerBudget = sqliteTable(
  'planner_budget',
  {
    householdId: text('household_id')
      .primaryKey()
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    monthlyLimitPence: integer('monthly_limit_pence'),
    revision: integer('revision').notNull().default(1)
  },
  (t) => [
    check('planner_budget_limit_check', sql`${t.monthlyLimitPence} BETWEEN 0 AND 1000000000`),
    check('planner_budget_revision_check', sql`${t.revision} > 0`)
  ]
);

export const plannerRotaExceptions = sqliteTable(
  'planner_rota_exceptions',
  {
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    rotaItemId: text('rota_item_id')
      .notNull()
      .references(() => rotaItems.id, { onDelete: 'cascade' }),
    occurrenceDate: text('occurrence_date').notNull(),
    mode: text('mode', { enum: ['normal', 'skip', 'handover'] }).notNull(),
    personId: text('person_id').references(() => people.id, { onDelete: 'cascade' }),
    note: text('note'),
    revision: integer('revision').notNull().default(1)
  },
  (t) => [
    primaryKey({ columns: [t.householdId, t.rotaItemId, t.occurrenceDate] }),
    check('planner_exceptions_mode_check', sql`${t.mode} IN ('normal','skip','handover')`),
    check('planner_exceptions_revision_check', sql`${t.revision} > 0`),
    check(
      'planner_exceptions_person_check',
      sql`(${t.mode} IN ('normal','skip') AND ${t.personId} IS NULL) OR (${t.mode} = 'handover' AND ${t.personId} IS NOT NULL)`
    )
  ]
);

export const documentAttachments = sqliteTable(
  'document_attachments',
  {
    documentId: text('document_id')
      .primaryKey()
      .notNull()
      .references(() => householdDocuments.id, { onDelete: 'cascade' }),
    householdId: text('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    filename: text('filename').notNull(),
    mimeType: text('mime_type', {
      enum: ['application/pdf', 'image/png', 'image/jpeg', 'text/plain']
    }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    contentBase64: text('content_base64').notNull(),
    version: text('version').notNull(),
    uploadedAt: text('uploaded_at').notNull()
  },
  (t) => [
    index('document_attachments_household_idx').on(t.householdId),
    check('document_attachment_filename_check', sql`length(${t.filename}) BETWEEN 1 AND 180`),
    check(
      'document_attachment_mime_check',
      sql`${t.mimeType} IN ('application/pdf','image/png','image/jpeg','text/plain')`
    ),
    check('document_attachment_size_check', sql`${t.sizeBytes} BETWEEN 1 AND 786432`),
    check('document_attachment_content_check', sql`length(${t.contentBase64}) <= 1048576`)
  ]
);

export const membershipRelations = relations(householdMemberships, ({ one }) => ({
  household: one(households, {
    fields: [householdMemberships.householdId],
    references: [households.id]
  }),
  user: one(user, { fields: [householdMemberships.userId], references: [user.id] })
}));

export const schema = {
  user,
  session,
  account,
  verification,
  households,
  householdMemberships,
  people,
  householdInvites,
  calendarEvents,
  calendarEventPeople,
  casaConversationTurns,
  casaToolAudit,
  homeProfiles,
  householdServices,
  householdDocuments,
  derivedEventSources,
  calendarPreferences,
  calendarSyncMappings,
  plannerGroups,
  plannerTasks,
  plannerBudget,
  plannerRotaExceptions,
  documentAttachments
};
