-- ═══════════════════════════════════════════════════════════════════════
-- 002 — Clinical decision support: co-signatures and alert rules
-- ═══════════════════════════════════════════════════════════════════════

-- ── Co-signatures ──────────────────────────────────────────────────
-- A second clinician must attest before a high-risk plan is acted on.
-- The request row is the queue entry; signing it is what unlocks the
-- "co-signed" badge in the record. Nothing is deleted — a declined or
-- cancelled request stays as evidence.
CREATE TABLE IF NOT EXISTS co_signatures (
  id                TEXT PRIMARY KEY,
  kind              TEXT NOT NULL CHECK (kind IN (
                      'chemo_protocol', 'chemo_cycle', 'controlled_rx', 'clinical_note'
                    )),
  ref_id            TEXT NOT NULL,            -- id of the protocol / cycle / prescription / note
  patient_mrn       TEXT NOT NULL,
  requested_by      TEXT NOT NULL,            -- users.id
  requested_at      TEXT NOT NULL,
  summary_enc       TEXT,                     -- encrypted human-readable summary of what is being signed
  status            TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
                      'pending', 'signed', 'declined', 'cancelled'
                    )),
  signed_by         TEXT,                     -- users.id, must differ from requested_by
  signed_at         TEXT,
  note_enc          TEXT,                     -- encrypted signature note
  declined_reason_enc TEXT,                   -- encrypted reason when status='declined'
  updated_at        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cosign_mrn ON co_signatures(patient_mrn);
CREATE INDEX IF NOT EXISTS idx_cosign_status ON co_signatures(status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_cosign_ref ON co_signatures(kind, ref_id);
-- One open request per target: re-requesting updates rather than duplicating.
CREATE UNIQUE INDEX IF NOT EXISTS idx_cosign_one_pending
  ON co_signatures(kind, ref_id) WHERE status = 'pending';

-- ── Alert rules ────────────────────────────────────────────────────
-- Thresholds are data, not code, so a clinic can tune them without a
-- release. `operator` covers absolute thresholds and trend thresholds.
CREATE TABLE IF NOT EXISTS alert_rules (
  key           TEXT PRIMARY KEY,
  label         TEXT NOT NULL,
  metric        TEXT NOT NULL,                -- anc, platelets, mmse, temperature, ...
  operator      TEXT NOT NULL CHECK (operator IN (
                  'lt', 'lte', 'gt', 'gte', 'decline', 'decline_pct'
                )),
  threshold     REAL NOT NULL,
  window_days   INTEGER NOT NULL DEFAULT 7,
  severity      TEXT NOT NULL DEFAULT 'warning' CHECK (severity IN ('critical', 'warning', 'info')),
  active        INTEGER NOT NULL DEFAULT 1,
  updated_at    TEXT NOT NULL
);

INSERT OR IGNORE INTO alert_rules (key, label, metric, operator, threshold, window_days, severity, active, updated_at) VALUES
  ('anc_critical',      'Neutropenia (ANC < 1.0)',            'anc',         'lt',          1.0,  7,   'critical', 1, '2026-12-02T00:00:00.000Z'),
  ('platelets_critical','Thrombocytopenia (platelets < 50)',  'platelets',   'lt',          50,   7,   'critical', 1, '2026-12-02T00:00:00.000Z'),
  ('hemoglobin_low',    'Anaemia (haemoglobin < 8.0)',        'hemoglobin',  'lt',          8.0,  14,  'warning',  1, '2026-12-02T00:00:00.000Z'),
  ('fever',             'Fever (>= 38.3 C)',                  'temperature', 'gte',         38.3, 3,   'warning',  1, '2026-12-02T00:00:00.000Z'),
  ('hypoxemia',         'Hypoxaemia (SpO2 < 92%)',            'spo2',        'lt',          92,   3,   'critical', 1, '2026-12-02T00:00:00.000Z'),
  ('seizure_new',       'New seizure recorded',               'seizures',    'gte',         1,    7,   'critical', 1, '2026-12-02T00:00:00.000Z'),
  ('mmse_decline',      'MMSE decline >= 3 points',           'mmse',        'decline',     3,    180, 'warning',  1, '2026-12-02T00:00:00.000Z'),
  ('weight_loss',       'Weight loss >= 10%',                 'weight',      'decline_pct', 10,   90,  'warning',  1, '2026-12-02T00:00:00.000Z');

-- ── Alerts ─────────────────────────────────────────────────────────
-- One row per rule per patient per day (dedupe_key) so re-saving a
-- record does not page the doctor eight times for one low ANC.
CREATE TABLE IF NOT EXISTS alerts (
  id            TEXT PRIMARY KEY,
  rule_key      TEXT NOT NULL,
  patient_mrn   TEXT NOT NULL,
  severity      TEXT NOT NULL CHECK (severity IN ('critical', 'warning', 'info')),
  metric        TEXT NOT NULL,
  value         REAL,
  message       TEXT NOT NULL,
  observed_at   TEXT,
  status        TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'dismissed')),
  dedupe_key    TEXT NOT NULL UNIQUE,
  created_at    TEXT NOT NULL,
  acked_by      TEXT,
  acked_at      TEXT,
  ack_note_enc  TEXT
);
CREATE INDEX IF NOT EXISTS idx_alerts_mrn ON alerts(patient_mrn, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status, severity);
