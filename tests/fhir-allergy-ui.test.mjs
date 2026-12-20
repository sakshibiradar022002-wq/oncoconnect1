// Locks the FHIR allergy import UI wiring so the gap cannot reopen silently.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const APP = resolve('VELTRUVIA Server/resources/app');
const record = readFileSync(join(APP, 'public', 'js', 'page', 'index-2-record.js'), 'utf8');

test('FHIR allergy import function exists', () => {
  assert.match(record, /function rImportFhirAllergies/, 'import function defined');
});

test('FHIR allergy import calls the API endpoint', () => {
  assert.match(record, /\/fhir\/AllergyIntolerance/, 'endpoint referenced');
});