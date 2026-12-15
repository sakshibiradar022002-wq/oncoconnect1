# ADR-001: Tenancy model

**Status:** Accepted
**Date:** 2026-12-01
**Deciders:** Engineering

## Context

The server has no `clinic_id` or `tenant_id` column anywhere in its schema.
Every table (patients, appointments, prescriptions, billing, imaging, audit
log, sessions, users) is global. There is no middleware scoping queries by
tenant. The application is single-tenant by construction.

The rebuild plan (Phase 3) asks us to decide now, before any multi-tenant
code is written, whether VELTRUVIA should support multiple clinics on one
instance or remain single-tenant per install.

## Decision

**One clinic, one install.** VELTRUVIA remains single-tenant by construction.

Each clinic (or hospital department) runs its own VELTRUVIA instance with
its own database, its own encryption keys, its own backups, and its own
deployment. There is no shared multi-tenant host.

## Consequences

### Positive

- No `clinic_id`/`tenant_id` on any table. Every query stays simple and
  auditable.
- No tenant-scoping middleware to forget. The 24 route files already check
  `req.auth.subjectId` and `req.auth.role` — adding a tenant dimension would
  multiply that to 24 × N chances to leak data across tenants.
- Database backups, encryption keys, and restore drills are per-clinic and
  trivially scoped. No need to filter a shared database by tenant during
  restore.
- Compliance (HIPAA, GDPR) is simpler: one data controller per instance, one
  BAA per instance, one breach notification scope.
- SQLite remains viable. No need to move to Postgres for row-level security.

### Negative

- A clinic that wants high availability must run its own replica/standby
  (see STANDBY-RUNBOOK.md). There is no shared hosted service.
- Selling to a clinic that demands "your data lives on our servers, not ours"
  requires a managed hosting offering, not a code change. That is a business
  decision, not an engineering one.
- If the product later needs multi-tenancy, retrofitting `clinic_id` into a
  live EMR with patient data is a multi-month project. This ADR documents
  that cost so the decision is revisited deliberately, not by accident.

### Guardrails

1. **No `clinic_id` or `tenant_id` column may be added** to any table without
   a new ADR superseding this one.
2. **No query may be written that assumes multiple tenants** on one database.
   If a feature needs cross-clinic data (e.g., a national registry), it must
   be a separate service with its own database and API, not a column on an
   existing table.
3. Code review must reject PRs that introduce tenant-scoping logic without
   an accompanying ADR update.
4. The `docs/ADR-001-tenancy.md` file is the single source of truth. If the
   decision changes, supersede this ADR with `ADR-NNN` rather than editing
   this file.

## Alternatives considered

### Multi-tenant single database (rejected)

Add `clinic_id` to every table, scope every query through a middleware helper,
move to Postgres for row-level security.

- **Cost:** ~2 weeks of engineering + ongoing complexity in every query.
- **Risk:** one missed `WHERE clinic_id = ?` leaks PHI across clinics. The
  cost of a single mistake exceeds the benefit.
- **Benefit:** single deployment, shared infrastructure, lower per-clinic cost.
- **Verdict:** rejected. The risk is unacceptable for a healthcare EMR. If
  shared hosting is needed, it can be built as a separate orchestration layer
  (one instance per clinic, managed) without changing the application code.

### Multi-tenant with database-per-tenant (rejected)

Shared application server, separate database per clinic.

- **Cost:** moderate — connection pooling, tenant routing, migration
  orchestration.
- **Risk:** lower than single-DB, but still requires tenant-aware routing
  middleware and per-tenant key management.
- **Benefit:** shared infrastructure cost.
- **Verdict:** rejected. The application already runs fine as a standalone
  process per clinic. Adding tenant routing adds complexity with no benefit
  at current scale.

## References

- Rebuild plan §Phase 3
- `STANDBY-RUNBOOK.md` — per-clinic backup/restore
- `DATA-GOVERNANCE.md` — data ownership
