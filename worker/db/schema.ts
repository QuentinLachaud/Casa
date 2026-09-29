import { relations } from 'drizzle-orm';
import {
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
  calendarSyncMappings
};
