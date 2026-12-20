#!/usr/bin/env node
// Pass 4 (partial): move <style>…</style> blocks in HTML pages to external
// CSS files and <link> them. JS-generated print/overlay documents keep their
// inline <style> (they build standalone HTML). Run on canonical Server bundle.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readdirSync } from 'node:fs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUB = join(ROOT, 'VELTRUVIA Server', 'resources', 'app', 'public');
const CSS_DIR = join(PUB, 'css');
const DRY = process.argv.includes('--dry-run');

mkdirSync(CSS_DIR, { recursive: true });

const htmlFiles = readdirSync(PUB).filter(f => f.endsWith('.html'));
let total = 0;
for (const f of htmlFiles) {
  const p = join(PUB, f);
  const src = readFileSync(p, 'utf8');
  const name = basename(f, '.html');
  // Match <style>...</style> (with optional attributes)
  const re = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  let css = '';
  let idx = 0;
  const newSrc = src.replace(re, (m, content) => {
    css += content.trim() + '\n';
    idx++;
    return `<!-- style block ${idx} moved to css/page-${name}.css -->`;
  });
  if (idx === 0) continue;
  // Write CSS file (append if exists)
  const cssPath = join(CSS_DIR, `page-${name}.css`);
  const prev = existsSync(cssPath) ? readFileSync(cssPath, 'utf8') : '';
  const combined = (prev + '\n' + css).trim() + '\n';
  total += idx;
  console.log(`${DRY ? 'would move' : 'moved'} ${f}: ${idx} block(s) -> css/page-${name}.css`);
  if (DRY) continue;
  writeFileSync(cssPath, combined);
  // Replace placeholder comments with a single link in <head>
  let html = newSrc.replace(/<!-- style block \d+ moved to css\/page-[^>]+ -->\n?/g, '');
  // Add link before </head> if not present
  const link = `<link href="/css/page-${name}.css" rel="stylesheet">`;
  if (!html.includes(link)) {
    if (html.includes('</head>')) {
      html = html.replace('</head>', link + '\n</head>');
    }
  }
  writeFileSync(p, html);
}
console.log(`${DRY ? 'DRY RUN — ' : ''}moved style blocks from ${htmlFiles.length} HTML file(s); total ${total}`);
