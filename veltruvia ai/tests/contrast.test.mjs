// The axe-core pass reports `color-contrast` as incomplete because it cannot
// resolve CSS custom properties, so the palette was never actually measured.
// scripts/measure-contrast.mjs computes the ratios itself; this locks the
// result so a dimmed label fails the test run instead of shipping.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measure, contrastRatio } from '../scripts/measure-contrast.mjs';

test('the contrast math matches known WCAG values', () => {
  assert.equal(Number(contrastRatio('#000000', '#ffffff').toFixed(2)), 21);
  assert.equal(Number(contrastRatio('#ffffff', '#ffffff').toFixed(2)), 1);
  // Symmetric, and a mid-grey against white is below AA for body text.
  assert.equal(
    Number(contrastRatio('#ffffff', '#767676').toFixed(2)),
    Number(contrastRatio('#767676', '#ffffff').toFixed(2)),
  );
  assert.ok(contrastRatio('#767676', '#ffffff') >= 4.5);
  assert.ok(contrastRatio('#999999', '#ffffff') < 4.5);
});

test('every measured palette pair meets WCAG AA', () => {
  const { results, failures } = measure();
  assert.ok(results.length >= 30, `expected both themes to be measured, got ${results.length} pairs`);
  const readable = failures
    .map(f => `  ${f.theme}: ${f.label} — ${f.fgVar} on ${f.bgVar} = ${f.ratio.toFixed(2)}:1 (needs ${f.min})`)
    .join('\n');
  assert.equal(failures.length, 0, `contrast failures:\n${readable}`);
});
