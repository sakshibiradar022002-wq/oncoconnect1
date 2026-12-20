// ═══════════════════════════════════════════════════════════════════════
// APPOINTMENTS / SELF-SCHEDULING API
// ═══════════════════════════════════════════════════════════════════════
// Doctors configure recurring availability. Patients see open slots and
// book directly. Server-side slot management prevents double-booking.

import { Router } from 'express';
import { z } from 'zod';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { db, writeAudit } from '../db/index.js';
import { encryptPHI, decryptPHI, randomToken } from '../crypto.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, asyncHandler } from '../middleware/validate.js';
import { notifySubject } from '../push.js';
import { effectiveAvailabilityRows, localDateStr, writeAvailStoreForDoctor } from '../lib/availability.js';

export const scheduleRouter = Router();

// ── Shared appointment store (ENCRYPTED — v2.5) ─────────────────────
// The patient slot picker reads /api/sync/get-slots*, which resolves
// availability through src/lib/availability.js — the SAME chain used here.
// (/schedule/book used to validate only against the doctor_availability DB
// table, so store-seeded patients got 400s the picker never warned about.)
// appointments-store.json previously held PHI in plaintext; the encrypted
// store migrates the legacy file transparently on first read.
import { createEncryptedStore } from '../lib/json-stores.js';
const apptStoreEnc = createEncryptedStore('appointments-store.json', { label: 'appt-store' });

function readJsonStore(path) {
  // Legacy path kept for compatibility; the canonical store is encrypted.
  try { if (existsSync(path)) return JSON.parse(readFileSync(path, 'utf-8')); } catch {}
  return {};
}

function readApptStoreShared() {
  return apptStoreEnc.read();
}

// Bookings land in BOTH stores (patient app saves to the shared store, doctor
// calendar uses the DB) — a slot taken in either must not be bookable again.
// Compares time ranges: a 09:00–09:30 booking also blocks 09:15–09:45.
function sharedStoreSlotTaken(dateStr, startTime, endTime) {
  const store = readApptStoreShared();
  const s = startTime || '00:00';
  const e = endTime || addMinutes(startTime, 30);
  for (const appts of Object.values(store)) {
    if (!Array.isArray(appts)) continue;
    for (const a of appts) {
      if (!a || a.date !== dateStr) continue;
      if (/declined|cancel/i.test(String(a.status || ''))) continue;
      const aStart = a.time || a.startTime || '00:00';
      const aEnd = a.endTime || addMinutes(aStart, 30);
      if (!(aEnd <= s || aStart >= e)) return true;
    }
  }
  return false;
}

function addMinutes(hhmm, mins) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  const total = h * 60 + m + mins;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

// ── Helpers ────────────────────────────────────────────────────────
function dateRange(days = 30) {
  const start = new Date();
  const end = new Date();
  end.setDate(start.getDate() + days);
  return {
    start: localDateStr(start),
    end: localDateStr(end),
  };
}

function generateSlotsForDate(availRow, dateStr) {
  // expand a single availability row into concrete time slots for a given date
  const d = new Date(dateStr + 'T00:00:00');
  if (d.getDay() !== availRow.day_of_week) return [];

  const [sh, sm] = availRow.start_time.split(':').map(Number);
  const [eh, em] = availRow.end_time.split(':').map(Number);
  const dur = availRow.slot_duration || 30;
  const types = availRow.appointment_types
    ? JSON.parse(availRow.appointment_types)
    : ['Follow-up', 'MRI Review', 'Lab Review', 'Treatment Planning', 'Teleconsult'];

  const slots = [];
  let mins = sh * 60 + sm;
  const endMins = eh * 60 + em;

  while (mins + dur <= endMins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    slots.push({
      time: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
      endTime: `${String(Math.floor((mins + dur) / 60)).padStart(2, '0')}:${String((mins + dur) % 60).padStart(2, '0')}`,
      duration: dur,
      types,
    });
    mins += dur;
  }
  return slots;
}

// ═══════════════════════════════════════════════════════════════════
// DOCTOR ROUTES
// ═══════════════════════════════════════════════════════════════════

// ── Get my availability schedule ──────────────────────────────────
scheduleRouter.get('/availability', authenticate, requireRole('doctor', 'admin'),
  asyncHandler(async (req, res) => {
    const rows = await db.prepare(
      'SELECT * FROM doctor_availability WHERE doctor_id = ? AND active = 1 ORDER BY day_of_week, start_time'
    ).all(req.auth.subjectId);
    res.json({ ok: true, availability: rows });
  })
);

// ── Set/replace my availability schedule ───────────────────────────
const availSchema = z.object({
  slots: z.array(z.object({
    // Weekly recurring rows carry dayOfWeek; one-off rows carry a date
    // (e.g. an extra clinic on a Sunday). Exactly one of the two.
    dayOfWeek: z.number().min(0).max(6).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
    slotDuration: z.number().min(10).max(120).optional().default(30),
    appointmentTypes: z.array(z.string()).optional(),
    blocked: z.boolean().optional(),
  })).refine(
    slots => slots.every(s => s.date || Number.isInteger(s.dayOfWeek)),
    { message: 'Each slot needs either a dayOfWeek (weekly) or a date (one-off)' }
  ),
});

scheduleRouter.put('/availability', authenticate, requireRole('doctor', 'admin'),
  validate(availSchema),
  asyncHandler(async (req, res) => {
    const { slots } = req.valid;
    const now = new Date().toISOString();

    // Deactivate old ones
    await db.prepare('UPDATE doctor_availability SET active = 0 WHERE doctor_id = ?')
      .run(req.auth.subjectId);

    // Insert new
    const ins = await db.prepare(`
      INSERT INTO doctor_availability (id, doctor_id, day_of_week, start_time, end_time,
        slot_duration, appointment_types, active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);

    for (const s of slots) {
      if (!s.date) {
        await ins.run(
          randomToken(16), req.auth.subjectId,
          s.dayOfWeek, s.startTime, s.endTime,
          s.slotDuration || 30,
          s.appointmentTypes ? JSON.stringify(s.appointmentTypes) : null,
          now
        );
      }
    }

    // The DB table holds weekly rows only. One-off date rows (and blocked
    // dates) live in the shared availability store, so the same request must
    // write the full set there too — otherwise date rows were silently lost
    // and old store rows kept offering slots the doctor just removed.
    writeAvailStoreForDoctor(req.auth.subjectId, slots);

    await writeAudit({
      actorId: req.auth.subjectId, actorRole: 'doctor',
      action: 'schedule.availability_update',
      detail: { count: slots.length }, ip: req.ip,
    });

    res.json({ ok: true, message: `Set ${slots.length} availability blocks` });
  })
);

// ── Get all my appointments (doctor view) ──────────────────────────
scheduleRouter.get('/appointments', authenticate, requireRole('doctor', 'admin'),
  asyncHandler(async (req, res) => {
    const { start, end } = dateRange(90);
    const dateFrom = req.query.from || start;
    const dateTo = req.query.to || end;

    const rows = await db.prepare(`
      SELECT * FROM appointments
      WHERE doctor_id = ? AND date >= ? AND date <= ?
      ORDER BY date, start_time
    `).all(req.auth.subjectId, dateFrom, dateTo);

    res.json({ ok: true, appointments: rows });
  })
);

// ── Doctor: create an appointment directly ─────────────────────────
const createApptSchema = z.object({
  patientMrn: z.string().min(1).max(40).transform(s => s.trim().toUpperCase()),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  type: z.string().max(60).optional().default('Follow-up'),
  notes: z.string().max(2000).optional(),
});

scheduleRouter.post('/appointments', authenticate, requireRole('doctor', 'admin'),
  validate(createApptSchema),
  asyncHandler(async (req, res) => {
    const { patientMrn, date, startTime, endTime, type, notes } = req.valid;
    const now = new Date().toISOString();

    // Check for conflicts
    const conflict = await db.prepare(`
      SELECT id FROM appointments
      WHERE doctor_id = ? AND date = ? AND status NOT IN ('cancelled')
        AND NOT (end_time <= ? OR start_time >= ?)
    `).get(req.auth.subjectId, date, startTime, endTime);

    if (conflict) {
      return res.status(409).json({ error: 'Time slot conflicts with an existing appointment' });
    }
    if (sharedStoreSlotTaken(date, startTime, endTime)) {
      return res.status(409).json({ error: 'Time slot conflicts with an existing appointment in the shared calendar' });
    }

    const id = randomToken(16);
    await db.prepare(`
      INSERT INTO appointments (id, doctor_id, patient_mrn, date, start_time, end_time,
        type, status, notes, booked_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, 'doctor', ?, ?)
    `).run(id, req.auth.subjectId, patientMrn, date, startTime, endTime, type,
      notes || null, now, now);

    // Sync to doctor's kv_store for backward compat
    const apptKey = `appts_${patientMrn}`;
    const existing = await db.prepare('SELECT v_enc FROM kv_store WHERE owner_id = ? AND k = ?')
      .get(req.auth.subjectId, apptKey);
    const appts = existing ? (decryptPHI(existing.v_enc) || []) : [];
    appts.push({ id, date, time: startTime, endTime, type, notes, status: 'confirmed', bookedBy: 'doctor' });
    // Write back encrypted
    const { encryptPHI: enc } = await import('../crypto.js');
    await db.prepare(`
      INSERT INTO kv_store (owner_id, k, v_enc, updated_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(owner_id, k) DO UPDATE SET v_enc = excluded.v_enc, updated_at = excluded.updated_at
    `).run(req.auth.subjectId, apptKey, enc(appts), now);

    // Notify patient
    notifySubject(`${req.auth.subjectId}::${patientMrn}`, {
      title: '📅 Appointment Scheduled',
      body: `You have a ${type} on ${date} at ${startTime}.`,
      url: '/patient.html',
    }).catch(() => {});

    await writeAudit({
      actorId: req.auth.subjectId, actorRole: 'doctor',
      action: 'schedule.appointment_create', targetId: id,
      detail: { mrn: patientMrn, date, time: startTime }, ip: req.ip,
    });

    res.status(201).json({ ok: true, appointment: { id, date, startTime, endTime, type, status: 'confirmed' } });
  })
);

// ── Doctor: calendar (.ics) export of upcoming appointments ────────
scheduleRouter.get('/appointments.ics', authenticate, requireRole('doctor', 'admin'),
  asyncHandler(async (req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const rows = await db.prepare(`
      SELECT id, date, start_time, end_time, type, status, notes, patient_mrn
      FROM appointments WHERE doctor_id = ? AND date >= ? AND status != 'cancelled'
      ORDER BY date, start_time
    `).all(req.auth.subjectId, today);

    // RFC 5545 requires CRLF line endings and escaped commas/semicolons.
    const esc = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const dt = (d, t) => d.replace(/-/g, '') + 'T' + (t || '09:00').replace(':', '') + '00';
    let ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VELTRUVIA//Appointments//EN', 'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH', 'X-WR-CALNAME:VELTRUVIA Clinic',
    ];
    for (const a of rows) {
      ics.push(
        'BEGIN:VEVENT',
        `UID:${a.id}@veltruvia`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
        `DTSTART:${dt(a.date, a.start_time)}`, `DTEND:${dt(a.date, a.end_time || a.start_time)}`,
        `SUMMARY:${esc(a.type || 'Appointment')} — MRN ${esc(a.patient_mrn)}`,
        `DESCRIPTION:VELTRUVIA ${esc(a.type || '')} appointment (status: ${esc(a.status)})${a.notes ? '\\n' + esc(a.notes) : ''}`,
        'END:VEVENT',
      );
    }
    ics.push('END:VCALENDAR');
    res.set('Content-Type', 'text/calendar; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="VELTRUVIA-Appointments.ics"');
    res.send(ics.join('\r\n') + '\r\n');
  })
);

// ── Doctor: update appointment status ──────────────────────────────
const updateApptSchema = z.object({
  appointmentId: z.string().min(1),
  status: z.enum(['confirmed', 'cancelled', 'completed', 'no-show']).optional(),
  notes: z.string().max(2000).optional(),
});

scheduleRouter.patch('/appointments', authenticate, requireRole('doctor', 'admin'),
  validate(updateApptSchema),
  asyncHandler(async (req, res) => {
    const { appointmentId, status, notes } = req.valid;
    const now = new Date().toISOString();

    const appt = await db.prepare(
      'SELECT * FROM appointments WHERE id = ? AND doctor_id = ?'
    ).get(appointmentId, req.auth.subjectId);

    if (!appt) return res.status(404).json({ error: 'Appointment not found' });

    const updates = [];
    const params = [];
    if (status) { updates.push('status = ?'); params.push(status); }
    if (notes !== undefined) { updates.push('notes = ?'); params.push(notes); }
    updates.push('updated_at = ?'); params.push(now);
    params.push(appointmentId);

    await db.prepare(`UPDATE appointments SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    // Notify patient of status change
    if (status) {
      notifySubject(`${req.auth.subjectId}::${appt.patient_mrn}`, {
        title: `📅 Appointment ${status.charAt(0).toUpperCase() + status.slice(1)}`,
        body: `Your ${appt.type} on ${appt.date} has been ${status}.`,
        url: '/patient.html',
      }).catch(() => {});
    }

    await writeAudit({
      actorId: req.auth.subjectId, actorRole: 'doctor',
      action: 'schedule.appointment_update', targetId: appointmentId,
      detail: { status, notes }, ip: req.ip,
    });

    res.json({ ok: true, message: 'Appointment updated' });
  })
);

// ═══════════════════════════════════════════════════════════════════
// PATIENT ROUTES
// ═══════════════════════════════════════════════════════════════════

function patientScope(req, res, next) {
  const [ownerId, mrn] = String(req.auth.subjectId).split('::');
  if (!ownerId || !mrn) return res.status(401).json({ error: 'Invalid session' });
  req.patientScope = { ownerId, mrn };
  next();
}

// ── Get available slots for booking ────────────────────────────────
scheduleRouter.get('/slots', authenticate, requireRole('kv-patient'), patientScope,
  asyncHandler(async (req, res) => {
    const { ownerId } = req.patientScope;
    const days = parseInt(req.query.days || '30', 10);
    const { start, end } = dateRange(days);

    // Get existing appointments
    const existingAppts = await db.prepare(`
      SELECT date, start_time, end_time FROM appointments
      WHERE doctor_id = ? AND date >= ? AND date <= ? AND status NOT IN ('cancelled')
    `).all(ownerId, start, end);

    // Generate available slots for each day
    const slotsByDate = {};
    const current = new Date(start + 'T00:00:00');
    const endDate = new Date(end + 'T23:59:59');
    const todayStr = localDateStr();

    while (current <= endDate) {
      const dateStr = localDateStr(current);
      const daySlots = [];
      // v2.6.1: don't offer slots already in the past today — same rule the
      // shared /api/sync/get-slots* generator follows.
      const isToday = dateStr === todayStr;
      const nowMins = isToday ? (new Date().getHours() * 60 + new Date().getMinutes()) : -1;

      // Same resolver as /api/sync/get-slots* and /api/schedule/book: DB
      // calendar, then shared store (weekly + one-off dates + blocked days),
      // then seeded defaults. The picker can never disagree with the booker.
      const avail = await effectiveAvailabilityRows(ownerId, dateStr);
      for (const a of avail) {
        const rawSlots = generateSlotsForDate(a, dateStr);
        for (const slot of rawSlots) {
          const startMins = parseInt(slot.time.slice(0, 2), 10) * 60 + parseInt(slot.time.slice(3), 10);
          if (startMins < nowMins) continue;
          // Check if slot conflicts with existing appointment
          const taken = existingAppts.some(
            e => e.date === dateStr &&
              !(e.end_time <= slot.time || e.start_time >= slot.endTime)
          );
          if (!taken) {
            daySlots.push(slot);
          }
        }
      }

      if (daySlots.length > 0) {
        slotsByDate[dateStr] = daySlots;
      }
      current.setDate(current.getDate() + 1);
    }

    res.json({ ok: true, slots: slotsByDate });
  })
);

// ── Patient: book an appointment ───────────────────────────────────
const bookApptSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  type: z.string().max(60).optional().default('Follow-up'),
  notes: z.string().max(2000).optional(),
});

scheduleRouter.post('/book', authenticate, requireRole('kv-patient'), patientScope,
  validate(bookApptSchema),
  asyncHandler(async (req, res) => {
    const { ownerId, mrn } = req.patientScope;
    const { date, startTime, type, notes } = req.valid;
    const now = new Date().toISOString();

    // A slot in the past can never be booked.
    const todayStr = localDateStr();
    if (date < todayStr) {
      return res.status(400).json({ error: 'This date is in the past' });
    }
    if (date === todayStr) {
      const nowMins = new Date().getHours() * 60 + new Date().getMinutes();
      const startMins = parseInt(startTime.slice(0, 2), 10) * 60 + parseInt(startTime.slice(3), 10);
      if (startMins < nowMins) {
        return res.status(400).json({ error: 'This time slot has already passed' });
      }
    }

    // Find the matching availability to compute end_time. Resolves through
    // the same chain the patient slot picker uses (DB → shared store →
    // defaults, weekly + date-specific), so any slot the picker offered can
    // actually be booked.
    const avail = await effectiveAvailabilityRows(ownerId, date);

    let matched = null;
    for (const a of avail) {
      const slots = generateSlotsForDate(a, date);
      matched = slots.find(s => s.time === startTime);
      if (matched) break;
    }

    if (!matched) {
      return res.status(400).json({ error: 'This time slot is not available' });
    }

    // Check for conflicts in the DB calendar…
    const conflict = await db.prepare(`
      SELECT id FROM appointments
      WHERE doctor_id = ? AND date = ? AND status NOT IN ('cancelled')
        AND NOT (end_time <= ? OR start_time >= ?)
    `).get(ownerId, date, startTime, matched.endTime);

    if (conflict) {
      return res.status(409).json({ error: 'This slot was just taken. Please choose another.' });
    }
    // …and in the shared appointment store the patient app writes to.
    if (sharedStoreSlotTaken(date, startTime, matched.endTime)) {
      return res.status(409).json({ error: 'This slot was just taken. Please choose another.' });
    }

    const id = randomToken(16);
    await db.prepare(`
      INSERT INTO appointments (id, doctor_id, patient_mrn, date, start_time, end_time,
        type, status, notes, booked_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, 'patient', ?, ?)
    `).run(id, ownerId, mrn, date, startTime, matched.endTime, type, notes || null, now, now);

    // Notify doctor
    notifySubject(ownerId, {
      title: '📅 New Appointment Request',
      body: `Patient ${mrn} requested a ${type} on ${date} at ${startTime}.`,
      url: '/',
    }).catch(() => {});

    await writeAudit({
      actorId: mrn, actorRole: 'kv-patient',
      action: 'schedule.appointment_request', targetId: id,
      detail: { date, time: startTime, type }, ip: req.ip,
    });

    res.status(201).json({
      ok: true,
      message: 'Appointment request submitted. Your doctor will confirm shortly.',
      appointment: { id, date, startTime, endTime: matched.endTime, type, status: 'pending' },
    });
  })
);

// ── Patient: view their appointments ───────────────────────────────
scheduleRouter.get('/my-appointments', authenticate, requireRole('kv-patient'), patientScope,
  asyncHandler(async (req, res) => {
    const { ownerId, mrn } = req.patientScope;
    const rows = await db.prepare(`
      SELECT * FROM appointments
      WHERE doctor_id = ? AND patient_mrn = ? AND date >= ?
      ORDER BY date, start_time
    `).all(ownerId, mrn, new Date().toISOString().slice(0, 10));

    res.json({ ok: true, appointments: rows });
  })
);

// ── Patient: cancel an appointment ─────────────────────────────────
scheduleRouter.post('/cancel', authenticate, requireRole('kv-patient'), patientScope,
  validate(z.object({ appointmentId: z.string().min(1) })),
  asyncHandler(async (req, res) => {
    const { ownerId, mrn } = req.patientScope;
    const { appointmentId } = req.valid;
    const now = new Date().toISOString();

    const appt = await db.prepare(
      "SELECT * FROM appointments WHERE id = ? AND doctor_id = ? AND patient_mrn = ? AND status NOT IN ('cancelled','completed')"
    ).get(appointmentId, ownerId, mrn);

    if (!appt) return res.status(404).json({ error: 'Appointment not found' });

    await db.prepare("UPDATE appointments SET status = 'cancelled', updated_at = ? WHERE id = ?")
      .run(now, appointmentId);

    // Notify doctor
    notifySubject(ownerId, {
      title: '📅 Appointment Cancelled',
      body: `Patient ${mrn} cancelled their ${appt.type} on ${appt.date}.`,
      url: '/',
    }).catch(() => {});

    await writeAudit({
      actorId: mrn, actorRole: 'kv-patient',
      action: 'schedule.appointment_cancel', targetId: appointmentId, ip: req.ip,
    });

    res.json({ ok: true, message: 'Appointment cancelled' });
  })
);
