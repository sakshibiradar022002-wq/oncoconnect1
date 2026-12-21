/**
 * VELTRUVIA Lab — Standalone Desktop App
 * 
 * Fully self-contained. Runs its own local Express API + SQLite database.
 * Linked to Doctor and Patient apps via blockchain.
 * NO server app needed — just open and use.
 */

import { app, BrowserWindow, shell, ipcMain, Menu, dialog, safeStorage } from 'electron';
import { setupAutoUpdate } from './updater.js';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, extname, relative, isAbsolute } from 'node:path';

// Windows compatibility fixes
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-gpu');

import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, writeFileSync, statSync, mkdirSync, appendFileSync } from 'node:fs';
import os from 'node:os';
// Boot diagnostics: capture uncaught errors next to the app (silent Error dialogs are otherwise undiagnosable).
process.on('uncaughtException', (err) => {
  try { appendFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'boot-error.log'), `[${new Date().toISOString()}] LAB UNCAUGHT: ${err && err.stack || err}\n\n`); } catch {}
});
process.on('unhandledRejection', (reason) => {
  try { appendFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'boot-error.log'), `[${new Date().toISOString()}] LAB REJECTION: ${reason && reason.stack || reason}\n\n`); } catch {}
});
import http from 'node:http';
import https from 'node:https';
import blockchain from './blockchain.js';
import { getServerUrl, DEFAULT_CLOUD_URL } from './shared-config.js';

// Auto-update via GitHub Releases (no-op in dev / before first release)
try { setupAutoUpdate({ channel: 'latest-lab' }); } catch {}

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const PUBLIC = join(ROOT, 'public');

let mainWindow = null;
let httpServer = null;
let centralServerUrl = null;
let expressApp = null;
let serverPort = 0;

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
// ("listen EACCES: permission denied 127.0.0.1:13400"), which used to abort
// startup with a modal error dialog. Here a busy port (EADDRINUSE) or a blocked
// one (EACCES) is skipped and the last attempt uses an OS-assigned port.
// Sticky ports keep localStorage stable across restarts: a random port each
// launch is a different origin, so "stay signed in", theme prefs and the
// encrypted store appeared to vanish between sessions.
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

  if (pathname.startsWith('/api/')) {
    if (expressApp) { expressApp(req, res); }
    else { res.writeHead(503, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'API loading' })); }
    return;
  }

  if (pathname === '/api/blockchain/stats') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(blockchain.getStats()));
    return;
  }

  if (pathname === '/') pathname = '/lab.html';
  const filePath = join(PUBLIC, pathname);
  const rel = relative(PUBLIC, filePath);
  if (rel.startsWith('..') || isAbsolute(rel)) { res.writeHead(403); res.end('Forbidden'); return; }
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    const fallback = join(PUBLIC, 'lab.html');
    if (existsSync(fallback)) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); createReadStream(fallback).pipe(res); }
    else { res.writeHead(404); res.end('Not Found'); }
    return;
  }
  const ext = extname(pathname).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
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
  // 1) An explicit choice wins: the saved shared-config URL.
  let serverUrl = getServerUrl();
  if (serverUrl) {
    const ok = await probeServer(serverUrl);
    if (ok) {
      centralServerUrl = ok;
      console.log(`[lab] ✅ Connected to configured Server at ${ok}`);
      expressApp = null;
      return;
    }
    // Configured but unreachable: never route to another database behind the
    // clinic's back — stay a thin client until it answers again.
    console.warn(`[lab] Configured Server unreachable: ${serverUrl}`);
    expressApp = null;
    dbInfo = { readOnly: true, impl: 'thin-client (configured server unreachable)' };
    return;
  }

  // 2) No explicit choice — the clinic cloud is the default home of the data.
  const cloudUrl = DEFAULT_CLOUD_URL ? await probeServer(DEFAULT_CLOUD_URL) : null;
  if (cloudUrl) {
    centralServerUrl = cloudUrl;
    console.log(`[lab] ☁️ Connected to VELTRUVIA Cloud at ${cloudUrl}`);
    expressApp = null;
    return;
  }
  if (DEFAULT_CLOUD_URL) console.warn(`[lab] VELTRUVIA Cloud unreachable: ${DEFAULT_CLOUD_URL}`);

  // 3) Cloud not reachable (offline clinic) — scan common ports for a Server
  //    on this PC or LAN.
  {
    const candidates = [3000, 3001, 3002, 3003, 4000, 5000, 8080];
    console.log('[lab] Scanning common ports for central Server...');
    for (const p of candidates) {
      const found = await probeServer(`http://127.0.0.1:${p}`);
      if (found) { serverUrl = found; console.log(`[lab] Found Server on port ${p}`); break; }
    }
  }

  if (serverUrl) {
    centralServerUrl = serverUrl;
    console.log(`[lab] ✅ Connected to local Server at ${serverUrl}`);
    // Step 3 (Phase 1): thin shell — load UI directly from central Server.
    expressApp = null;
    return;
  }

  // Thin client: no embedded server. API calls require a central Server.
  // Configure it via VELTRUVIA_SERVER_URL or the shared config file.
  console.warn('[app] No central Server found — running as a thin client (API calls will fail until a Server is configured).');
  expressApp = null;
  dbInfo = { readOnly: true, impl: 'thin-client (no local DB)' };
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 440,
    height: 780,
    minWidth: 360,
    minHeight: 600,
    title: 'VELTRUVIA Lab',
    icon: join(PUBLIC, 'icons', 'lab-512.png'),
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    backgroundColor: '#0c0a1a',
    show: false,
  });

  // Nuclear download prevention: cancel any download AND strip Content-Disposition headers
  mainWindow.webContents.session.on('will-download', (event, item) => {
    item.cancel();
    event.preventDefault();
    console.log('[lab] Download blocked');
  });

  // Strip Content-Disposition headers from ALL responses to prevent download dialogs
  mainWindow.webContents.session.webRequest.onHeadersReceived(
    { urls: ['http://127.0.0.1/*', 'http://localhost/*'] },
    (details, callback) => {
      const headers = { ...details.responseHeaders };
      delete headers['content-disposition'];
      delete headers['Content-Disposition'];
      callback({ responseHeaders: headers });
    }
  );

  // Allow camera and microphone access for telehealth video calls and QR scanning.
  mainWindow.webContents.session.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(permission === 'media');
  });
  mainWindow.webContents.session.setPermissionCheckHandler((webContents, permission) => {
    return permission === 'media';
  });

  // Load HTML via HTTP server so fetch('/api/...') routes correctly
  // Step 3 (Phase 1): thin shell — load UI directly from central Server when available.
  if (centralServerUrl) {
    mainWindow.loadURL(centralServerUrl + '/lab.html');
  } else {
    mainWindow.loadURL(`http://127.0.0.1:${serverPort}/lab.html`);
  }

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  mainWindow.on('closed', () => { mainWindow = null; });

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'VELTRUVIA Lab', submenu: [
      { label: '🔄 Refresh', accelerator: 'CmdOrCtrl+R', click: () => mainWindow?.reload() },
      { type: 'separator' },
      { role: 'toggleDevTools', accelerator: 'CmdOrCtrl+Shift+I' },
    ]},
    { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'close' }] },
  ]));
}

ipcMain.handle('app:getVersion', () => app.getVersion());
ipcMain.handle('app:getPlatform', () => process.platform);
// Which backend this window is talking to (cloud, LAN Server, or local).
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
ipcMain.handle('blockchain:records', (_, mrn) => blockchain.getPatientRecords(mrn));

app.whenReady().then(async () => {
  try {
    httpServer = createServer(serveStatic);
    serverPort = await listenOnPreferredPorts(httpServer, '127.0.0.1', [13400, 13401, 13402]);
    console.log(`[lab] Local server on port ${serverPort}`);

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
    console.log('[lab] WS upgrade forwarding ready');

    await tryLoadExpress(serverPort);
    blockchain.recordAudit('app_started', { app: 'lab', port: serverPort }, 'lab');
    console.log('[lab] 🔗 Blockchain audit recorded');

    createWindow();
  } catch (err) {
    try { appendFileSync(join(os.tmpdir(), 'veltruvia-lab-boot-error.log'), `[${new Date().toISOString()}] ${err.stack || err.message || String(err)}\n\n`); } catch {}
    dialog.showErrorBox('VELTRUVIA Lab — Error', err.message || String(err));
    app.quit();
  }
});

app.on('window-all-closed', () => { if (httpServer) httpServer.close(); app.quit(); });
app.on('before-quit', () => { if (httpServer) httpServer.close(); });
