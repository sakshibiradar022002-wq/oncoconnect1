/**
 * VELTRUVIA Doctor — Desktop App with an embedded backend
 *
 * Two modes in one executable:
 *   normal        — the Doctor window, connected to whichever backend it finds
 *   --veltruvia-backend — headless: hosts the Express API + SQLite in the
 *                   background, no window and no tray
 *
 * Discovery order is unchanged (VELTRUVIA_SERVER_URL → shared config → port
 * scan). When none answers, Doctor starts the backend that ships inside its
 * own installer, detached, so it keeps running after the window closes.
 * Nobody has to install, open or babysit a separate Server app.
 */

import { app, BrowserWindow, shell, ipcMain, Menu, dialog, safeStorage } from 'electron';
import { setupAutoUpdate } from './updater.js';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, extname, relative, isAbsolute } from 'node:path';

// Windows compatibility fixes
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-gpu');

import { createServer } from 'node:http';
import https from 'node:https';
import { createReadStream, existsSync, readFileSync, writeFileSync, statSync, mkdirSync, openSync, closeSync } from 'node:fs';
import { spawn } from 'node:child_process';
import http from 'node:http';
import blockchain from './blockchain.js';
import { getServerUrl, DEFAULT_CLOUD_URL } from './shared-config.js';
import { BACKEND_FLAG, hasBackendFlag, pickDataRoot, ensureEnvFile, probeHealth, chooseBackendEndpoint } from './backend-supervisor.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const PUBLIC = join(ROOT, 'public');

let mainWindow = null;
let httpServer = null;
let centralServerUrl = null;
let expressApp = null;
let serverPort = 0;
let dbInfo = { readOnly: false, impl: 'unknown' };

// This process was launched with BACKEND_FLAG: run the API headlessly and
// never create a window (see runEmbeddedBackend).
const BACKEND_MODE = hasBackendFlag();
const BACKEND_PORTS = [3000, 3002, 3003];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.woff': 'font/woff',
  '.woff2':'font/woff2',
  '.ttf':  'font/ttf',
  '.wasm': 'application/wasm',
};

// Bind the REAL server to the first usable sticky port instead of
// probing a port and binding later — the probe races the actual listen, and on
// Windows a reserved TCP block (Hyper-V, WSL2 and Docker Desktop reserve port
// ranges) or endpoint security fails the bind with EACCES
// ("listen EACCES: permission denied 127.0.0.1:13500"), which used to abort
// startup with a modal error dialog. Here a busy port (EADDRINUSE) or a blocked
// one (EACCES) is skipped and the last attempt uses an OS-assigned port.
// Sticky ports keep localStorage stable across restarts: a random port each
// launch is a different origin, so "stay signed in" and the encrypted store
// appeared to vanish between sessions.
async function listenOnPreferredPorts(server, host, preferred) {
  let lastErr = null;
  for (const port of [...preferred, 0]) {
    try {
      await new Promise((resolve, reject) => {
        const onError = (err) => { server.off('listening', onListening); reject(err); };
        const onListening = () => { server.off('error', onError); resolve(); };
        server.once('error', onError);
        server.once('listening', onListening);
        server.listen(port, host);
      });
      return server.address().port;
    } catch (err) {
      lastErr = err;
      server.removeAllListeners('listening');
      server.removeAllListeners('error');
      if (port === 0) break;
      console.warn(`[boot] port ${port} unavailable (${err.code || err.message}) — trying the next one`);
    }
  }
  throw lastErr || new Error('No local port could be bound');
}

function serveStatic(req, res) {
  const url = new URL(req.url, `http://127.0.0.1:${serverPort}`);
  let pathname = url.pathname;

  // API routes → Express
  if (pathname.startsWith('/api/')) {
    if (expressApp) { expressApp(req, res); }
    else { res.writeHead(503, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'API loading' })); }
    return;
  }

  // Blockchain API
  if (pathname === '/api/blockchain/stats') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(blockchain.getStats()));
    return;
  }
  if (pathname === '/api/blockchain/verify') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(blockchain.verify()));
    return;
  }

  // Static files — NO Content-Disposition header (avoids Electron download dialogs)
  if (pathname === '/') pathname = '/index.html';
  const filePath = join(PUBLIC, pathname);
  const rel = relative(PUBLIC, filePath);
  if (rel.startsWith('..') || isAbsolute(rel)) { res.writeHead(403); res.end('Forbidden'); return; }
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    const fallback = join(PUBLIC, 'index.html');
    if (existsSync(fallback)) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); createReadStream(fallback).pipe(res); }
    else { res.writeHead(404); res.end('Not Found'); }
    return;
  }
  const ext = extname(pathname).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  createReadStream(filePath).pipe(res);
}

async function probeServer(url, timeout = 2000) {
  // fetch handles both http:// (clinic PC) and https:// (cloud VM) and follows redirects.
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    const res = await fetch(`${url}/api/health`, { signal: ctrl.signal });
    clearTimeout(timer);
    return res.ok ? url : null;
  } catch { return null; }
}

async function tryLoadExpress(port) {
  // 0) An explicit choice wins: VELTRUVIA_SERVER_URL env var, then the saved
  //    shared-config URL. Whoever set it meant it — never route around it.
  const envUrl = (process.env.VELTRUVIA_SERVER_URL || '').replace(/\/+$/, '') || null;
  const configuredUrl = envUrl || getServerUrl();
  if (configuredUrl) {
    const ok = await probeServer(configuredUrl);
    if (ok) {
      centralServerUrl = ok;
      console.log(`[doctor] ✅ Connected to configured Server at ${ok}`);
      // Step 3 (Phase 1): thin shell — load UI directly from central Server.
      expressApp = null;
      return;
    }
    // Configured but unreachable: switching to another database (cloud or a
    // fresh local one) would split the clinic's records, so stay a thin client
    // until it answers again.
    console.warn(`[doctor] Configured Server unreachable: ${configuredUrl}`);
    expressApp = null;
    dbInfo = { readOnly: true, impl: 'thin-client (configured server unreachable)' };
    return;
  }

  // 1) No explicit choice — the clinic cloud is the default home of the data.
  const cloudUrl = DEFAULT_CLOUD_URL ? await probeServer(DEFAULT_CLOUD_URL) : null;
  if (cloudUrl) {
    centralServerUrl = cloudUrl;
    console.log(`[doctor] ☁️ Connected to VELTRUVIA Cloud at ${cloudUrl}`);
    expressApp = null;
    return;
  }
  if (DEFAULT_CLOUD_URL) console.warn(`[doctor] VELTRUVIA Cloud unreachable: ${DEFAULT_CLOUD_URL}`);

  // 2) Cloud not reachable (offline clinic) — scan common ports for a Server
  //    on this PC or LAN.
  let serverUrl = null;
  {
    const candidates = [3000, 3001, 3002, 3003, 4000, 5000, 8080];
    console.log('[doctor] Scanning common ports for central Server...');
    for (const p of candidates) {
      const found = await probeServer(`http://127.0.0.1:${p}`);
      if (found) { serverUrl = found; console.log(`[doctor] Found Server on port ${p}`); break; }
    }
  }

  if (serverUrl) {
    centralServerUrl = serverUrl;
    console.log(`[doctor] ✅ Connected to local Server at ${serverUrl}`);
    expressApp = null;
    return;
  }

  // 3) Nothing answered — start the backend bundled in this installer.
  //    A configured VELTRUVIA_SERVER_URL means a real central deployment that
  //    is merely unreachable right now; starting a second, empty local
  //    database there would split the clinic's records, so never do it.
  if (!process.env.VELTRUVIA_SERVER_URL) {
    const started = await startEmbeddedBackend();
    if (started) {
      centralServerUrl = started;
      console.log(`[doctor] ✅ Embedded backend at ${started}`);
      expressApp = null;
      return;
    }
  }

  // Last resort: thin client, API calls fail until a backend is reachable.
  console.warn('[app] No backend available — running as a thin client (API calls will fail).');
  expressApp = null;
  dbInfo = { readOnly: true, impl: 'thin-client (no local DB)' };
}

/**
 * Register the headless backend to start with Windows/macOS login. Only the
 * backend is registered — Doctor itself still opens when the user clicks it.
 */
function registerBackendAutostart() {
  try {
    const args = app.isPackaged ? [BACKEND_FLAG] : [app.getAppPath(), BACKEND_FLAG];
    if (app.getLoginItemSettings({ path: process.execPath, args }).openAtLogin) return;
    app.setLoginItemSettings({ openAtLogin: true, path: process.execPath, args });
    console.log('[doctor] Embedded backend registered to start at login');
  } catch (e) {
    console.warn('[doctor] Could not register backend autostart:', e.message);
  }
}

/**
 * Launch the bundled backend as a detached child and wait until it answers
 * /api/health. Detached matters: the API must survive the Doctor window
 * closing, so Patient and Lab keep reaching the same database.
 *
 * @returns {Promise<string|null>} base URL of the backend, or null
 */
async function startEmbeddedBackend() {
  const endpoint = await chooseBackendEndpoint(BACKEND_PORTS);
  if (!endpoint) {
    console.error('[doctor] No free port for the embedded backend');
    return null;
  }
  if (endpoint.existing) {
    console.log(`[doctor] Existing backend already on port ${endpoint.port}`);
    return endpoint.url;
  }

  const dataRoot = pickDataRoot({
    installRoot: dirname(process.execPath),
    appDataDir: app.getPath('appData'),
  });
  try { mkdirSync(dataRoot, { recursive: true }); } catch {}
  ensureEnvFile(dataRoot);

  let logFd = null;
  try { logFd = openSync(join(dataRoot, 'server.log'), 'a'); } catch {}

  // Packaged: the exe runs this same file. Dev: the electron binary needs the
  // app directory as its first argument.
  const args = app.isPackaged ? [BACKEND_FLAG] : [app.getAppPath(), BACKEND_FLAG];
  let child;
  try {
    child = spawn(process.execPath, args, {
      detached: true,
      windowsHide: true,
      stdio: logFd === null ? 'ignore' : ['ignore', logFd, logFd],
      env: {
        ...process.env,
        VELTRUVIA_DATA_DIR: dataRoot,
        VELTRUVIA_BACKEND_CHILD: '1',
        HOST: '127.0.0.1',
        PORT: String(endpoint.port),
      },
    });
    child.unref();
  } catch (e) {
    console.error('[doctor] Could not spawn the embedded backend:', e.message);
    return null;
  } finally {
    if (logFd !== null) { try { closeSync(logFd); } catch {} }
  }

  // First boot has to open/create the database; give it up to 20 s.
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (await probeHealth(endpoint.url)) {
      registerBackendAutostart();
      console.log(`[doctor] Embedded backend ready (pid ${child.pid}) data=${dataRoot}`);
      return endpoint.url;
    }
  }

  console.error(`[doctor] Embedded backend did not answer /api/health within 20 s — see ${join(dataRoot, 'server.log')}`);
  return null;
}

/**
 * Headless mode: host the API in this process. src/server.js does the work
 * (listen, telehealth WebSocket, reminders, backups, graceful shutdown).
 */
async function runEmbeddedBackend() {
  const dataRoot = pickDataRoot({
    installRoot: dirname(app.getPath('exe')),
    appDataDir: app.getPath('appData'),
  });
  try { mkdirSync(dataRoot, { recursive: true }); } catch {}
  ensureEnvFile(dataRoot);

  // Keep the DB, attachments, backups and .env together in the data root, and
  // make it the cwd so dotenv picks up that .env.
  try { process.chdir(dataRoot); } catch {}
  process.env.DB_PATH = process.env.DB_PATH || join(dataRoot, 'veltruvia.db');
  process.env.HOST = process.env.HOST || '127.0.0.1';
  process.env.PORT = process.env.PORT || '3000';
  process.env.ELECTRON_RUN = '1';

  try { if (app.dock) app.dock.hide(); } catch {}
  console.log(`[backend] data root ${dataRoot}`);
  await import(pathToFileURL(join(ROOT, 'src', 'server.js')).href);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 750,
    minWidth: 800,
    minHeight: 600,
    title: 'VELTRUVIA Doctor',
    icon: join(PUBLIC, 'icons', 'doctor-512.png'),
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    backgroundColor: '#080d1a',
    show: false,
  });

  // Robust download prevention — cancel any download that sneaks through
  mainWindow.webContents.session.on('will-download', (event, item) => {
    item.cancel();
    event.preventDefault();
    console.log('[doctor] Download blocked');
  });

  // Strip Content-Disposition headers from all local responses
  mainWindow.webContents.session.webRequest.onHeadersReceived(
    { urls: ['http://127.0.0.1/*', 'http://localhost/*'] },
    (details, callback) => {
      const headers = { ...details.responseHeaders };
      delete headers['content-disposition'];
      delete headers['Content-Disposition'];
      callback({ responseHeaders: headers });
    }
  );

  // Allow camera and microphone access for telehealth video calls.
  mainWindow.webContents.session.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(permission === 'media');
  });
  mainWindow.webContents.session.setPermissionCheckHandler((webContents, permission) => {
    return permission === 'media';
  });

  // Step 3 (Phase 1): thin shell — load UI directly from central Server when available.
  if (centralServerUrl) {
    mainWindow.loadURL(centralServerUrl + '/');
  } else {
    mainWindow.loadURL(`http://127.0.0.1:${serverPort}/`);
  }

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  mainWindow.on('closed', () => { mainWindow = null; });

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'VELTRUVIA Doctor', submenu: [
      { label: '🔄 Refresh', accelerator: 'CmdOrCtrl+R', click: () => mainWindow?.reload() },
      { type: 'separator' },
      { role: 'toggleDevTools', accelerator: 'CmdOrCtrl+Shift+I' },
    ]},
    { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'close' }] },
  ]));
}

// IPC
ipcMain.handle('app:getVersion', () => app.getVersion());
ipcMain.handle('app:getPlatform', () => process.platform);
// Read-only DB mode (fallback when the central Server owns the database)
ipcMain.handle('app:getDbMode', () => dbInfo);
// Which backend this window is actually talking to (cloud, LAN Server, or the
// local static server). The connection indicator renders this verbatim.
ipcMain.handle('app:getServerUrl', () => centralServerUrl || `http://127.0.0.1:${serverPort}`);
// Local audit chain → server forwarding (see js/ui.js)
ipcMain.handle('app:auditPending', () => blockchain.pendingForUpload());
ipcMain.handle('app:auditMarkUploaded', (_, hashes) => blockchain.markUploaded(hashes));
// ── safeStorage bridge: OS-protected wrapping for the client-side PHI key ──
ipcMain.handle('app:safeStorageIsAvailable', () => {
  try { return safeStorage.isEncryptionAvailable(); } catch { return false; }
});
ipcMain.handle('app:safeStorageEncrypt', (_, text) => {
  try { return safeStorage.encryptString(String(text)).toString('base64'); } catch { return null; }
});
ipcMain.handle('app:safeStorageDecrypt', (_, b64) => {
  try { return safeStorage.decryptString(Buffer.from(String(b64), 'base64')); } catch { return null; }
});
ipcMain.handle('blockchain:stats', () => blockchain.getStats());
ipcMain.handle('blockchain:verify', () => blockchain.verify());
ipcMain.handle('blockchain:records', (_, mrn) => blockchain.getPatientRecords(mrn));

// App lifecycle
app.whenReady().then(async () => {
  // Auto-update via GitHub Releases (no-op in dev / before first release).
  // Before the BACKEND_MODE branch on purpose: the headless backend is the
  // process that stays running between visits, and it must look for a new
  // build too — otherwise a clinic that only ever autostarts the backend
  // would never update.
  try { setupAutoUpdate({ channel: 'latest-doctor' }); } catch {}

  // Headless backend: no window, no tray, no menu.
  if (BACKEND_MODE) {
    try {
      await runEmbeddedBackend();
    } catch (err) {
      console.error('[backend] failed to start:', err && err.message ? err.message : err);
      app.exit(1);
    }
    return;
  }

  try {
    httpServer = createServer(serveStatic);
    serverPort = await listenOnPreferredPorts(httpServer, '127.0.0.1', [13500, 13501, 13502]);
    console.log(`[doctor] Local server on port ${serverPort}`);

    // Forward WebSocket upgrades (telehealth signaling) to the central Server.
    // Registered unconditionally: centralServerUrl is resolved by tryLoadExpress
    // moments after boot; later WS clients resolve it at request time.
    httpServer.on('upgrade', (req, socket, head) => {
      if (!centralServerUrl) { try { socket.destroy(); } catch {} return; }
      const target = new URL(req.url, centralServerUrl);
      const transport = target.protocol === 'https:' ? https : http;
      const upstream = transport.request({
        hostname: target.hostname,
        port: target.port || (target.protocol === 'https:' ? 443 : 80),
        path: target.pathname + target.search,
        method: req.method,
        headers: { ...req.headers, host: target.host },
      });
      upstream.on('upgrade', (upRes, upSocket, upHead) => {
        const lines = ['HTTP/1.1 101 Switching Protocols'];
        for (const [k, v] of Object.entries(upRes.headers)) lines.push(k + ': ' + v);
        socket.write(lines.join('\r\n') + '\r\n\r\n');
        if (upHead && upHead.length) socket.write(upHead);
        upSocket.pipe(socket);
        socket.pipe(upSocket);
      });
      upstream.on('response', (r2) => {
        socket.write('HTTP/1.1 ' + r2.statusCode + '\r\n\r\n');
        socket.end();
      });
      upstream.on('error', () => { try { socket.end(); } catch {} });
      upstream.end(head);
    });
    console.log('[doctor] WS upgrade forwarding ready');

    await tryLoadExpress(serverPort);
    
    // Record startup on blockchain
    blockchain.recordAudit('app_started', { app: 'doctor', port: serverPort }, 'doctor');
    console.log('[doctor] 🔗 Blockchain audit recorded');

    createWindow();
  } catch (err) {
    dialog.showErrorBox('VELTRUVIA Doctor — Error', err.message || String(err));
    app.quit();
  }
});

app.on('window-all-closed', () => {
  // Backend mode never owns a window; it must outlive the Doctor UI.
  if (BACKEND_MODE) return;
  if (httpServer) httpServer.close();
  app.quit();
});
app.on('before-quit', () => { if (httpServer) httpServer.close(); });
