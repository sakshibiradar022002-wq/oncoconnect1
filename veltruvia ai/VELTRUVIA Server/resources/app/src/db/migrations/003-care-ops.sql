-- ═══════════════════════════════════════════════════════════════════════
-- 003 — Tumor board, caregiver delegated access
-- ═══════════════════════════════════════════════════════════════════════

-- ── Tumor board sessions ───────────────────────────────────────────
-- An MDT meeting with a date and a chair. Cases are attached to it; closing
-- the session freezes nothing retroactively — each case carries its own
-- snapshot of the record taken when it was added.
CREATE TABLE IF NOT EXISTS tumor_board_sessions (
  id            TEXT PRIMARY KEY,
  scheduled_for TEXT NOT NULL,             -- YYYY-MM-DD
  title         TEXT NOT NULL DEFAULT 'Tumor Board',
  location      TEXT,
  chair         TEXT,
  status        TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'open', 'closed', 'cancelled')),
  notes_enc     TEXT,
  created_by    TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  closed_at     TEXT,
  closed_by     TEXT
);
CREATE INDEX IF NOT EXISTS idx_tb_sessions_date ON tumor_board_sessions(scheduled_for DESC);
CREATE INDEX IF NOT EXISTS idx_tb_sessions_status ON tumor_board_sessions(status);

-- ── Tumor board cases ──────────────────────────────────────────────
-- snapshot_enc holds the frozen clinical picture at the moment the case was
-- added, so a later edit to the record cannot rewrite what the board saw.
CREATE TABLE IF NOT EXISTS tumor_board_cases (
  id            TEXT PRIMARY KEY,
  session_id    TEXT NOT NULL,
  patient_mrn   TEXT NOT NULL,
  question      TEXT,                      -- what the board is asked to decide
  snapshot_enc  TEXT,                      -- encrypted frozen summary
  decision_enc  TEXT,                      -- encrypted consensus
  status        TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'discussed', 'decided', 'deferred', 'withdrawn')),
  position      INTEGER NOT NULL DEFAULT 0,
  added_by      TEXT NOT NULL,
  added_at      TEXT NOT NULL,
  decided_by    TEXT,
  decided_at    TEXT,
  FOREIGN KEY (session_id) REFERENCES tumor_board_sessions(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_tb_cases_session ON tumor_board_cases(session_id, position);
CREATE INDEX IF NOT EXISTS idx_tb_cases_mrn ON tumor_board_cases(patient_mrn);

-- ── Caregiver delegated access ─────────────────────────────────────
-- A caregiver is a person the patient's clinician authorises to see a
-- scoped slice of the record (care plan, results, appointments). Access is
-- by opaque token, hashed at rest, revocable, and every read is audited.
-- It is NOT a login account: it cannot write, cannot see notes or imaging.
CREATE TABLE IF NOT EXISTS caregiver_links (
  id            TEXT PRIMARY KEY,
  patient_mrn   TEXT NOT NULL,
  name          TEXT NOT NULL,
  email_enc     TEXT,
  phone_enc     TEXT,
  relationship  TEXT,
  scopes        TEXT NOT NULL DEFAULT 'plan,results',  -- comma list
  token_hash    TEXT NOT NULL UNIQUE,                  -- sha256 of the access token
  consent_by    TEXT NOT NULL,                         -- clinician who recorded consent
  consent_at    TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  created_at    TEXT NOT NULL,
  revoked_by    TEXT,
  revoked_at    TEXT,
  last_access_at TEXT,
  access_count  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_caregiver_mrn ON caregiver_links(patient_mrn);
CREATE INDEX IF NOT EXISTS idx_caregiver_status ON caregiver_links(status);
