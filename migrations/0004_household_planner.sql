-- Additive only: no existing rows or tables are changed.
CREATE TABLE planner_groups (
  id TEXT PRIMARY KEY NOT NULL,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('plan','asset')),
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 160),
  category TEXT,
  notes TEXT,
  target_date TEXT,
  purchase_date TEXT,
  warranty_date TEXT,
  document_id TEXT REFERENCES household_documents(id) ON DELETE SET NULL,
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1)),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at TEXT NOT NULL,
  CHECK ((kind = 'plan' AND purchase_date IS NULL AND warranty_date IS NULL) OR
         (kind = 'asset' AND target_date IS NULL))
);
CREATE INDEX planner_groups_household_idx ON planner_groups(household_id, kind, archived);

CREATE TABLE planner_tasks (
  id TEXT PRIMARY KEY NOT NULL,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('task','shopping','maintenance')),
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 160),
  notes TEXT,
  assignee_id TEXT REFERENCES people(id) ON DELETE SET NULL,
  group_id TEXT REFERENCES planner_groups(id) ON DELETE SET NULL,
  due_date TEXT,
  repeat_rule TEXT NOT NULL DEFAULT 'none' CHECK (repeat_rule IN ('none','daily','weekly')),
  quantity TEXT,
  cost_pence INTEGER CHECK (cost_pence BETWEEN 0 AND 1000000000),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','done')),
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1)),
  last_completed_at TEXT,
  previous_due_date TEXT,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at TEXT NOT NULL,
  CHECK (repeat_rule = 'none' OR (due_date IS NOT NULL AND kind <> 'shopping')),
  CHECK (kind = 'maintenance' OR cost_pence IS NULL),
  CHECK (kind = 'shopping' OR quantity IS NULL)
);
CREATE INDEX planner_tasks_household_idx ON planner_tasks(household_id, archived, status, due_date);
CREATE INDEX planner_tasks_group_idx ON planner_tasks(group_id);

CREATE TABLE planner_budget (
  household_id TEXT PRIMARY KEY NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  monthly_limit_pence INTEGER CHECK (monthly_limit_pence BETWEEN 0 AND 1000000000),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0)
);

CREATE TABLE planner_rota_exceptions (
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  rota_item_id TEXT NOT NULL REFERENCES rota_items(id) ON DELETE CASCADE,
  occurrence_date TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('normal','skip','handover')),
  person_id TEXT REFERENCES people(id) ON DELETE CASCADE,
  note TEXT,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  CHECK ((mode IN ('normal','skip') AND person_id IS NULL) OR (mode = 'handover' AND person_id IS NOT NULL)),
  PRIMARY KEY (household_id, rota_item_id, occurrence_date)
);

CREATE TABLE document_attachments (
  document_id TEXT PRIMARY KEY NOT NULL REFERENCES household_documents(id) ON DELETE CASCADE,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  filename TEXT NOT NULL CHECK (length(filename) BETWEEN 1 AND 180),
  mime_type TEXT NOT NULL CHECK (mime_type IN ('application/pdf','image/png','image/jpeg','text/plain')),
  size_bytes INTEGER NOT NULL CHECK (size_bytes BETWEEN 1 AND 786432),
  content_base64 TEXT NOT NULL CHECK (length(content_base64) <= 1048576),
  version TEXT NOT NULL,
  uploaded_at TEXT NOT NULL
);
CREATE INDEX document_attachments_household_idx ON document_attachments(household_id);
