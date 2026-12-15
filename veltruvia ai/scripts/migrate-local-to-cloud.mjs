#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════
// One-time migration: local clinic Server → cloud (AWS) Server
// ═══════════════════════════════════════════════════════════════════
// A clinic that ran on the local backend kept its records in that PC's
// SQLite file, reachable only through the local Server's own API. This
// script signs into both servers as the same doctor, reads the local
// account keyspace through /api/sync (the local server decrypts it with
// its own PHI key) and PUTs every key the cloud does not already have.
//
// Nothing is written to the local server; the cloud copy only gains keys
// it is missing, so running this twice is harmless.
//
//   node scripts/migrate-local-to-cloud.mjs --email you@clinic.org
//   node scripts/migrate-local-to-cloud.mjs --email you@clinic.org \
//     --local http://127.0.0.1:3000 --cloud https://your-server.example --dry-run
//
// The password is asked for on the terminal (never taken from argv, so it
// does not end up in shell history or a process listing).
// ═══════════════════════════════════════════════════════════════════

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const hasFlag = (name) => args.includes(`--${name}`);

const LOCAL = getArg('local', 'http://127.0.0.1:3000').replace(/\/+$/, '');
const CLOUD = getArg('cloud', '').replace(/\/+$/, '');
const EMAIL = getArg('email', '');
const DRY = hasFlag('dry-run');
const CHUNK = 200; // server accepts up to 500 keys per push

if (!CLOUD) {
  console.error('Missing --cloud URL. Usage: node scripts/migrate-local-to-cloud.mjs --email <doctor email> --cloud <server URL> [--local URL] [--dry-run]');
  process.exit(2);
}

if (!EMAIL) {
  console.error('Usage: node scripts/migrate-local-to-cloud.mjs --email <doctor email> [--local URL] [--cloud URL] [--dry-run]');
  process.exit(2);
}

/** Read the password from the terminal with echo disabled (plain read on a pipe). */
function askPassword(prompt) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdout.write(prompt);
    stdin.setEncoding('utf8');
    if (!stdin.isTTY) {
      let data = '';
      stdin.on('data', (d) => { data += d; });
      stdin.on('end', () => { stdout.write('\n'); resolve(data.split('\n')[0]); });
      return;
    }
    let pw = '';
    stdin.setRawMode(true);
    stdin.resume();
    const onData = (chunk) => {
      for (const c of chunk) {
        if (c === '\r' || c === '\n' || c === '\u0004') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          stdout.write('\n');
          resolve(pw);
          return;
        }
        if (c === '\u0003') { stdin.setRawMode(false); stdout.write('\n'); process.exit(130); }
        if (c === '\u007f' || c === '\b') { pw = pw.slice(0, -1); continue; }
        pw += c;
      }
    };
    stdin.on('data', onData);
  });
}

async function login(base, email, password) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`${base} login failed (HTTP ${res.status})${body.error ? ': ' + body.error : ''}`);
    err.status = res.status;
    throw err;
  }
  const cookie = (res.headers.getSetCookie ? res.headers.getSetCookie() : [])
    .map((c) => c.split(';')[0])
    .join('; ');
  return { base, cookie, user: body.user || null };
}

async function getKeys(session) {
  const res = await fetch(`${session.base}/api/sync`, {
    headers: session.cookie ? { Cookie: session.cookie } : {},
  });
  if (!res.ok) throw new Error(`${session.base} /api/sync failed (HTTP ${res.status})`);
  const body = await res.json();
  return body.keys || {};
}

async function putKeys(session, changes) {
  const res = await fetch(`${session.base}/api/sync`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...(session.cookie ? { Cookie: session.cookie } : {}) },
    body: JSON.stringify({ changes }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${session.base} push failed (HTTP ${res.status})${body.error ? ': ' + body.error : ''}`);
  return body;
}

(async () => {
  console.log(`\nVELTRUVIA migration  ${LOCAL}  →  ${CLOUD}\n`);
  const password = await askPassword(`Password for ${EMAIL}: `);
  if (!password) { console.error('No password entered.'); process.exit(2); }

  let local;
  let cloud;
  try {
    local = await login(LOCAL, EMAIL, password);
    console.log(`✓ signed in to the local server (${LOCAL})`);
  } catch (e) {
    console.error(`✗ ${e.message}`);
    console.error('  Is the local VELTRUVIA Server running, and is this the account it holds?');
    process.exit(1);
  }
  try {
    cloud = await login(CLOUD, EMAIL, password);
    console.log(`✓ signed in to the cloud server (${CLOUD})`);
  } catch (e) {
    console.error(`✗ ${e.message}`);
    console.error('  The cloud account must exist first — sign in once in the app against the cloud, then re-run.');
    process.exit(1);
  }

  const localKeys = await getKeys(local);
  const cloudKeys = await getKeys(cloud);
  const localNames = Object.keys(localKeys);
  console.log(`\nlocal records: ${localNames.length}   cloud records: ${Object.keys(cloudKeys).length}`);

  const missing = {};
  for (const [k, entry] of Object.entries(localKeys)) {
    if (k in cloudKeys) continue;
    if (!entry || entry.v === undefined || entry.v === null) continue;
    missing[k] = entry.v;
  }
  const names = Object.keys(missing);
  console.log(`records only on the local PC: ${names.length}`);

  if (names.length === 0) { console.log('\nNothing to migrate — the cloud already has every local record.\n'); return; }

  if (DRY) {
    console.log('\n--dry-run: nothing was written. Keys that would be uploaded:');
    names.slice(0, 50).forEach((k) => console.log('  ' + k));
    if (names.length > 50) console.log(`  … and ${names.length - 50} more`);
    return;
  }

  let done = 0;
  for (let i = 0; i < names.length; i += CHUNK) {
    const chunk = {};
    names.slice(i, i + CHUNK).forEach((k) => { chunk[k] = missing[k]; });
    await putKeys(cloud, chunk);
    done += Object.keys(chunk).length;
    process.stdout.write(`\r  uploaded ${done}/${names.length}`);
  }
  process.stdout.write('\n');
  console.log(`\n✓ migrated ${done} record(s). Every device signing in to the cloud now sees them.\n`);
})().catch((e) => {
  console.error('\n✗ migration failed:', e.message);
  process.exit(1);
});
