
CREATE TABLE rota_items (
  id TEXT PRIMARY KEY NOT NULL,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  start_minute INTEGER NOT NULL CHECK (start_minute >= 0 AND start_minute < 1440),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0 AND duration_minutes <= 1440),
  color TEXT NOT NULL,
  weekdays_json TEXT NOT NULL DEFAULT '[]',
  created_by_user_id TEXT NOT NULL REFERENCES user(id) ON DELETE RESTRICT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX rota_items_household_start_idx
  ON rota_items(household_id, start_minute);

CREATE TABLE rota_item_people (
  rota_item_id TEXT NOT NULL REFERENCES rota_items(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (rota_item_id, person_id)
);

CREATE INDEX rota_item_people_person_idx
  ON rota_item_people(person_id);
