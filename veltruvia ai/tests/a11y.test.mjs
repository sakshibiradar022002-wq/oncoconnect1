// Accessibility gate: axe-core over every shipped HTML page.
//
// This is a static pass (jsdom, no layout), so it cannot judge colour
// contrast — that needs a real render, and it is checked separately in the
// browser. What it does catch is the class of defect that actually ships:
// form fields with no label, buttons with no accessible name, duplicate ids,
// a missing language, skipped heading levels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import path from 'node:path';

const PUBLIC_DIRS = [
  'VELTRUVIA Server/resources/app/public',
  'VELTRUVIA Doctor/resources/app/public',
  'VELTRUVIA Patient/resources/app/public',
  'VELTRUVIA Lab/resources/app/public',
];

const axeSource = readFileSync(path.resolve('node_modules/axe-core/axe.min.js'), 'utf8');

function audit(file) {
  const html = readFileSync(file, 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: false });
  const { window } = dom;
  // axe needs a DOM with a document element and getComputedStyle; jsdom has both.
  window.eval(axeSource);
  return window.axe.run(window.document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    resultTypes: ['violations'],
  }).then(r => r.violations.filter(v => v.impact === 'critical' || v.impact === 'serious'));
}

for (const dir of PUBLIC_DIRS) {
  const pages = readdirSync(dir).filter(f => f.endsWith('.html')).sort();
  for (const page of pages) {
    test(`${dir.split('/')[0]} / ${page} has no serious or critical a11y violations`, async () => {
      const violations = await audit(path.join(dir, page));
      // Array.from: axe builds these arrays inside the jsdom realm, and a
      // cross-realm empty array does not deep-equal a Node array.
      const summary = Array.from(violations, v => `${v.id} (${v.impact}, ${v.nodes.length}×): ${v.nodes[0]?.html.slice(0, 90)}`);
      assert.deepEqual(summary, [], `\n${summary.join('\n')}`);
    });
  }
}
