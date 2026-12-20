#!/usr/bin/env node
// sync-bundles.mjs — copy canonical Server bundle to Doctor/Patient/Lab bundles.
//
// Usage: node scripts/sync-bundles.mjs
//
// Copies electron/ and public/ from "VELTRUVIA Server/resources/app" to each
// client bundle. Skips public/downloads/ (machine-local binary mirror).
import { cpSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const SERVER = 'VELTRUVIA Server/resources/app';
const CLIENTS = ['VELTRUVIA Doctor', 'VELTRUVIA Patient', 'VELTRUVIA Lab'];
const TREES = ['electron', 'public'];

for (const client of CLIENTS) {
  for (const tree of TREES) {
    const src = join(SERVER, tree);
    const dst = join(client, 'resources/app', tree);
    if (!existsSync(src)) continue;
    // Remove destination tree first to drop deleted files, then copy.
    if (existsSync(dst)) rmSync(dst, { recursive: true, force: true });
    cpSync(src, dst, {
      recursive: true,
      filter: (s) => !s.includes('/public/downloads/') && !s.includes('\\public\\downloads\\'),
    });
    console.log(`synced ${tree} -> ${client}`);
  }
}
console.log('done');