/**
 * Embedded-backend helpers for the VELTRUVIA desktop apps.
 *
 * Deliberately free of Electron imports so the logic can be unit-tested with
 * plain node. The Electron-specific parts (spawning the exe, login item) live
 * in main-doctor.js.
 *
 * The backend that ships inside VELTRUVIA Doctor keeps its database, .env and
 * backups in ONE data root so an app update/reinstall can never wipe them.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync, accessSync, constants, cpSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';

/** CLI flag that turns the Doctor executable into the headless backend. */
export const BACKEND_FLAG = '--veltruvia-backend';

export function hasBackendFlag(argv = process.argv) {
  return argv.includes(BACKEND_FLAG);
}

function isWritableDir(dir) {
  try {
    mkdirSync(dir, { recursive: true });
    accessSync(dir, constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Pick the directory that holds veltruvia.db, .env and backups.
 *
 * Precedence:
 *   1. VELTRUVIA_DATA_DIR (explicit override, also used by the supervisor)
 *   2. an install-root `data/` that already holds a database or .env
 *      (keeps an existing multi-app install working unchanged)
 *   3. %APPDATA%/VELTRUVIA — writable even when the app sits in Program Files
 *
 * @param {{installRoot: string, appDataDir: string}} opts
 * @returns {string}
 */
export function pickDataRoot({ installRoot, appDataDir }) {
  const explicit = process.env.VELTRUVIA_DATA_DIR;
  if (explicit && isWritableDir(explicit)) return explicit;

  const installData = join(installRoot, 'data');
  const roamingData = join(appDataDir, 'VELTRUVIA');
  const markers = ['veltruvia.db', 'chemocure.db', '.env'];

  // An app update replaces the install folder. Keep the data outside it, in
  // %APPDATA%/VELTRUVIA, so an update or reinstall can never remove it.
  if (markers.some((m) => existsSync(join(roamingData, m)))) return roamingData;

  if (markers.some((m) => existsSync(join(installData, m)))) {
    // One-time copy of an older install-root data folder to the safe place.
    try {
      mkdirSync(roamingData, { recursive: true });
      for (const name of readdirSync(installData)) {
        const from = join(installData, name);
        const to = join(roamingData, name);
        if (!existsSync(to)) cpSync(from, to, { recursive: true });
      }
      return roamingData;
    } catch (e) {
      console.warn('[data] could not copy data to', roamingData, '-', e.message);
      return installData;
    }
  }

  return isWritableDir(roamingData) ? roamingData : installData;
}

const KEY_LINE = (name) => new RegExp(`^${name}=\\S+`, 'm');

/**
 * Make sure the data root has a .env holding the two keys the backend cannot
 * invent: a second launch with a fresh PHI key would make every stored record
 * unreadable. Existing values are never overwritten.
 *
 * @returns {{created: boolean, addedKeys: string[], envPath: string}}
 */
export function ensureEnvFile(dataRoot) {
  const envPath = join(dataRoot, '.env');
  const want = ['PHI_ENCRYPTION_KEY', 'JWT_SECRET'];
  const addedKeys = [];

  try {
    mkdirSync(dataRoot, { recursive: true });

    let text = '';
    if (existsSync(envPath)) text = readFileSync(envPath, 'utf8');

    const missing = want.filter((k) => !KEY_LINE(k).test(text));
    if (missing.length === 0) return { created: false, addedKeys, envPath };

    const lines = missing.map((k) => {
      addedKeys.push(k);
      return `${k}=${crypto.randomBytes(32).toString('hex')}`;
    });

    if (!text) {
      const header = [
        '# VELTRUVIA — generated on first run. Do NOT delete or share this file.',
        '# Losing PHI_ENCRYPTION_KEY makes every encrypted record unrecoverable.',
        '',
      ].join('\n');
      writeFileSync(envPath, header + lines.join('\n') + '\n', { mode: 0o600 });
      return { created: true, addedKeys, envPath };
    }

    writeFileSync(envPath, text.replace(/\s*$/, '\n') + lines.join('\n') + '\n', { mode: 0o600 });
    return { created: false, addedKeys, envPath };
  } catch {
    return { created: false, addedKeys, envPath };
  }
}

/** True when `url` answers the backend's own health endpoint. */
export async function probeHealth(url, timeoutMs = 1500) {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(`${url.replace(/\/+$/, '')}/api/health`, { signal: ctrl.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

export function isPortFree(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.listen(port, host, () => srv.close(() => resolve(true)));
  });
}

/**
 * Find a backend to talk to, or a free port to start one on.
 *
 * @param {number[]} candidates
 * @returns {Promise<{existing: boolean, url: string, port: number}|null>}
 */
export async function chooseBackendEndpoint(candidates = [3000, 3002, 3003]) {
  for (const port of candidates) {
    const url = `http://127.0.0.1:${port}`;
    if (await probeHealth(url)) return { existing: true, url, port };
  }
  for (const port of candidates) {
    if (await isPortFree(port)) return { existing: false, url: `http://127.0.0.1:${port}`, port };
  }
  return null;
}
