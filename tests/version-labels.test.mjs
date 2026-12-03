// The two version labels must not drift again.
//
// Product version (package.json × 6, /health) and report edition
// (VELTRUVIA-Build-Report-v*.pdf) are mapped in docs/VERSIONS.md. This test is
// the guard: six manifests agreeing with each other, the newest mapping row
// carrying the current product version, and that row naming a PDF that exists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve('.');
const MANIFESTS = [
  'VELTRUVIA Server/resources/app/package.json',
  'VELTRUVIA Doctor/resources/app/package.json',
  'VELTRUVIA Patient/resources/app/package.json',
  'VELTRUVIA Lab/resources/app/package.json',
  'mobile/patient/package.json',
  'mobile/lab/package.json',
];

const versions = MANIFESTS.map(p => ({ path: p, version: JSON.parse(readFileSync(join(ROOT, p), 'utf8')).version }));

test('all six manifests carry the same product version', () => {
  const unique = [...new Set(versions.map(v => v.version))];
  assert.equal(unique.length, 1,
    `version drift: ${versions.map(v => `${v.path}=${v.version}`).join(', ')}`);
  assert.match(unique[0], /^\d+\.\d+\.\d+$/, `not a semver product version: ${unique[0]}`);
});

test('docs/VERSIONS.md maps the current product version to an existing report PDF', () => {
  const product = versions[0].version;
  const doc = readFileSync(join(ROOT, 'docs/VERSIONS.md'), 'utf8');

  const rows = doc.split('\n')
    .filter(l => /^\|\s*\d+\.\d+\.\d+\s*\|/.test(l))
    .map(l => l.split('|').map(c => c.trim()).filter(Boolean));

  assert.ok(rows.length > 0, 'docs/VERSIONS.md has no mapping rows');
  const newest = rows[0];
  assert.equal(newest[0], product,
    `docs/VERSIONS.md newest row says ${newest[0]}, manifests say ${product} — add a row for ${product}`);

  const edition = newest[1];
  assert.match(edition, /^\d+\.\d+\.\d+$/, `report edition is not a version: ${edition}`);

  const pdf = `VELTRUVIA-Build-Report-v${edition}.pdf`;
  assert.ok(existsSync(join(ROOT, pdf)), `mapping names ${pdf}, which does not exist`);

  // The mapped PDF must be the newest report on disk, otherwise the table is stale.
  const newestOnDisk = readdirSync(ROOT)
    .filter(f => /^VELTRUVIA-Build-Report-v[\d.]+\.pdf$/.test(f))
    .map(f => ({ f, m: statSync(join(ROOT, f)).mtimeMs }))
    .sort((a, b) => b.m - a.m)[0];
  assert.equal(newestOnDisk.f, pdf,
    `newest report PDF is ${newestOnDisk.f} but docs/VERSIONS.md maps ${pdf}`);
});
