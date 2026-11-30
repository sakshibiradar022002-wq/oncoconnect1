// Static measurement of what electron-builder packs for each app — run: npm run measure:size
//
// Why: the installer can only be built on Windows, but the *input* to the
// installer is decided entirely by each electron-builder-*.json (its `files`
// globs, extraResources and asar). Measuring that input here takes seconds,
// runs on any OS, and makes a prune measurable before any CI time is spent.
//
// It approximates electron-builder's FileMatcher: include patterns (`**`, `*`,
// `?`, `{a,b}`), `!` excludes that always win, implicit package.json, and
// extraResources copied verbatim. It also honours the builder's rule that
// development dependencies are never copied — reachable only from the app's
// `dependencies` / `optionalDependencies` graph.
//
// It reports the app payload only: the ~85 MB Electron runtime is added per
// target by the builder, and compression only applies on top of that.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const APPS = [
  ['VELTRUVIA Server', 'server'],
  ['VELTRUVIA Doctor', 'doctor'],
  ['VELTRUVIA Patient', 'patient'],
  ['VELTRUVIA Lab', 'lab'],
];

const MB = (n) => n / 1024 / 1024;
const fmt = (n) => `${MB(n).toFixed(1)} MB`;

// ── glob support: ** (any depth), * (one segment), ? (one char), {a,b} ──
function expandBraces(pattern) {
  const m = pattern.match(/\{([^{}]*)\}/);
  if (!m) return [pattern];
  const out = [];
  for (const alt of m[1].split(',')) {
    out.push(...expandBraces(pattern.slice(0, m.index) + alt + pattern.slice(m.index + m[0].length)));
  }
  return out;
}

function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        i++;
        if (glob[i + 1] === '/') { i++; re += '(?:.*/)?'; }   // **/ → any depth, optional
        else re += '.*';                                       // trailing ** → anything
      } else re += '[^/]*';
    } else if (c === '?') {
      re += '[^/]';
    } else {
      re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp('^' + re + '$');
}

function buildMatcher(patterns) {
  const include = [];
  const exclude = [];
  for (const raw of patterns) {
    const negated = raw.startsWith('!');
    const body = negated ? raw.slice(1) : raw;
    for (const glob of expandBraces(body)) (negated ? exclude : include).push(globToRegExp(glob));
  }
  return (rel) => include.some((re) => re.test(rel)) && !exclude.some((re) => re.test(rel));
}

// ── production dependency graph (electron-builder never copies devDeps) ──
function resolvePackageDir(name, fromDir, appRoot) {
  let dir = fromDir;
  for (;;) {
    const candidate = join(dir, 'node_modules', name);
    if (existsSync(join(candidate, 'package.json'))) return candidate;
    if (dir === appRoot) return null;          // reached the app root: nothing more to search
    const parent = dirname(dir);
    if (parent.length < appRoot.length) return null;
    dir = parent;
  }
}

function productionPackages(appRoot) {
  const prod = new Set();          // absolute package dirs
  const queue = [];
  let appPkg = {};
  try { appPkg = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8')); } catch {}
  for (const name of Object.keys(appPkg.dependencies ?? {})) queue.push({ name, from: appRoot });
  for (const name of Object.keys(appPkg.optionalDependencies ?? {})) queue.push({ name, from: appRoot });
  while (queue.length) {
    const { name, from } = queue.shift();
    const dir = resolvePackageDir(name, from, appRoot);
    if (!dir || prod.has(dir)) continue;
    prod.add(dir);
    let pkg = {};
    try { pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')); } catch { continue; }
    for (const dep of Object.keys(pkg.dependencies ?? {})) queue.push({ name: dep, from: dir });
    for (const dep of Object.keys(pkg.optionalDependencies ?? {})) queue.push({ name: dep, from: dir });
  }
  return new Set([...prod].map((d) => d.slice(appRoot.length + 1)));
}

// Owning node_modules package of a file; null for app source (always kept).
function ownerPackage(rel, prodSet) {
  const parts = rel.split('/');
  if (parts[0] !== 'node_modules') return { rel: null, production: true };
  let i = 0;
  while (i < parts.length) {
    if (parts[i] !== 'node_modules') { i++; continue; }
    const take = (parts[i + 1] ?? '').startsWith('@') ? 3 : 2;
    const pkgRel = parts.slice(0, i + take).join('/');
    const production = prodSet.has(pkgRel);
    i += take;
    // A file directly inside the package (or a nested dep) ends the walk when
    // the next segment is not another node_modules level.
    if (!production || parts[i] !== 'node_modules') return { rel: pkgRel, production };
  }
  return { rel: parts.slice(0, 2).join('/'), production: false };
}

function walkFiles(root, rel = '', out = []) {
  let entries = [];
  try { entries = readdirSync(join(root, rel), { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) walkFiles(root, r, out);
    else if (e.isFile()) {
      try { out.push([r, statSync(join(root, r)).size]); } catch {}
    }
  }
  return out;
}

function dirSize(target) {
  if (!existsSync(target)) return null;
  const st = statSync(target);
  if (st.isFile()) return st.size;
  return walkFiles(target).reduce((sum, [, size]) => sum + size, 0);
}

function packageOf(rel) {
  if (!rel.startsWith('node_modules/')) return rel.split('/')[0];
  const parts = rel.split('/');
  return parts[1].startsWith('@') && parts.length > 2 ? `${parts[1]}/${parts[2]}` : parts[1];
}

console.log('📦 Packaged app payload per VELTRUVIA app (electron-builder files + extraResources)');
console.log('   Excludes the Electron runtime (added per target) and devDependencies (never copied).\n');

let grandTotal = 0;
for (const [app, slug] of APPS) {
  const root = `${app}/resources/app`;
  const configPath = `${root}/electron/electron-builder-${slug}.json`;
  if (!existsSync(configPath)) {
    console.log(`${app}: ❌ missing ${configPath}`);
    process.exitCode = 1;
    continue;
  }
  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  if (!existsSync(root + '/node_modules')) {
    console.log(`${app}: ⚠️  node_modules not installed — run npm ci in ${root} for a real number`);
  }

  const matches = buildMatcher([...(config.files ?? []), 'package.json']);
  const prod = productionPackages(root);
  const byKey = new Map();
  let packed = 0;
  let devOnly = 0;
  for (const [rel, size] of walkFiles(root)) {
    const owner = ownerPackage(rel, prod);
    if (!owner.production) { devOnly += size; continue; }
    if (!matches(rel)) continue;
    packed += size;
    const key = packageOf(rel);
    byKey.set(key, (byKey.get(key) ?? 0) + size);
  }

  // extraResources are copied verbatim beside the asar (not inside it).
  let extra = 0;
  for (const entry of config.extraResources ?? []) {
    const size = dirSize(join(root, entry.from));
    if (size === null) continue;          // path absent on this OS
    extra += size;
    const key = `extraResources/${entry.to}`;
    byKey.set(key, (byKey.get(key) ?? 0) + size);
  }

  const total = packed + extra;
  grandTotal += total;
  console.log(`${app}`);
  console.log(`  asar ${fmt(packed)} + extraResources ${fmt(extra)} = ${fmt(total)}   (dev-only skipped: ${fmt(devOnly)})`);
  for (const [key, size] of [...byKey].sort((a, b) => b[1] - a[1]).slice(0, 8)) {
    console.log(`    ${fmt(size).padStart(9)}  ${key}`);
  }
  console.log('');
}

console.log(`Total across four apps: ${fmt(grandTotal)}`);
