// Locks the breach register UI wiring so the gap cannot reopen silently.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const APP = resolve('VELTRUVIA Server/resources/app');
const admin = readFileSync(join(APP, 'public', 'admin.html'), 'utf8');
const app2 = readFileSync(join(APP, 'public', 'js', 'page', 'admin-2-app.js'), 'utf8');

test('breach register section exists in admin.html', () => {
  assert.match(admin, /breach/i, 'breach section present');
});

test('loadBreaches and reportBreach functions exist', () => {
  assert.match(app2, /function loadBreaches/, 'loadBreaches defined');
  assert.match(app2, /function reportBreach/, 'reportBreach defined');
});

test('breach register calls the API endpoints', () => {
  assert.match(app2, /\/breach\/incidents/, 'incidents endpoint referenced');
  assert.match(app2, /\/breach\/incident-types/, 'incident-types endpoint referenced');
});