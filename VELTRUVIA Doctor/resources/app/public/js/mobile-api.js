// ═══════════════════════════════════════════════════════════════════
// VELTRUVIA Mobile API bridge (Patient & Lab Android/iOS apps)
//
// Inside the Capacitor WebView the app's UI is served from the app bundle
// itself (origin https://localhost), so the page scripts' relative
// fetch('/api/…') and WebSocket calls would hit the local WebView, not
// the VELTRUVIA Server. This shim — loaded BEFORE every other script —
// redirects all traffic to the configured server and attaches the
// Bearer token issued at login (cookie auth doesn't survive the
// cross-origin WebView reliably; tokens do).
//
// In a normal browser or the Electron desktop apps window.Capacitor is
// undefined and this file does nothing at all.
//
// Storage keys (deliberately NOT cc_* — those belong to SecureStore):
//   veltruvia_server_url   e.g. https://emr.yourclinic.com
//   veltruvia_auth_token   JWT from the last successful login
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  var IS_NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  var URL_KEY = 'veltruvia_server_url';
  var TOKEN_KEY = 'veltruvia_auth_token';

  // Baked at APK build time via <meta name="veltruvia-api-base"> in the
  // entry HTML (CSP-safe — no inline script). Empty in the web/desktop UI.
  var META_BASE = 'https://veltruvia.duckdns.org';
  try {
    var m = document.querySelector('meta[name="veltruvia-api-base"]');
    if (m) { var c = String(m.getAttribute('content') || '').trim(); if (c) META_BASE = c; }
  } catch (e) {}

  var state = {
    base: META_BASE,                               // baked at build, overridable in Settings
    token: null,
  };

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function normalizeBase(u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    return u.replace(/\/+$/, '');
  }

  if (IS_NATIVE) {
    state.base = normalizeBase(lsGet(URL_KEY)) || state.base;
    state.token = lsGet(TOKEN_KEY) || '';
  }

  function apiUrl(u) {
    // Rewrite app-relative API and page URLs onto the server base.
    if (!state.base) return u;
    if (/^\/(api|health)\b/.test(u)) return state.base + u;
    return u;
  }

  function httpBase() { return state.base; }

  // ── fetch wrapper ────────────────────────────────────────────────
  var origFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    if (!IS_NATIVE) return origFetch(input, init);

    try {
      if (typeof input === 'string' || input instanceof URL) {
        var rewritten = apiUrl(String(input));
        init = init || {};
        var headers = new Headers(init.headers || (init.body && { 'Content-Type': 'application/json' }) || {});
        if (rewritten.indexOf(state.base + '/api/') === 0) {
          headers.set('X-Veltruvia-Native', '1');   // server gates token issuance on this
          if (state.token) headers.set('Authorization', 'Bearer ' + state.token);
        }
        init.headers = headers;
        // Cookies can't be relied on cross-origin from the WebView — the
        // Bearer token above carries the session instead.
        init.credentials = 'omit';
        input = rewritten;
      }
    } catch (e) { /* fall through to original fetch */ }
    return origFetch(input, init).then(function (res) {
      try { captureLogin(res); } catch (e) {}
      try { captureRefreshed(res); } catch (e) {}
      // A 401 on a request that CARRIED a token means the session expired or
      // was revoked (not a failed login — login 401s carry no token). Tell
      // the portal UIs honestly instead of letting them blame "no accounts".
      if (res.status === 401) {
        try {
          var hadTok = !!(init.headers && typeof init.headers.get === 'function' && init.headers.get('Authorization'));
          if (hadTok) window.dispatchEvent(new CustomEvent('veltruvia:session-expired'));
        } catch (e) {}
      }
      return res;
    });
  };

  // Login endpoints return { token } — store it for subsequent calls.
  var LOGIN_PATHS = /\/api\/(sync\/(store-login|patient-login|lab-login|lab-store-login)|auth\/login)$/;
  function captureLogin(res) {
    if (!IS_NATIVE) return;
    var url = res && res.url || '';
    if (!res.ok || !LOGIN_PATHS.test(url.split('?')[0])) return;
    res.clone().json().then(function (data) {
      if (data && data.token) {
        state.token = data.token;
        lsSet(TOKEN_KEY, data.token);
        console.log('[mobile] session token saved');
      }
    }).catch(function () {});
  }

  // A 401 from the API means the stored token is expired/revoked — drop it
  // so the next login re-issues a fresh one.
  window.addEventListener('veltruvia:unauthorized', function () {
    state.token = '';
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  });
  window.addEventListener('veltruvia:session-expired', function () {
    state.token = '';
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  });

  // The server sliding-refresh re-mints the token past day 20 and returns it
  // in this header (CORS-exposed). Swap it in so the APK never hard-expires.
  function captureRefreshed(res) {
    if (!IS_NATIVE) return;
    try {
      var fresh = res && res.headers && res.headers.get('X-Veltruvia-Refreshed-Token');
      if (fresh && fresh !== state.token) {
        state.token = fresh;
        lsSet(TOKEN_KEY, fresh);
        console.log('[mobile] session token renewed (sliding refresh)');
      }
    } catch (e) {}
  }

  // ── WebSocket wrapper (telehealth signaling) ─────────────────────
  var OrigWS = window.WebSocket;
  function PatchedWS(url, protocols) {
    try {
      if (IS_NATIVE && state.base && typeof url === 'string' && /\/ws\/telehealth/.test(url)) {
        var server = new URL(state.base);
        var target = new URL(url);
        target.protocol = server.protocol === 'https:' ? 'wss:' : 'ws:';
        target.host = server.host;
        url = target.toString();
      }
    } catch (e) {}
    return protocols === undefined ? new OrigWS(url) : new OrigWS(url, protocols);
  }
  PatchedWS.prototype = OrigWS.prototype;
  PatchedWS.CONNECTING = OrigWS.CONNECTING;
  PatchedWS.OPEN = OrigWS.OPEN;
  PatchedWS.CLOSING = OrigWS.CLOSING;
  PatchedWS.CLOSED = OrigWS.CLOSED;
  window.WebSocket = PatchedWS;

  // ── Settings screen (native builds only) ─────────────────────────
  if (IS_NATIVE) {
    function dlg() { return window.AppDialog || null; }

    function applyServerUrl(next) {
      if (next !== state.base) {
        state.base = next;
        if (next) lsSet(URL_KEY, next); else { try { localStorage.removeItem(URL_KEY); } catch (e) {} }
        window.location.reload();
        return;
      }
      // Same address re-entered: confirm quietly and move on (was a noisy alert).
      if (dlg()) dlg().toast('Server address unchanged: ' + (state.base || 'same-origin (none set)'));
    }

    async function showSettings() {
      var D = dlg();
      // Native builds: offer camera QR pairing when the scanner is present —
      // scan the “Connect a phone” QR on the server's download page and the
      // address fills itself in. No typing, no transcription errors.
      if (window.QRPairing && window.QRPairing.scanInto) {
        var useScan = D
          ? await D.confirm('VELTRUVIA Server address\n\nScan the QR code on the server\'s download page, or type the address manually.', { okLabel: '📷 Scan QR', cancelLabel: '⌨ Type it' })
          : window.confirm('Scan QR (OK) or type address (Cancel)?');
        if (useScan) {
          try {
            var text = await window.QRPairing.scanInto();
            if (!text) return; // cancelled
            var next = normalizeBase(text);
            if (!next) {
              if (D) D.alert('That QR is not a VELTRUVIA server address.\nUse the QR shown on the server\'s download page.');
              else window.alert('That QR is not a VELTRUVIA server address.');
              return;
            }
            applyServerUrl(next);
          } catch (e) { /* scanner unavailable */ }
          return;
        }
      }
      var typed = null;
      if (D) typed = await D.prompt('VELTRUVIA Server address\n(e.g. https://emr.yourclinic.com)', state.base || '');
      else typed = window.prompt('VELTRUVIA Server address', state.base || '');
      if (typed === null) return;
      applyServerUrl(normalizeBase(typed));
    }

    function injectUI() {
      var btn = document.createElement('button');
      btn.id = 'veltruvia-mobile-settings';
      btn.setAttribute('aria-label', 'Server settings');
      btn.textContent = '⚙';
      // Lifted above the bottom navigation bar (bottom nav is ~64px tall):
      // at bottom:14px the gear landed squarely on top of the Profile
      // nav button — the reported "profile and settings on one on each
      // other" overlap in the patient app.
      btn.style.cssText = 'position:fixed;bottom:86px;right:14px;z-index:99999;width:40px;height:40px;'
        + 'border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(15,23,41,.85);'
        + 'color:#e2e8f0;font-size:19px;line-height:1;opacity:.55;backdrop-filter:blur(4px);';
      btn.addEventListener('click', function () { Promise.resolve(showSettings()).catch(function () {}); });
      (document.body || document.documentElement).appendChild(btn);
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', injectUI);
    } else {
      setTimeout(injectUI, 0);
    }
  }

  // ── Update notice (native builds only) ──────────────────────────
  // This UI ships INSIDE the APK, so a new release needs a new APK — unlike
  // the web/desktop UI, which is served by the server and refreshes itself.
  // Ask the server for its version and, when it is newer than this build,
  // point the user at /dl/<apk> (the server proxies the newest GitHub
  // release asset). Android installs that APK over this one — same signing
  // key, higher versionCode — so nothing is uninstalled and nothing is lost.
  if (IS_NATIVE) {
    var APP_VERSION = '';
    try {
      var vm = document.querySelector('meta[name="veltruvia-app-version"]');
      if (vm) APP_VERSION = String(vm.getAttribute('content') || '').trim();
    } catch (e) {}
    // lab.html is the only Lab entry; anything else is the Patient portal.
    var ROLE = /lab/i.test(location.pathname || '') ? 'Lab' : 'Patient';
    var SEEN_KEY = 'veltruvia_update_dismissed';

    function semverNewer(a, b) {
      var pa = String(a || '').split('.'), pb = String(b || '').split('.');
      for (var i = 0; i < 3; i++) {
        var x = parseInt(pa[i], 10) || 0, y = parseInt(pb[i], 10) || 0;
        if (x !== y) return x > y;
      }
      return false;
    }

    function openApk(url) {
      try {
        var B = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser;
        if (B && B.open) { B.open({ url: url }); return; }
      } catch (e) {}
      // No Browser plugin in this shell: hand the link to the system browser.
      try { window.open(url, '_blank', 'noopener'); } catch (e) {}
    }

    function showUpdateBanner(latest) {
      if (document.getElementById('veltruvia-update-banner')) return;
      var url = state.base + '/dl/VELTRUVIA-' + ROLE + '.apk';
      var bar = document.createElement('div');
      bar.id = 'veltruvia-update-banner';
      bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99998;display:flex;gap:8px;'
        + 'align-items:center;padding:10px 12px;background:#132a52;color:#e2e8f0;'
        + 'font:13px system-ui,sans-serif;border-top:1px solid rgba(255,255,255,.18)';
      var msg = document.createElement('div');
      msg.style.cssText = 'flex:1;line-height:1.35';
      msg.textContent = 'Update available: ' + latest + ' (you have ' + APP_VERSION + ')';
      var later = document.createElement('button');
      later.textContent = 'Later';
      later.style.cssText = 'padding:7px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.3);'
        + 'background:transparent;color:#cbd5e1;font:inherit';
      later.addEventListener('click', function () {
        try { localStorage.setItem(SEEN_KEY, APP_VERSION + '>' + latest); } catch (e) {}
        bar.remove();
      });
      var go = document.createElement('button');
      go.textContent = 'Update';
      go.style.cssText = 'padding:7px 12px;border-radius:8px;border:0;background:#2f6fd0;color:#fff;font:600 13px system-ui';
      go.addEventListener('click', function () { openApk(url); });
      bar.appendChild(msg); bar.appendChild(later); bar.appendChild(go);
      (document.body || document.documentElement).appendChild(bar);
    }

    function checkForUpdate() {
      if (!state.base || !APP_VERSION) return;
      var seen = lsGet(SEEN_KEY) || '';
      fetch(state.base + '/health', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (h) {
          if (!h || !h.version) return;
          if (!semverNewer(h.version, APP_VERSION)) return;
          if (seen === APP_VERSION + '>' + h.version) return;
          showUpdateBanner(h.version);
        })
        .catch(function () {});
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { setTimeout(checkForUpdate, 4000); });
    } else {
      setTimeout(checkForUpdate, 4000);
    }
  }

  // Debug/visibility hook for the native shell and diagnostics.
  window.VeltruviaMobile = {
    get apiBase() { return state.base; },
    get hasToken() { return !!state.token; },
    setServerUrl: function (u) {
      state.base = normalizeBase(u);
      if (state.base) lsSet(URL_KEY, state.base);
      else { try { localStorage.removeItem(URL_KEY); } catch (e) {} }
      return state.base;
    },
  };
})();
