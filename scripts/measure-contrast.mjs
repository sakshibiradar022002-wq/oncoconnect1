#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════
// WCAG contrast measurement for the UI palette
// ═══════════════════════════════════════════════════════════════════
// axe-core reports `color-contrast` as *incomplete* on this UI (it cannot
// resolve colours through CSS custom properties in jsdom), so "the palette was
// never measured" was true. This measures it directly: it reads the theme
// blocks out of public/css/index.css, resolves each custom property to a hex
// value, and computes the WCAG 2.1 contrast ratio for the pairs the UI
// actually renders (body text on each surface, accent colours used as text,
// labels on accent backgrounds).
//
//   node scripts/measure-contrast.mjs          # table, exit 1 on any failure
//   node scripts/measure-contrast.mjs --json   # machine-readable
//
// Minimums: 4.5:1 for the normal-size text here (7.5–18px in this UI), which
// is the AA threshold for body text. The check is also a test
// (tests/contrast.test.mjs), so a palette edit that dims a label fails CI
// rather than shipping.
//
// Not covered: colours written inline in page scripts (`style="color:#fff"` on
// an accent background). Those are enumerated in RISK-REGISTER S4 and are the
// reason the CSP style rewrite is tracked separately.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CSS_PATH = join(ROOT, 'VELTRUVIA Server', 'resources', 'app', 'public', 'css', 'index.css');

// ── Palette extraction ────────────────────────────────────────────
// The dark block is `:root, [data-theme="dark"] { … }`; the light block
// follows it. Only hex values are collected — rgb()/rgba()/gradients are not
// text colours and would need alpha compositing to judge.
export function themePalettes(cssText) {
  const darkStart = cssText.indexOf(':root');
  const lightStart = cssText.indexOf('[data-theme="light"]');
  const lightEnd = cssText.indexOf('[data-theme="light"] ::selection');
  if (darkStart === -1 || lightStart === -1) throw new Error('theme blocks not found in index.css');

  const read = (block) => {
    const vars = {};
    for (const m of block.matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*(?:;|})/g)) {
      vars[m[1]] = m[2];
    }
    return vars;
  };

  const dark = read(cssText.slice(darkStart, lightStart));
  const light = read(cssText.slice(lightStart, lightEnd === -1 ? undefined : lightEnd));
  // Shared, theme-independent colours the UI hard-codes.
  const shared = { '--white': '#ffffff', '--blue2-gradient': '#1d4ed8' };
  return {
    dark: { ...shared, ...dark },
    light: { ...shared, ...light },
  };
}

// ── WCAG 2.1 relative luminance / contrast ────────────────────────
export function luminance(hex) {
  let h = String(hex).trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (h.length === 8) h = h.slice(0, 6);            // drop alpha: no compositing here
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`not a hex colour: ${hex}`);
  const [r, g, b] = [0, 2, 4].map(i => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a, b) {
  const la = luminance(a), lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

// ── The pairs the UI renders ──────────────────────────────────────
// Every entry is [foreground var, background var, minimum, what it is]. A
// variable that a theme does not define is a hard error, not a skip: a missing
// token is how a label silently loses its colour.
const AA_TEXT = 4.5;
const PAIRS = [
  ['--text', '--bg', AA_TEXT, 'body text on page background'],
  ['--text', '--surface', AA_TEXT, 'body text on card'],
  ['--text', '--surface2', AA_TEXT, 'body text on raised card'],
  ['--text-muted', '--bg', AA_TEXT, 'muted label on page background'],
  ['--text-muted', '--surface', AA_TEXT, 'muted label on card'],
  ['--text-muted', '--surface2', AA_TEXT, 'muted label on raised card'],
  ['--text-dim', '--surface2', AA_TEXT, 'dim caption on raised card'],
  ['--blue', '--surface', AA_TEXT, 'accent blue as text'],
  ['--cyan', '--surface', AA_TEXT, 'accent cyan as text'],
  ['--red', '--surface', AA_TEXT, 'danger red as text'],
  ['--purple', '--surface', AA_TEXT, 'accent purple as text'],
  ['--green', '--surface', AA_TEXT, 'success green as text'],
  ['--orange', '--surface', AA_TEXT, 'warning orange as text'],
  ['--ok-text', '--surface', AA_TEXT, 'success label'],
  ['--amber-text', '--surface', AA_TEXT, 'warning label'],
  ['--on-orange', '--orange', AA_TEXT, 'nav badge label on its amber background'],
  ['--white', '--blue2', AA_TEXT, 'button label on primary blue'],
  ['--white', '--blue2-gradient', AA_TEXT, 'button label on the primary gradient stop'],
];

export function measure(cssText = readFileSync(CSS_PATH, 'utf8')) {
  const palettes = themePalettes(cssText);
  const results = [];
  for (const [theme, vars] of Object.entries(palettes)) {
    for (const [fgVar, bgVar, min, label] of PAIRS) {
      const fg = vars[fgVar], bg = vars[bgVar];
      if (!fg || !bg) throw new Error(`${theme}: ${!fg ? fgVar : bgVar} is undefined`);
      const ratio = contrastRatio(fg, bg);
      results.push({ theme, fgVar, bgVar, fg, bg, ratio, min, label, pass: ratio >= min });
    }
  }
  return { palettes, results, failures: results.filter(r => !r.pass) };
}

// ── CLI ───────────────────────────────────────────────────────────
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const json = process.argv.includes('--json');
  const { results, failures } = measure();
  if (json) {
    console.log(JSON.stringify({ checks: results.length, failures }, null, 2));
  } else {
    let theme = null;
    for (const r of results) {
      if (r.theme !== theme) {
        theme = r.theme;
        console.log(`\n${theme.toUpperCase()} THEME`);
        console.log('  ratio  min  result  pair');
      }
      const ratio = r.ratio.toFixed(2).padStart(5);
      const mark = r.pass ? '  ok  ' : ' FAIL ';
      console.log(`  ${ratio}  ${r.min.toFixed(1)}  ${mark}  ${r.label}  (${r.fgVar} on ${r.bgVar})`);
    }
    const worst = results.reduce((a, b) => (a.ratio <= b.ratio ? a : b));
    console.log(`\n${results.length} pairs measured · worst = ${worst.ratio.toFixed(2)}:1 (${worst.theme}, ${worst.label})`);
    console.log(failures.length ? `\n✖ ${failures.length} pair(s) below the AA minimum` : '\n✅ every measured pair meets WCAG AA');
  }
  process.exit(failures.length ? 1 : 0);
}
