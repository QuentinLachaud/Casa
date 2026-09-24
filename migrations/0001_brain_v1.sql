CREATE TABLE casa_conversation_turns (
  id TEXT PRIMARY KEY NOT NULL,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('user','assistant')),
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX conversation_household_user_time_idx
  ON casa_conversation_turns(household_id, user_id, created_at);

CREATE TABLE casa_tool_audit (
  id TEXT PRIMARY KEY NOT NULL,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK(source IN ('assistant','mcp','api','system')),
  tool_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('success','error')),
  error_name TEXT,
  duration_ms INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX tool_audit_household_time_idx
  ON casa_tool_audit(household_id, created_at);
