CREATE TABLE home_profiles (
  household_id TEXT PRIMARY KEY NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  address_line1 TEXT,
  address_line2 TEXT,
  city TEXT,
  postcode TEXT,
  country TEXT,
  local_authority TEXT,
  council_tax_band TEXT,
  council_tax_account_ref TEXT,
  council_tax_amount_pence INTEGER,
  council_tax_frequency TEXT,
  mortgage_lender TEXT,
  mortgage_account_ref TEXT,
  mortgage_balance_pence INTEGER,
  mortgage_payment_pence INTEGER,
  mortgage_rate_bps INTEGER,
  mortgage_type TEXT,
  mortgage_fixed_end INTEGER,
  mortgage_term_end INTEGER,
  insurance_provider TEXT,
  insurance_policy_ref TEXT,
  insurance_premium_pence INTEGER,
  insurance_frequency TEXT,
  insurance_renewal_date INTEGER,
  insurance_auto_renew INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE TABLE household_services (
  id TEXT PRIMARY KEY NOT NULL,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  provider TEXT NOT NULL,
  account_ref TEXT,
  amount_pence INTEGER,
  frequency TEXT,
  contract_name TEXT,
  renewal_date INTEGER,
  notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX household_services_household_idx ON household_services(household_id);

CREATE TABLE household_documents (
  id TEXT PRIMARY KEY NOT NULL,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  document_type TEXT NOT NULL,
  person_ids_json TEXT NOT NULL DEFAULT '[]',
  tags_json TEXT NOT NULL DEFAULT '[]',
  issue_date INTEGER,
  expiry_date INTEGER,
  important INTEGER NOT NULL DEFAULT 0,
  permanent INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  storage_key TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX household_documents_household_idx ON household_documents(household_id);

CREATE TABLE derived_event_sources (
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  source_kind TEXT NOT NULL,
  source_id TEXT NOT NULL,
  event_id TEXT NOT NULL REFERENCES calendar_events(id) ON DELETE CASCADE,
  PRIMARY KEY (household_id, source_kind, source_id),
  UNIQUE(event_id)
);

CREATE TABLE calendar_preferences (
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  visible_calendar_ids_json TEXT NOT NULL DEFAULT '[]',
  writable_calendar_id TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (household_id, user_id)
);

CREATE TABLE calendar_sync_mappings (
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  local_event_id TEXT NOT NULL REFERENCES calendar_events(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_calendar_id TEXT NOT NULL,
  provider_event_id TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (household_id, user_id, local_event_id, provider)
);
CREATE UNIQUE INDEX calendar_sync_provider_event_uidx
  ON calendar_sync_mappings(household_id, user_id, provider, provider_calendar_id, provider_event_id);
