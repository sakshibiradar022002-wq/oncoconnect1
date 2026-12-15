#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════
// CSP style-src audit — inventory of inline styles blocking removal of
// 'unsafe-inline' from style-src (RISK-REGISTER S4).
//
// Counts three separate things, because CSP treats them differently:
//   1. Inline `style="…"` attributes in served markup/template strings
//      (these ARE blocked by a strict style-src — must be converted).
//   2. `<style>…</style>` blocks (also blocked — must become external CSS).
//   3. `el.style.x = …` runtime assignments (NOT blocked by CSP; listed
//      for completeness so the migration can fold them into classes).
//
// Usage:
//   node scripts/audit-inline-styles.mjs            # human table, exit 0
//   node scripts/audit-inline-styles.mjs --json     # machine-readable
//   node scripts/audit-inline-styles.mjs --top 20   # top-N patterns
//   node scripts/audit-inline-styles.mjs --dir <path>  # override scan root
//
// Scans the canonical Server bundle by default (the source of truth; the
// Doctor/Patient/Lab bundles are byte-identical mirrors per guard-canonical).

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const DEFAULT_DIR = join(ROOT, 'VELTRUVIA Server', 'resources', 'app', 'public');
const TEXT_EXTS = new Set(['.js', '.html', '.css', '.htm']);

const args = process.argv.slice(2);
const jsonMode = args.includes('--json');
const topIdx = args.indexOf('--top');
const topN = topIdx !== -1 ? Number(args[topIdx + 1]) || 15 : 15;
const dirIdx = args.indexOf('--dir');
const scanDir = dirIdx !== -1 ? args[dirIdx + 1] : DEFAULT_DIR;

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (TEXT_EXTS.has(extname(e.name).toLowerCase())) out.push(p);
  }
  return out;
}

function isDynamicExpr(expr) {
  // An expression counts as "dynamic" if it cannot be replaced by a single
  // static class — i.e. it interpolates a value or references a variable.
  if (expr.includes('${')) return true;
  // remove quoted string literals, then look for concatenation / identifiers
  const stripped = expr
    .replace(/'(?:\\.|[^'])*'/g, "''")
    .replace(/"(?:\\.|[^"])*"/g, '""')
    .replace(/`(?:\\.|[^`])*`/g, '``');
  if (/\+/.test(stripped)) return true;
  const t = stripped.trim();
  if (t === '' || /^''$|^""$|^``$/.test(t)) return false;
  if (/^-?\d+(\.\d+)?$/.test(t)) return false;
  // anything else (identifier, member access, call) is dynamic
  return true;
}

const files = walk(scanDir);

const perFile = [];
const inlinePatterns = new Map();
const inlineProps = new Map();
const assignProps = new Map();

let attrsTotal = 0, attrsStatic = 0, attrsDynamic = 0;
let blocksTotal = 0;
let assignTotal = 0, assignStatic = 0, assignDynamic = 0;
let setAttrStyle = 0, setProperty = 0;

for (const f of files) {
  const src = readFileSync(f, 'utf8');
  const rel = relative(scanDir, f);

  let fileAttrs = 0, fileBlocks = 0, fileAssigns = 0;

  // 1. Inline style attributes: style="..." and style=`...`
  for (const m of src.matchAll(/style\s*=\s*"([^"]*)"/g)) {
    attrsTotal++; fileAttrs++;
    const val = m[1];
    inlinePatterns.set(val, (inlinePatterns.get(val) || 0) + 1);
    for (const prop of val.split(';')) {
      const name = prop.split(':')[0].trim();
      if (name) inlineProps.set(name, (inlineProps.get(name) || 0) + 1);
    }
    if (val.includes('${')) attrsDynamic++; else attrsStatic++;
  }
  for (const m of src.matchAll(/style\s*=\s*`([^`]*)`/g)) {
    attrsTotal++; fileAttrs++;
    const val = m[1];
    if (val.includes('${')) {
      attrsDynamic++;
    } else {
      attrsStatic++;
      inlinePatterns.set(val, (inlinePatterns.get(val) || 0) + 1);
      for (const prop of val.split(';')) {
        const name = prop.split(':')[0].trim();
        if (name) inlineProps.set(name, (inlineProps.get(name) || 0) + 1);
      }
    }
  }

  // 2. <style> blocks
  const blockMatches = src.match(/<style\b/g);
  fileBlocks = blockMatches ? blockMatches.length : 0;
  blocksTotal += fileBlocks;

  // 3. Runtime assignments: .style.<prop> = expr
  for (const m of src.matchAll(/\.style\.([A-Za-z]+)\s*=\s*([^\n;]+)/g)) {
    assignTotal++; fileAssigns++;
    const prop = m[1];
    const expr = m[2].trim();
    assignProps.set(prop, (assignProps.get(prop) || 0) + 1);
    if (isDynamicExpr(expr)) assignDynamic++; else assignStatic++;
  }
  // .style = { ... }
  for (const m of src.matchAll(/\.style\s*=\s*\{/g)) {
    assignTotal++; fileAssigns++; assignDynamic++;
  }
  // setAttribute('style', ...)
  setAttrStyle += (src.match(/setAttribute\(\s*['"]style['"]\s*,/g) || []).length;
  // .style.setProperty(...)
  setProperty += (src.match(/\.style\.setProperty\(/g) || []).length;

  if (fileAttrs || fileBlocks || fileAssigns) {
    perFile.push({ file: rel, attrs: fileAttrs, blocks: fileBlocks, assigns: fileAssigns, total: fileAttrs + fileBlocks + fileAssigns });
  }
}

perFile.sort((a, b) => b.total - a.total);

const topPatterns = [...inlinePatterns.entries()].sort((a, b) => b[1] - a[1]).slice(0, topN);
const topProps = [...inlineProps.entries()].sort((a, b) => b[1] - a[1]).slice(0, topN);
const topAssignProps = [...assignProps.entries()].sort((a, b) => b[1] - a[1]).slice(0, topN);
const topFiles = perFile.slice(0, topN);

const report = {
  scanDir,
  filesScanned: files.length,
  inlineStyleAttributes: { total: attrsTotal, static: attrsStatic, dynamic: attrsDynamic },
  styleBlocks: blocksTotal,
  runtimeStyleAssignments: { total: assignTotal, static: assignStatic, dynamic: assignDynamic, setAttributeStyle: setAttrStyle, setProperty },
  topInlinePatterns: topPatterns.map(([style, count]) => ({ style, count })),
  topInlineProperties: topProps.map(([property, count]) => ({ property, count })),
  topAssignmentProperties: topAssignProps.map(([property, count]) => ({ property, count })),
  topFiles: topFiles.map(f => ({ file: f.file, attrs: f.attrs, blocks: f.blocks, assigns: f.assigns, total: f.total })),
};

if (jsonMode) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

console.log(`CSP style-src audit — ${scanDir}`);
console.log(`files scanned: ${files.length}`);
console.log('');
console.log('INLINE style="…" attributes (blocked by strict style-src):');
console.log(`  total    ${attrsTotal}`);
console.log(`  static   ${attrsStatic}   (literal — can become a class)`);
console.log(`  dynamic  ${attrsDynamic}  (interpolates a value — needs per-case handling)`);
console.log('');
console.log(`  <style>…</style> blocks: ${blocksTotal}`);
console.log('');
console.log('Runtime el.style.x = … assignments (not a CSP blocker; listed for completeness):');
console.log(`  total    ${assignTotal}`);
console.log(`  static   ${assignStatic}`);
console.log(`  dynamic  ${assignDynamic}`);
console.log(`  setAttribute('style', …): ${setAttrStyle}`);
console.log(`  .style.setProperty(…):    ${setProperty}`);
console.log('');
console.log(`Top ${topN} inline style strings:`);
for (const [style, count] of topPatterns) {
  console.log(`  ${String(count).padStart(5)}  ${style}`);
}
console.log('');
console.log(`Top ${topN} CSS properties used inline:`);
for (const [property, count] of topProps) {
  console.log(`  ${String(count).padStart(5)}  ${property}`);
}
console.log('');
console.log(`Top ${topN} files by inline-style count:`);
for (const f of topFiles) {
  console.log(`  ${String(f.total).padStart(5)}  ${f.file}  (attrs ${f.attrs}, blocks ${f.blocks}, assigns ${f.assigns})`);
}
console.log('');
console.log('See docs/CSP-STYLE-MIGRATION.md for the conversion plan. Exit 0 (informational).');
process.exit(0);
