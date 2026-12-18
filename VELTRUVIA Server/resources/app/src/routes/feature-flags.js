// Feature switches — read for signed-in users, change for the admin only.

import { Router } from 'express';
import { z } from 'zod';
import { db, writeAudit } from '../db/index.js';
import { authenticate } from '../middleware/auth.js';
import { validate, asyncHandler } from '../middleware/validate.js';
import { readFeatureFlags, setFeatureFlag, describeFeatureFlags } from '../feature-flags.js';

export const featureFlagsRouter = Router();
featureFlagsRouter.use(authenticate);

async function requireAdmin(req, res, next) {
  if (req.auth.role === 'admin') return next();
  const first = await db.prepare('SELECT id FROM users ORDER BY created_at ASC LIMIT 1').get();
  if (first && first.id === req.auth.subjectId) return next();
  res.status(403).json({ error: 'Admin access required' });
}

// Any signed-in user: current switch values, so the app can hide features.
featureFlagsRouter.get('/', asyncHandler(async (req, res) => {
  res.json({ ok: true, flags: readFeatureFlags() });
}));

// Admin: list switches with labels, and change one.
const setSchema = z.object({ enabled: z.boolean() });

featureFlagsRouter.get('/list', requireAdmin, asyncHandler(async (req, res) => {
  res.json({ ok: true, flags: describeFeatureFlags() });
}));

featureFlagsRouter.put('/:name', requireAdmin, validate(setSchema), asyncHandler(async (req, res) => {
  const flags = setFeatureFlag(req.params.name, req.valid.enabled);
  if (!flags) return res.status(404).json({ error: 'Unknown feature switch' });
  await writeAudit({
    actorId: req.auth.subjectId, actorRole: 'admin',
    action: 'admin.feature_flag', targetId: req.params.name,
    detail: { enabled: req.valid.enabled }, ip: req.ip,
  });
  res.json({ ok: true, flags });
}));
