// ═══════════════════════════════════════════════════════════════════
// IMAGING GALLERY — the client for /api/images
//
// The imaging API (upload, gallery, bytes, delete) shipped without any screen
// reaching it. This page module closes that gap: patient picker, raw-body
// upload, thumbnail grid, full-size viewer and delete.
//
// Endpoints used (src/routes/images.js):
//   POST   /api/images/:mrn         raw bytes, x-filename / x-note headers
//   GET    /api/images?mrn=         gallery listing
//   GET    /api/images/:id/file     bytes (cookie-authenticated)
//   DELETE /api/images/:id          remove image + bytes
//
// NO SHARE UI. The Share button was removed on 2026-11-25: it minted a
// login-free bearer link, which the operator judged not worth the exposure.
// The server route still exists for API/admin use; this page must not mint
// such links. tests/imaging-ui.test.mjs enforces this.
//
// CSP note: no inline handlers — everything is wired through data-action,
// matching the rest of the app.
// ═══════════════════════════════════════════════════════════════════

const IMG = { mrn: '', images: [], total: 0, hasMore: false, lib: [], libTotal: 0, libHasMore: false };
const IMG_MAX_BYTES = 50 * 1024 * 1024;
const IMG_MAX_FILES = 200; // per upload batch — stays under the API rate limiter
const IMG_PAGE = 200;

function imgEl(id) { return document.getElementById(id); }

function imgMsg(text, ok) {
  const el = imgEl('img-msg');
  if (!el) return;
  el.textContent = text || '';
  el.style.color = ok ? 'var(--green)' : 'var(--red)';
}

/** Fill the patient picker from the same registry the rest of the app uses. */
function imgFillPatients() {
  const sel = imgEl('img-mrn');
  if (!sel) return;
  const current = sel.value;
  let pats = [];
  try { pats = (typeof getMyPatients === 'function' ? getMyPatients() : []).slice(); } catch { pats = []; }
  pats.sort((a, b) => String(a?.name || '').localeCompare(String(b?.name || '')));
  sel.innerHTML = '<option value="">— Select patient —</option>' + pats.map((p) =>
    `<option value="${escAttr(p.mrn)}">${esc(p.name || 'Unnamed')} · ${esc(p.mrn)}</option>`
  ).join('');
  if (current) sel.value = current;
}

/** Entry point called from showPanel('imaging'). */
function renderImagingPanel() {
  imgFillPatients();
  imgLoadGallery();
  imgLibLoadGallery();
}

/** Open the selected patient's record on the Imaging Reports tab. */
function imgOpenRecordImaging() {
  const sel = imgEl('img-mrn');
  const mrn = String(sel ? sel.value : '').toUpperCase();
  if (!mrn) { imgMsg('Select a patient first.', false); return; }
  if (typeof openRecord === 'function') {
    openRecord(mrn);
    // switch to the imaging reports tab once the record is built
    setTimeout(() => {
      const btn = document.querySelector('.rnav-item[data-action*="rt-imaging"]');
      if (btn && typeof showRTab === 'function') showRTab('rt-imaging', btn);
    }, 120);
  }
}

/** Render the selected patient's imaging reports (tumor baseline & progression). */
function imgRenderReports() {
  const box = imgEl('img-reports-list');
  if (!box) return;
  const sel = imgEl('img-mrn');
  const mrn = String(sel ? sel.value : '').toUpperCase();
  if (!mrn) {
    box.innerHTML = '<div class="empty-card">Select a patient to view imaging reports.</div>';
    return;
  }
  let p = null;
  try { p = LS.get('pat_' + mrn); } catch { p = null; }
  const reports = (p && Array.isArray(p.imaging)) ? p.imaging : [];
  if (!reports.length) {
    box.innerHTML = '<div class="empty-card">No imaging reports for ' + esc(mrn) + '. Open the patient record to add one.</div>';
    return;
  }
  const compColors = { 'Stable': 'var(--green)', 'Decreased enhancement': 'var(--green)', 'Increased enhancement': 'var(--red)', 'New lesion': 'var(--red)', 'Pseudo-progression likely': 'var(--orange)', 'Radiation necrosis likely': 'var(--orange)' };
  // Tumor baseline summary
  const baseline = reports[reports.length - 1];
  const latest = reports[0];
  const summary = '<div class="iv-c0a83f30">'
    + '<div class="stat-card iv-aae04031"><div class="stat-label">Reports</div><div class="stat-num blue">' + reports.length + '</div></div>'
    + '<div class="stat-card iv-aae04031"><div class="stat-label">Baseline</div><div class="iv-60e29d87">' + esc(baseline.date || '—') + ' · ' + esc(baseline.modality || '—') + '</div></div>'
    + '<div class="stat-card iv-aae04031"><div class="stat-label">Latest comparison</div><div class="iv-bd9318dd">' + esc(latest.compare || '—') + '</div></div>'
    + '</div>';
  const list = reports.map((r) => {
    const compCol = compColors[r.compare] || 'var(--text-muted)';
    return '<div class="info-card"><div class="iv-5c9f90eb"><strong>' + esc(r.date) + '</strong><span class="badge badge-blue">' + esc(r.modality) + '</span></div>'
      + (r.t1 ? '<div class="iv-c81ce4b2"><span class="iv-a98c9c70">T1+Gd:</span> <span class="iv-6cb285c6">' + esc(r.t1) + '</span></div>' : '')
      + (r.t2 ? '<div class="iv-c81ce4b2"><span class="iv-a98c9c70">T2/FLAIR:</span> <span class="iv-6cb285c6">' + esc(r.t2) + '</span></div>' : '')
      + (r.compare ? '<div class="iv-70179e30"><span class="iv-73e7884c">Comparison:</span> <span class="iv-bb1ed60b">' + esc(r.compare) + '</span></div>' : '')
      + (r.impression ? '<div class="iv-81a558ca">' + esc(r.impression) + '</div>' : '')
      + '</div>';
  }).join('');
  box.innerHTML = summary + list;
}

async function imgLoadGallery(more = false) {
  const box = imgEl('img-gallery');
  if (!box) return;
  const sel = imgEl('img-mrn');
  const mrn = String(sel ? sel.value : '').toUpperCase();
  IMG.mrn = mrn;
  if (!mrn) {
    IMG.images = [];
    IMG.total = 0;
    IMG.hasMore = false;
    box.innerHTML = '<div class="empty-card">Select a patient to view imaging studies.</div>';
    imgRenderReports();
    imgRenderTrend();
    return;
  }
  const offset = more ? IMG.images.length : 0;
  if (!more) {
    IMG.images = [];
    box.innerHTML = '<div class="empty-card">Loading images…</div>';
  }
  try {
    const data = await api(`/images?mrn=${encodeURIComponent(mrn)}&limit=${IMG_PAGE}&offset=${offset}`);
    const batch = Array.isArray(data?.images) ? data.images : [];
    IMG.images = more ? IMG.images.concat(batch) : batch;
    IMG.total = Number.isFinite(Number(data?.total)) ? Number(data.total) : IMG.images.length;
    IMG.hasMore = data?.hasMore === true;
    imgRenderGallery();
    imgRenderReports();
    imgRenderTrend();
  } catch (err) {
    box.innerHTML = `<div class="empty-card">Could not load images: ${esc(err.message || err)}</div>`;
    imgRenderTrend();
  }
}

/** Growth history: largest saved ruler mark (mm) per scan date, oldest first. */
function imgRenderTrend() {
  const box = imgEl('img-trend');
  if (!box) return;
  if (!IMG.mrn) { box.innerHTML = '<div class="empty-card">Select a patient to see saved measurements.</div>'; return; }
  const byDate = new Map();
  let pxOnly = 0;
  for (const im of IMG.images || []) {
    const list = Array.isArray(im.measurements) ? im.measurements : [];
    if (!list.length) continue;
    const raw = im.dicom?.studyDate || String(im.createdAt || '').slice(0, 10);
    const date = /^\d{8}$/.test(raw) ? `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}` : raw;
    for (const m of list) {
      if (m.unit !== 'mm') { pxOnly++; continue; }
      const cur = byDate.get(date) || { date, max: 0, count: 0 };
      cur.max = Math.max(cur.max, Number(m.mm) || 0);
      cur.count++;
      byDate.set(date, cur);
    }
  }
  const rows = [...byDate.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (!rows.length) {
    box.innerHTML = '<div class="empty-card">' + (pxOnly
      ? 'Saved marks are on images without pixel spacing, so they are in pixels, not mm.'
      : 'No saved ruler marks yet. Open a DICOM series, click 📏 Ruler, and click two points. Each mark saves to the scan.') + '</div>';
    return;
  }
  let chart = '';
  if (rows.length > 1) {
    const W = 300, H = 90, pad = 10;
    const max = Math.max(...rows.map((r) => r.max), 1);
    const pts = rows.map((r, i) => {
      const x = pad + (i * (W - pad * 2)) / (rows.length - 1);
      const y = H - pad - (r.max / max) * (H - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    chart = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="90" role="img" aria-label="Tumour size trend" class="iv-4847e45b">'
      + '<polyline fill="none" stroke="var(--blue)" stroke-width="2" points="' + pts + '"/></svg>';
  }
  box.innerHTML = chart + '<div class="iv-28e216c7">'
    + rows.map((r) => '<div class="iv-f817ecd8"><span>' + esc(r.date) + '</span><strong>' + esc(Number(r.max).toFixed(1)) + ' mm</strong></div>').join('')
    + '</div>';
}

function imgLoadMore() { imgLoadGallery(true); }

function imgRenderGallery() {
  const box = imgEl('img-gallery');
  if (!box) return;
  if (!IMG.images.length) {
    box.innerHTML = `<div class="empty-card">No images for ${esc(IMG.mrn)} yet. Upload one above.</div>`;
    return;
  }
  const more = IMG.hasMore
    ? `<div class="iv-f40341ed">
         <button class="btn btn-ghost btn-sm" data-action="imgLoadMore">Load more (${IMG.images.length} of ${IMG.total})</button>
       </div>`
    : '';
  box.innerHTML = '<div class="iv-35ca8e39">'
    + imgGroup(IMG.images).map(imgCard).join('') + '</div>' + more;
}

// ── DICOM series grouping ─────────────────────────────────────────
// A real MRI study is many single-slice .dcm files. The server stores one
// record per slice with its study/series UID and instance number, so the
// gallery collapses slices of one series into one card and the viewer loads
// them as a scrollable stack.
function imgDicomSeriesKey(im) {
  const d = im && im.dicom;
  return d && d.seriesInstanceUid ? `${d.studyInstanceUid || ''}|${d.seriesInstanceUid}` : null;
}

function imgSortSlices(list) {
  return list.slice().sort((a, b) => {
    const an = Number(a.dicom?.instanceNumber);
    const bn = Number(b.dicom?.instanceNumber);
    if (Number.isFinite(an) && Number.isFinite(bn) && an !== bn) return an - bn;
    return String(a.originalName || '').localeCompare(String(b.originalName || ''));
  });
}

/** Every loaded slice that belongs to the same DICOM series as `im`. */
function imgSeriesSlices(im) {
  const key = imgDicomSeriesKey(im);
  if (!key) return [im];
  const seen = new Map();
  for (const x of [...(IMG.images || []), ...(IMG.lib || [])]) {
    if (x && x.id && imgDicomSeriesKey(x) === key) seen.set(x.id, x);
  }
  if (!seen.has(im.id)) seen.set(im.id, im);
  return imgSortSlices([...seen.values()]);
}

/** Collapse a flat gallery list into cards: one per DICOM series, one per image. */
function imgGroup(list) {
  const groups = [];
  const byKey = new Map();
  for (const im of list || []) {
    const key = imgDicomSeriesKey(im);
    if (!key) { groups.push({ items: [im] }); continue; }
    let g = byKey.get(key);
    if (!g) { g = { items: [] }; byKey.set(key, g); groups.push(g); }
    g.items.push(im);
  }
  for (const g of groups) g.items = imgSortSlices(g.items);
  return groups;
}

function imgCard(g) {
  const items = Array.isArray(g?.items) ? g.items : [g];
  const im = items[0];
  const id = escAttr(im.id);
  const fileUrl = `/api/images/${encodeURIComponent(im.id)}/file`;
  const isDicom = im.mimeType === 'application/dicom';
  const sliceCount = items.length;
  const thumb = isDicom
    ? `<div data-action="imgOpenDicom:${id}" title="${sliceCount class="iv-6c04ea40"> 1 ? 'Open this series in the DICOM viewer' : 'Open in the DICOM viewer'}">易<span class="iv-78d033dd">${sliceCount > 1 ? `DICOM · ${sliceCount} slices` : 'DICOM · view'}</span></div>`
    : `<img src="${fileUrl}" alt="${escAttr(im.originalName || 'Imaging study')}" loading="lazy"
        
         data-action="imgView:${id}" class="iv-6af605e4">`;
  const shared = im.sharedUntil
    ? `<span class="iv-fc82d6de">shared until ${esc(formatDate(im.sharedUntil))}</span>`
    : '';
  const sizeText = sliceCount > 1
    ? `${sliceCount} slices · ${imgSize(items.reduce((sum, x) => sum + (Number(x.sizeBytes) || 0), 0))}`
    : imgSize(im.sizeBytes);
  const note = (sliceCount > 1 ? items.map((x) => x.note).find(Boolean) : im.note) || '';
  const modality = im.dicom?.modality ? ` · ${im.dicom.modality}` : '';
  const dims = im.width && im.height ? ` · ${im.width}×${im.height}` : '';
  const ps = Array.isArray(im.dicom?.pixelSpacing) ? ` · ${im.dicom.pixelSpacing[0]}×${im.dicom.pixelSpacing[1]} mm/px` : '';
  const marks = items.reduce((n, x) => n + (Array.isArray(x.measurements) ? x.measurements.length : 0), 0);
  const markText = marks ? ` · ${marks} mark${marks > 1 ? 's' : ''}` : '';
  return `
    <div class="card iv-a8108d34">
      ${thumb}
      <div title="${escAttr(im.originalName || '')}" class="iv-424cd8f4">${esc(im.originalName || 'Image')}</div>
      <div class="iv-08ee97c2">${esc(formatDateTime(im.createdAt))} · ${esc(sizeText)}${esc(modality)}${esc(dims)}${esc(ps)}${esc(markText)}</div>
      ${note ? `<div class="iv-627512f7">${esc(note)}</div>` : ''}
      ${shared}
      <div class="iv-82f929a3">
        ${isDicom ? `<button class="btn btn-primary btn-sm" data-action="imgOpenDicom:${id}">View${sliceCount > 1 ? ' series' : ''}</button>` : ''}
        <a class="btn btn-ghost btn-sm iv-80d654f9" href="${fileUrl}" target="_blank" rel="noopener">Open</a>
        <button class="btn btn-ghost btn-sm" data-action="${sliceCount > 1 ? 'imgDeleteSeries' : 'imgDelete'}:${id}" style="color:var(--red);">Delete${sliceCount > 1 ? ' series' : ''}</button>
      </div>
    </div>`;
}

function imgSize(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
  if (n >= 1024) return Math.round(n / 1024) + ' KB';
  return n + ' B';
}

/** POST one file as raw bytes (no multipart — mirrors the API). */
async function imgPostFile(url, file, note) {
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'x-filename': file.name,
      'x-note': note || '',
      'Content-Type': file.type || 'application/octet-stream',
    },
    body: file,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

/**
 * Upload several files one by one — a full DICOM study is many .dcm slices.
 * The server groups slices by DICOM series, so the gallery shows one card.
 */
async function imgUploadBatch({ files, url, note, setMsg }) {
  let list = Array.from(files || []);
  if (!list.length) return { ok: false, uploaded: 0, message: 'Choose an image file to upload.' };
  let skippedBatch = 0;
  if (list.length > IMG_MAX_FILES) {
    skippedBatch = list.length - IMG_MAX_FILES;
    list = list.slice(0, IMG_MAX_FILES);
  }
  const tooBig = list.filter((f) => f.size > IMG_MAX_BYTES);
  const okFiles = list.filter((f) => f.size <= IMG_MAX_BYTES);
  let uploaded = 0;
  const errors = [];
  for (let i = 0; i < okFiles.length; i++) {
    const f = okFiles[i];
    setMsg(okFiles.length > 1 ? `Uploading ${i + 1} of ${okFiles.length}: ${f.name}…` : 'Uploading…', true);
    try { await imgPostFile(url, f, note); uploaded++; }
    catch (err) { errors.push(f.name + ': ' + (err.message || err)); }
  }
  const parts = [];
  if (uploaded) parts.push(okFiles.length > 1 ? `Uploaded ${uploaded} files. DICOM slices of one series show as one card.` : 'Uploaded — bytes are SHA-256 verified on every read.');
  if (skippedBatch) parts.push(`${skippedBatch} files not sent (max ${IMG_MAX_FILES} per batch) — select the rest in a second batch.`);
  if (tooBig.length) parts.push(`${tooBig.length} skipped (larger than ${Math.round(IMG_MAX_BYTES / 1048576)} MB).`);
  if (errors.length) parts.push(`${errors.length} failed (${errors[0]}).`);
  return { ok: uploaded > 0 && !errors.length && !tooBig.length && !skippedBatch, uploaded, errors, message: parts.join(' ') || 'Nothing uploaded.' };
}

/** Upload the selected file(s) to a patient chart as raw bytes. */
async function imgUpload() {
  const sel = imgEl('img-mrn');
  const mrn = String(sel ? sel.value : '').toUpperCase();
  const fileInput = imgEl('img-file');
  if (!mrn) { imgMsg('Select a patient first.', false); return; }
  if (!fileInput?.files?.length) { imgMsg('Choose an image file to upload.', false); return; }
  const note = String(imgEl('img-note')?.value || '').replace(/[^\x20-\x7E]/g, '').slice(0, 300);
  const out = await imgUploadBatch({
    files: fileInput.files, url: '/api/images/' + encodeURIComponent(mrn), note,
    setMsg: (t, ok) => imgMsg(t, ok),
  });
  imgMsg(out.message, out.ok);
  if (out.uploaded) {
    if (fileInput) fileInput.value = '';
    const noteInput = imgEl('img-note');
    if (noteInput) noteInput.value = '';
    await imgLoadGallery();
  }
}

/** Full-size raster viewer (PNG/JPG/...) with wheel zoom and drag pan. */
const IMG_RASTER = { scale: 1, x: 0, y: 0, drag: null, bound: false };

function imgRasterApply() {
  const image = imgEl('img-viewer-img');
  if (!image) return;
  image.style.transform = `translate(${IMG_RASTER.x}px, ${IMG_RASTER.y}px) scale(${IMG_RASTER.scale})`;
  image.style.cursor = IMG_RASTER.scale > 1 ? 'grab' : 'zoom-in';
}

function imgRasterReset() {
  IMG_RASTER.scale = 1; IMG_RASTER.x = 0; IMG_RASTER.y = 0;
  imgRasterApply();
}

function imgRasterBind() {
  if (IMG_RASTER.bound) return;
  const image = imgEl('img-viewer-img');
  if (!image) return;
  IMG_RASTER.bound = true;
  image.style.touchAction = 'none';
  image.style.willChange = 'transform';
  image.addEventListener('wheel', (e) => {
    e.preventDefault();
    const next = Math.min(10, Math.max(1, IMG_RASTER.scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    if (next === 1) { IMG_RASTER.x = 0; IMG_RASTER.y = 0; }
    IMG_RASTER.scale = next;
    imgRasterApply();
  }, { passive: false });
  image.addEventListener('pointerdown', (e) => {
    if (IMG_RASTER.scale <= 1) return;
    e.preventDefault();
    IMG_RASTER.drag = { x: e.clientX, y: e.clientY, ox: IMG_RASTER.x, oy: IMG_RASTER.y };
    try { image.setPointerCapture(e.pointerId); } catch {}
  });
  image.addEventListener('pointermove', (e) => {
    if (!IMG_RASTER.drag) return;
    IMG_RASTER.x = IMG_RASTER.drag.ox + (e.clientX - IMG_RASTER.drag.x);
    IMG_RASTER.y = IMG_RASTER.drag.oy + (e.clientY - IMG_RASTER.drag.y);
    imgRasterApply();
  });
  const endDrag = () => { IMG_RASTER.drag = null; };
  image.addEventListener('pointerup', endDrag);
  image.addEventListener('pointercancel', endDrag);
  image.addEventListener('dblclick', imgRasterReset);
}

function imgView(id) {
  const im = IMG.images.find((i) => i.id === id) || IMG.lib.find((i) => i.id === id);
  if (im && im.mimeType === 'application/dicom') { imgOpenDicom(id); return; }
  const overlay = imgEl('img-viewer');
  const image = imgEl('img-viewer-img');
  const cap = imgEl('img-viewer-cap');
  if (!im || !overlay || !image) return;
  image.src = `/api/images/${encodeURIComponent(im.id)}/file`;
  image.alt = im.originalName || 'Imaging study';
  if (cap) cap.textContent = [im.originalName, formatDateTime(im.createdAt), im.note].filter(Boolean).join(' · ') + ' · wheel = zoom · drag = pan · double-click = reset';
  imgRasterBind();
  imgRasterReset();
  overlay.style.display = 'flex';
}

function imgCloseViewer() {
  const overlay = imgEl('img-viewer');
  if (overlay) overlay.style.display = 'none';
  const image = imgEl('img-viewer-img');
  if (image) image.src = '';
  imgRasterReset();
}

async function imgDelete(id) {
  if (!confirm('Delete this image permanently? The file and its metadata are removed.')) return;
  try {
    await api('/images/' + encodeURIComponent(id), { method: 'DELETE' });
    imgMsg('Image deleted.', true);
    await imgLoadGallery();
    await imgLibLoadGallery();
  } catch (err) {
    imgMsg('Delete failed: ' + (err.message || err), false);
  }
}

/** Delete every slice of one DICOM series (the card represents all slices). */
async function imgDeleteSeries(id) {
  const im = IMG.images.find((i) => i.id === id) || IMG.lib.find((i) => i.id === id);
  if (!im) return;
  const slices = imgSeriesSlices(im);
  if (!confirm(`Delete this DICOM series (${slices.length} slices) permanently? The files and metadata are removed.`)) return;
  let deleted = 0;
  let failed = 0;
  for (const s of slices) {
    try { await api('/images/' + encodeURIComponent(s.id), { method: 'DELETE' }); deleted++; }
    catch { failed++; }
  }
  if (failed) alert(`Deleted ${deleted} slices. ${failed} could not be deleted.`);
  await imgLoadGallery();
  await imgLibLoadGallery();
  if (typeof selectedMRN !== 'undefined' && selectedMRN && typeof rImgLoadGallery === 'function') {
    try { await rImgLoadGallery(); } catch {}
  }
}

// ═══════════════════════════════════════════════════════════════════
// DICOM VIEWER — Cornerstone3D (vendored, MIT)
//
// Loaded lazily on first DICOM open so the ~3 MB engine stays out of the
// initial page load. Bytes come from the authenticated /api/images/:id/file
// route (not the loader's own XHR) and are handed to Cornerstone as a File,
// so session cookies and the server's SHA-256 check are both preserved.
// ═══════════════════════════════════════════════════════════════════
const IMG_DCM = { cs: null, engine: null, vp: null, vpB: null, host: null, element: null, imageIds: [], sliceIds: [], index: 0, total: 0, ruler: null, open: null, compare: null, candidates: [], cache: null };

const DCM_HINT = 'drag = window/level · shift+drag = pan · wheel = zoom · Ruler = measure and save' + ' · Compare = side by side';

async function imgEnsureCornerstone() {
  if (IMG_DCM.cs) return IMG_DCM.cs;
  const cs = await import('/js/vendor/cornerstone/entry.js?v=2.6.8');
  if (typeof cs.setUseCPURendering === 'function') cs.setUseCPURendering(true);
  await cs.coreInit();
  cs.dicomImageLoader.init({ maxWebWorkers: 1 });
  IMG_DCM.cs = cs;
  return cs;
}

/** Download a DICOM series through the authenticated route (cached for this viewer session). */
async function imgDcmLoadSeries(cs, slices, setStatus, label) {
  const cache = IMG_DCM.cache || (IMG_DCM.cache = new Map());
  const imageIds = [];
  const loaded = [];
  for (let i = 0; i < slices.length; i++) {
    const s = slices[i];
    if (!s || s.mimeType !== 'application/dicom') continue;
    setStatus(`${label ? label + ' — ' : ''}downloading slice ${i + 1} of ${slices.length}…`);
    try {
      let entry = cache.get(s.id);
      if (!entry) {
        const res = await fetch(`/api/images/${encodeURIComponent(s.id)}/file`, { credentials: 'same-origin' });
        if (!res.ok) throw new Error(`download failed (HTTP ${res.status})`);
        const buf = await res.arrayBuffer();
        const file = new File([buf], s.originalName || 'study.dcm', { type: 'application/dicom' });
        entry = { imageId: cs.dicomImageLoader.wadouri.fileManager.add(file) };
        cache.set(s.id, entry);
      }
      imageIds.push(entry.imageId);
      loaded.push(s);
    } catch { /* skip a bad slice, keep the rest of the series */ }
  }
  return { imageIds, loaded };
}

/** Other DICOM series in the loaded gallery lists, for the compare picker. */
function imgDcmCompareCandidates() {
  const open = IMG_DCM.open;
  if (!open || !open.slices?.length) return [];
  const currentKey = imgDicomSeriesKey(open.slices[0]);
  const seen = new Map();
  for (const x of [...(IMG.images || []), ...(IMG.lib || [])]) {
    if (!x || x.mimeType !== 'application/dicom') continue;
    const key = imgDicomSeriesKey(x) || ('single:' + x.id);
    if (key === currentKey) continue;
    const g = seen.get(key) || { key, items: [] };
    g.items.push(x);
    seen.set(key, g);
  }
  return [...seen.values()].map((g) => {
    const items = imgSortSlices(g.items);
    const first = items[0];
    const date = first.dicom?.studyDate || String(first.createdAt || '').slice(0, 10);
    const label = [date, first.dicom?.modality || 'DICOM', `${items.length} slice${items.length > 1 ? 's' : ''}`, first.dicom?.studyDescription || first.note || '']
      .filter(Boolean).join(' · ').slice(0, 70);
    return { key: g.key, items, label };
  });
}

function imgDcmPrepareCompareUI() {
  const select = imgEl('img-dcm-compare-select');
  const btn = imgEl('img-dcm-compare-btn');
  if (!select || !btn) return;
  const cands = imgDcmCompareCandidates();
  IMG_DCM.candidates = cands;
  if (!cands.length) {
    select.style.display = 'none';
    btn.style.display = 'none';
    return;
  }
  select.innerHTML = cands.map((c, i) => `<option value="${i}">${esc(c.label)}</option>`).join('');
  select.style.display = '';
  btn.style.display = '';
  btn.textContent = '⇆ Compare';
  btn.style.background = ''; btn.style.color = ''; btn.style.borderColor = '';
}

function imgDcmTeardownView() {
  if (IMG_DCM.ruler?.svg) { try { IMG_DCM.ruler.svg.remove(); } catch {} }
  IMG_DCM.ruler = null;
  IMG_DCM.element = null;
  IMG_DCM.vp = null;
  IMG_DCM.vpB = null;
  if (IMG_DCM.engine) {
    try { IMG_DCM.engine.destroy(); } catch {}
  }
  IMG_DCM.engine = null;
}

/** (Re)build the Cornerstone view: one pane, or two panes when Compare is on. */
async function imgDcmBuildView() {
  const cs = IMG_DCM.cs;
  const host = IMG_DCM.host;
  const open = IMG_DCM.open;
  const status = imgEl('img-dcm-status');
  const setStatus = (t) => { if (status) status.textContent = t || ''; };
  if (!cs || !host || !open) return;

  const prevMarks = Array.isArray(IMG_DCM.ruler?.marks) ? IMG_DCM.ruler.marks.slice() : [];
  const prevActive = IMG_DCM.ruler?.active === true;

  imgDcmTeardownView();
  host.innerHTML = '';

  const comparing = IMG_DCM.compare;
  const mainIndex = Math.max(0, Math.min(IMG_DCM.index || 0, open.imageIds.length - 1));
  const specs = [{ key: 'A', imageIds: open.imageIds, slices: open.slices, index: mainIndex }];
  if (comparing) {
    const totalB = comparing.imageIds.length;
    const idxB = open.imageIds.length > 1 && totalB > 1
      ? Math.max(0, Math.min(totalB - 1, Math.round((mainIndex / (open.imageIds.length - 1)) * (totalB - 1))))
      : 0;
    specs.push({ key: 'B', imageIds: comparing.imageIds, slices: comparing.slices, index: idxB });
  }

  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:relative;width:100%;height:100%;display:flex;gap:4px;background:#000;';
  for (const sp of specs) {
    const pane = document.createElement('div');
    pane.style.cssText = 'position:relative;flex:1;min-width:0;height:100%;background:#000;';
    const el = document.createElement('div');
    el.style.cssText = 'width:100%;height:100%;outline:none;';
    el.tabIndex = 0;
    pane.appendChild(el);
    wrap.appendChild(pane);
    sp.pane = pane;
    sp.el = el;
  }
  host.style.position = 'relative';
  host.appendChild(wrap);

  const engine = new cs.RenderingEngine('VELTRUVIA_IMG_DCM');
  const vps = [];
  for (const sp of specs) {
    engine.enableElement({
      viewportId: 'VELTRUVIA_IMG_DCM_' + sp.key,
      type: cs.Enums.ViewportType.STACK,
      element: sp.el,
      defaultOptions: { background: [0, 0, 0] },
    });
    const vp = engine.getViewport('VELTRUVIA_IMG_DCM_' + sp.key);
    await vp.setStack(sp.imageIds, sp.index);
    vp.render();
    vps.push(vp);
    sp.vp = vp;
  }

  IMG_DCM.engine = engine;
  IMG_DCM.vp = vps[0];
  IMG_DCM.vpB = vps[1] || null;
  IMG_DCM.imageIds = specs[0].imageIds;
  IMG_DCM.element = specs[0].el;
  IMG_DCM.index = mainIndex;
  IMG_DCM.total = specs[0].imageIds.length;
  IMG_DCM.sliceIds = specs[0].slices.map((s) => s.id);

  imgDcmRulerInit(specs[0].pane, specs[0].slices);
  if (prevMarks.length) {
    const have = new Set(IMG_DCM.ruler.marks.map((m) => m.id));
    for (const m of prevMarks) if (!have.has(m.id)) IMG_DCM.ruler.marks.push(m);
  }
  if (prevActive) {
    IMG_DCM.ruler.active = true;
    const rbtn = imgEl('img-dcm-ruler-btn');
    if (rbtn) { rbtn.style.background = 'var(--blue)'; rbtn.style.color = '#fff'; rbtn.style.borderColor = 'var(--blue)'; }
  }
  imgDcmBindGestures(specs[0].el, vps[0]);
  if (specs[1]) imgDcmBindCompareGestures(specs[1].el, vps[1]);
  imgDcmUpdateSliceUI();
  imgDcmRulerRedraw();
  try { specs[0].el.focus(); } catch {}
}

async function imgOpenDicom(id) {
  const im = IMG.images.find((i) => i.id === id) || IMG.lib.find((i) => i.id === id);
  const overlay = imgEl('img-dcm-viewer');
  const host = imgEl('img-dcm-element');
  const status = imgEl('img-dcm-status');
  const title = imgEl('img-dcm-title');
  const download = imgEl('img-dcm-download');
  if (!im || !overlay || !host) return;

  // All slices of the same DICOM series, in instance order. A single file
  // (no series UID) still opens as a one-slice stack.
  const slices = imgSeriesSlices(im).filter((s) => s.mimeType === 'application/dicom');
  if (!slices.length) slices.push(im);
  const setStatus = (t) => { if (status) status.textContent = t || ''; };

  imgDcmDestroy();
  overlay.style.display = 'flex';
  host.innerHTML = '';
  IMG_DCM.host = host;
  IMG_DCM.cache = new Map();
  if (title) title.textContent = (im.originalName || 'DICOM study') + (slices.length > 1 ? ` · ${slices.length} slices` : '');
  if (download) download.href = `/api/images/${encodeURIComponent(im.id)}/file`;

  try {
    setStatus('loading viewer…');
    const cs = await imgEnsureCornerstone();
    const loaded = await imgDcmLoadSeries(cs, slices, setStatus);
    if (!loaded.imageIds.length) throw new Error('no slice could be downloaded');
    let start = loaded.loaded.findIndex((s) => s.id === im.id);
    if (start < 0) start = 0;
    IMG_DCM.open = { label: im.originalName || 'DICOM study', slices: loaded.loaded, imageIds: loaded.imageIds };
    IMG_DCM.index = start;
    IMG_DCM.compare = null;
    imgDcmPrepareCompareUI();
    await imgDcmBuildView();
    setStatus(DCM_HINT);
  } catch (err) {
    setStatus('Viewer failed: ' + (err.message || err) + ' — use Download instead.');
  }
}

/** Pick another series and show it beside the current one (linked view). */
async function imgDcmToggleCompare() {
  const cs = IMG_DCM.cs;
  const open = IMG_DCM.open;
  if (!cs || !open || !IMG_DCM.host) return;
  const status = imgEl('img-dcm-status');
  const setStatus = (t) => { if (status) status.textContent = t || ''; };
  const btn = imgEl('img-dcm-compare-btn');

  if (IMG_DCM.compare) {
    IMG_DCM.compare = null;
    if (btn) { btn.textContent = '⇆ Compare'; btn.style.background = ''; btn.style.color = ''; btn.style.borderColor = ''; }
    await imgDcmBuildView();
    setStatus(DCM_HINT);
    return;
  }

  const select = imgEl('img-dcm-compare-select');
  const cand = (IMG_DCM.candidates || [])[Number(select?.value) || 0];
  if (!cand) { setStatus('No other DICOM series to compare. Upload another series first.'); return; }
  try {
    setStatus('loading comparison series…');
    const loaded = await imgDcmLoadSeries(cs, cand.items, setStatus, 'Comparison');
    if (!loaded.imageIds.length) throw new Error('no slice could be downloaded');
    IMG_DCM.compare = { key: cand.key, label: cand.label, slices: loaded.loaded, imageIds: loaded.imageIds };
    await imgDcmBuildView();
    if (btn) { btn.textContent = '✕ Stop compare'; btn.style.background = 'var(--blue)'; btn.style.color = '#fff'; btn.style.borderColor = 'var(--blue)'; }
    setStatus(`Comparing: ${cand.label} — zoom, pan and slice are linked`);
  } catch (err) {
    IMG_DCM.compare = null;
    setStatus('Compare failed: ' + (err.message || err));
  }
}

function imgDcmDestroy() {
  imgDcmTeardownView();
  IMG_DCM.imageIds = [];
  IMG_DCM.sliceIds = [];
  IMG_DCM.index = 0;
  IMG_DCM.total = 0;
  IMG_DCM.open = null;
  IMG_DCM.compare = null;
  IMG_DCM.candidates = [];
  IMG_DCM.cache = null;
  const btn = imgEl('img-dcm-ruler-btn');
  if (btn) { btn.style.background = ''; btn.style.color = ''; btn.style.borderColor = ''; }
  const cbtn = imgEl('img-dcm-compare-btn');
  const csel = imgEl('img-dcm-compare-select');
  if (cbtn) { cbtn.style.display = 'none'; cbtn.textContent = '⇆ Compare'; cbtn.style.background = ''; cbtn.style.color = ''; cbtn.style.borderColor = ''; }
  if (csel) csel.style.display = 'none';
}

function imgDcmClose() {
  const overlay = imgEl('img-dcm-viewer');
  const host = imgEl('img-dcm-element');
  imgDcmDestroy();
  if (host) host.innerHTML = '';
  if (overlay) overlay.style.display = 'none';
  // Refresh cards + size history so newly saved ruler marks appear at once.
  if (typeof imgLoadGallery === 'function') { imgLoadGallery(); }
  if (typeof imgLibLoadGallery === 'function') { imgLibLoadGallery(); }
}

function imgDcmZoom(dir) {
  for (const vp of [IMG_DCM.vp, IMG_DCM.vpB]) {
    if (!vp) continue;
    try {
      const cam = vp.getCamera();
      vp.setCamera({ parallelScale: Math.max(0.05, cam.parallelScale * (dir < 0 ? 1.2 : 0.83)) });
      vp.render();
    } catch {}
  }
  imgDcmRulerRedraw();
}

function imgDcmReset() {
  for (const vp of [IMG_DCM.vp, IMG_DCM.vpB]) {
    if (!vp) continue;
    try { vp.resetCamera(); vp.render(); } catch {}
  }
  imgDcmRulerClear();
  imgDcmUpdateSliceUI();
}

function imgDcmUpdateSliceUI() {
  const total = IMG_DCM.total || 0;
  const idx = IMG_DCM.index || 0;
  const counter = imgEl('img-dcm-slice');
  const slider = imgEl('img-dcm-slider');
  const nav = imgEl('img-dcm-slice-nav');
  if (counter) counter.textContent = total ? `${idx + 1} / ${total}` : '';
  if (nav) nav.style.display = total > 1 ? 'flex' : 'none';
  if (slider) { slider.max = String(Math.max(0, total - 1)); slider.value = String(idx); }
}

/** Keep the compare stack on the same relative slice position. */
function imgDcmStepCompareIndex() {
  const vpB = IMG_DCM.vpB;
  const totalB = IMG_DCM.compare?.imageIds?.length || 0;
  if (!vpB || totalB < 1 || typeof vpB.setImageIdIndex !== 'function') return;
  const main = IMG_DCM.index || 0;
  const total = IMG_DCM.total || 1;
  const idxB = total > 1 ? Math.round((main / (total - 1)) * (totalB - 1)) : 0;
  try { vpB.setImageIdIndex(Math.max(0, Math.min(totalB - 1, idxB))); } catch {}
}

/** Move through the loaded DICOM series (delta = +1 next slice, -1 previous). */
function imgDcmStep(delta) {
  const vp = IMG_DCM.vp;
  const total = IMG_DCM.total || 0;
  if (!vp || total < 2) return;
  const next = Math.min(total - 1, Math.max(0, (IMG_DCM.index || 0) + Number(delta || 0)));
  if (next === IMG_DCM.index) return;
  try {
    if (typeof vp.setImageIdIndex === 'function') vp.setImageIdIndex(next);
    IMG_DCM.index = next;
    imgDcmStepCompareIndex();
    imgDcmRulerClear();
    vp.render();
    if (IMG_DCM.vpB) IMG_DCM.vpB.render();
    imgDcmUpdateSliceUI();
  } catch {}
}

/** Jump to slice number `n` (from the slice slider, zero-based). */
function imgDcmSlide(n) {
  const target = Number(n);
  if (!Number.isFinite(target)) return;
  imgDcmStep(target - (IMG_DCM.index || 0));
}

// ── Ruler tool with saved marks ────────────────────────────────────
// Two clicks place a line on the current slice and SAVE it to that slice's
// image record. Cornerstone world space is millimetres when the DICOM has
// Pixel Spacing (0028,0030); without spacing the length is in image pixels.
function imgDcmRulerInit(host, slices) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:5;overflow:visible;display:none;';
  host.style.position = 'relative';
  host.appendChild(svg);
  const hasSpacing = (slices || []).some((s) => Array.isArray(s.dicom?.pixelSpacing) && s.dicom.pixelSpacing.length >= 2);
  const marks = [];
  (slices || []).forEach((s, i) => {
    for (const m of Array.isArray(s.measurements) ? s.measurements : []) {
      if (!Array.isArray(m.points) || m.points.length < 2) continue;
      marks.push({ id: m.id, imageId: s.id, sliceIndex: i, start: m.points[0], end: m.points[1], mm: Number(m.mm) || 0, unit: m.unit || 'mm' });
    }
  });
  IMG_DCM.ruler = { active: false, pending: null, svg, unit: hasSpacing ? 'mm' : 'px', marks };
  const btn = imgEl('img-dcm-ruler-btn');
  if (btn) { btn.style.background = ''; btn.style.color = ''; btn.style.borderColor = ''; }
}

function imgDcmRulerRedraw() {
  const r = IMG_DCM.ruler;
  const vp = IMG_DCM.vp;
  if (!r || !vp) return;
  const sliceIndex = IMG_DCM.index || 0;
  const items = r.marks.filter((m) => m.sliceIndex === sliceIndex);
  if (r.pending) items.push({ start: r.pending.start, end: r.pending.end, unit: r.unit, pending: true });
  while (r.svg.firstChild) r.svg.removeChild(r.svg.firstChild);
  if (!items.length) { r.svg.style.display = 'none'; return; }
  r.svg.style.display = 'block';
  const ns = 'http://www.w3.org/2000/svg';
  const add = (tag, attrs) => {
    const e = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
    r.svg.appendChild(e);
    return e;
  };
  for (const it of items) {
    let p1 = null, p2 = null;
    try { p1 = vp.worldToCanvas(it.start); } catch {}
    if (!p1) continue;
    const color = it.pending ? '#f59e0b' : '#22d3ee';
    add('circle', { cx: p1[0], cy: p1[1], r: 4, fill: color, stroke: '#000', 'stroke-width': 1 });
    if (!it.end) continue;
    try { p2 = vp.worldToCanvas(it.end); } catch {}
    if (!p2) continue;
    add('line', { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stroke: color, 'stroke-width': 2, 'stroke-dasharray': '6 4' });
    add('circle', { cx: p2[0], cy: p2[1], r: 4, fill: color, stroke: '#000', 'stroke-width': 1 });
    const dist = Math.hypot(Number(it.end[0]) - Number(it.start[0]), Number(it.end[1]) - Number(it.start[1]));
    const value = it.mm != null ? Number(it.mm) : dist;
    add('text', { x: (p1[0] + p2[0]) / 2 + 8, y: (p1[1] + p2[1]) / 2 - 6, 'font-size': 12, 'font-weight': 700, fill: '#fff', stroke: '#000', 'stroke-width': 3, 'paint-order': 'stroke', 'font-family': 'system-ui, sans-serif' }).textContent = `${value.toFixed(1)} ${it.unit || r.unit}`;
  }
}

async function imgDcmRulerPoint(e) {
  const r = IMG_DCM.ruler;
  const vp = IMG_DCM.vp;
  const el = IMG_DCM.element;
  if (!r || !vp || !el) return;
  const rect = el.getBoundingClientRect();
  let world = null;
  try { world = vp.canvasToWorld([e.clientX - rect.left, e.clientY - rect.top]); } catch {}
  if (!world) return;
  const status = imgEl('img-dcm-status');
  if (!r.pending) { r.pending = { start: world, end: null }; imgDcmRulerRedraw(); return; }
  if (!r.pending.end) {
    r.pending.end = world;
    imgDcmRulerRedraw();
    const imageId = (IMG_DCM.sliceIds || [])[IMG_DCM.index || 0];
    const pending = r.pending;
    const dist = Math.hypot(Number(pending.end[0]) - Number(pending.start[0]), Number(pending.end[1]) - Number(pending.start[1]));
    const mm = Math.round(dist * 10) / 10;
    if (!imageId) return;
    if (status) status.textContent = 'Saving measurement…';
    try {
      const res = await fetch(`/api/images/${encodeURIComponent(imageId)}/measurements`, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ points: [pending.start, pending.end], mm, unit: r.unit }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      const saved = data.measurement;
      r.marks.push({ id: saved.id, imageId, sliceIndex: IMG_DCM.index || 0, start: saved.points[0], end: saved.points[1], mm: saved.mm, unit: saved.unit || r.unit });
      r.pending = null;
      imgDcmRulerRedraw();
      if (status) status.textContent = `Saved ${saved.mm} ${saved.unit || r.unit} on slice ${(IMG_DCM.index || 0) + 1}. Click Clear marks to delete it.`;
    } catch (err) {
      if (status) status.textContent = 'Could not save measurement: ' + (err.message || err) + ' — click again for a new mark.';
    }
    return;
  }
  r.pending = { start: world, end: null };
  imgDcmRulerRedraw();
}

function imgDcmRulerClear() {
  const r = IMG_DCM.ruler;
  if (!r) return;
  r.pending = null;
  imgDcmRulerRedraw();
}

/** Delete every SAVED mark on the current slice (asks first). */
async function imgDcmClearMeasurements() {
  const r = IMG_DCM.ruler;
  const sliceIndex = IMG_DCM.index || 0;
  if (!r) return;
  const here = r.marks.filter((m) => m.sliceIndex === sliceIndex);
  const status = imgEl('img-dcm-status');
  if (!here.length) {
    r.pending = null;
    imgDcmRulerRedraw();
    if (status) status.textContent = 'No saved marks on this slice.';
    return;
  }
  if (!confirm(`Delete ${here.length} saved mark${here.length > 1 ? 's' : ''} on this slice?`)) return;
  let removed = 0;
  for (const m of here) {
    try {
      await api('/images/' + encodeURIComponent(m.imageId) + '/measurements/' + encodeURIComponent(m.id), { method: 'DELETE' });
      removed++;
      r.marks = r.marks.filter((x) => x.id !== m.id);
    } catch {}
  }
  r.pending = null;
  imgDcmRulerRedraw();
  if (status) status.textContent = `Removed ${removed} of ${here.length} mark${here.length > 1 ? 's' : ''} on this slice.`;
}

function imgDcmToggleRuler() {
  const r = IMG_DCM.ruler;
  const vp = IMG_DCM.vp;
  if (!r || !vp) return;
  r.active = !r.active;
  const btn = imgEl('img-dcm-ruler-btn');
  if (btn) {
    btn.style.background = r.active ? 'var(--blue)' : '';
    btn.style.color = r.active ? '#fff' : '';
    btn.style.borderColor = r.active ? 'var(--blue)' : '';
  }
  const status = imgEl('img-dcm-status');
  if (status) {
    status.textContent = r.active
      ? `Ruler: click two points to measure and save (${r.unit}) · click Ruler again to stop`
      : 'drag = window/level · shift+drag = pan · wheel = zoom · Ruler = measure and save' + ((IMG_DCM.total || 0) > 1 ? ' · arrows = slice' : '');
  }
}

function imgDcmBindGestures(el, vp) {
  let drag = null;
  el.style.cursor = 'crosshair';

  el.addEventListener('pointerdown', (e) => {
    if (IMG_DCM.ruler?.active) {
      e.preventDefault();
      imgDcmRulerPoint(e);
      return;
    }
    el.setPointerCapture?.(e.pointerId);
    const rect = el.getBoundingClientRect();
    let world = null;
    try { world = vp.canvasToWorld([e.clientX - rect.left, e.clientY - rect.top]); } catch {}
    drag = {
      x: e.clientX,
      y: e.clientY,
      pan: e.shiftKey,
      cam: vp.getCamera(),
      voi: vp.getProperties().voiRange,
      world,
    };
    e.preventDefault();
  });

  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    try {
      if (drag.pan) {
        const rect = el.getBoundingClientRect();
        const now = vp.canvasToWorld([e.clientX - rect.left, e.clientY - rect.top]);
        if (drag.world && now) {
          const d = [now[0] - drag.world[0], now[1] - drag.world[1], now[2] - drag.world[2]];
          vp.setCamera({
            focalPoint: drag.cam.focalPoint.map((v, i) => v - d[i]),
            position: drag.cam.position.map((v, i) => v - d[i]),
          });
        }
      } else {
        const voi = drag.voi || { lower: 0, upper: 255 };
        const w0 = Math.max(1, voi.upper - voi.lower);
        const c0 = (voi.upper + voi.lower) / 2;
        const w = Math.max(1, w0 + dx * 4);
        const c = c0 + dy * 2;
        vp.setProperties({ voiRange: { lower: c - w / 2, upper: c + w / 2 } });
      }
      vp.render();
      if (drag.pan) imgDcmSyncCamera(vp, IMG_DCM.vpB);
      imgDcmRulerRedraw();
    } catch {}
  });

  el.addEventListener('pointerup', () => { drag = null; });
  el.addEventListener('pointercancel', () => { drag = null; });

  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    try {
      const cam = vp.getCamera();
      vp.setCamera({ parallelScale: Math.max(0.05, cam.parallelScale * (e.deltaY < 0 ? 0.9 : 1.1)) });
      vp.render();
      imgDcmSyncCamera(vp, IMG_DCM.vpB);
      imgDcmRulerRedraw();
    } catch {}
  }, { passive: false });

  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); imgDcmStep(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); imgDcmStep(-1); }
    else if (e.key === 'Home') { e.preventDefault(); imgDcmSlide(0); }
    else if (e.key === 'End') { e.preventDefault(); imgDcmSlide(Math.max(0, (IMG_DCM.total || 1) - 1)); }
  });
}

/** Mirror one viewport's camera to the other so zoom/pan stay linked. */
function imgDcmSyncCamera(fromVp, toVp) {
  if (!fromVp || !toVp) return;
  try {
    const cam = fromVp.getCamera();
    toVp.setCamera({
      focalPoint: cam.focalPoint.slice(),
      position: cam.position.slice(),
      parallelScale: cam.parallelScale,
      viewUp: cam.viewUp ? cam.viewUp.slice() : undefined,
    });
    toVp.render();
  } catch {}
}

/** Gestures for the right-hand (compare) pane: zoom and pan mirror the left pane. */
function imgDcmBindCompareGestures(el, vp) {
  let drag = null;
  el.style.cursor = 'crosshair';
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture?.(e.pointerId);
    const rect = el.getBoundingClientRect();
    let world = null;
    try { world = vp.canvasToWorld([e.clientX - rect.left, e.clientY - rect.top]); } catch {}
    drag = { x: e.clientX, y: e.clientY, pan: e.shiftKey, cam: vp.getCamera(), voi: vp.getProperties().voiRange, world };
    e.preventDefault();
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    try {
      if (drag.pan) {
        const rect = el.getBoundingClientRect();
        const now = vp.canvasToWorld([e.clientX - rect.left, e.clientY - rect.top]);
        if (drag.world && now) {
          const d = [now[0] - drag.world[0], now[1] - drag.world[1], now[2] - drag.world[2]];
          vp.setCamera({
            focalPoint: drag.cam.focalPoint.map((v, i) => v - d[i]),
            position: drag.cam.position.map((v, i) => v - d[i]),
          });
        }
        vp.render();
        imgDcmSyncCamera(vp, IMG_DCM.vp);
      } else {
        const voi = drag.voi || { lower: 0, upper: 255 };
        const w0 = Math.max(1, voi.upper - voi.lower);
        const c0 = (voi.upper + voi.lower) / 2;
        const w = Math.max(1, w0 + dx * 4);
        const c = c0 + dy * 2;
        vp.setProperties({ voiRange: { lower: c - w / 2, upper: c + w / 2 } });
        vp.render();
      }
    } catch {}
  });
  el.addEventListener('pointerup', () => { drag = null; });
  el.addEventListener('pointercancel', () => { drag = null; });
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    try {
      const cam = vp.getCamera();
      vp.setCamera({ parallelScale: Math.max(0.05, cam.parallelScale * (e.deltaY < 0 ? 0.9 : 1.1)) });
      vp.render();
      imgDcmSyncCamera(vp, IMG_DCM.vp);
    } catch {}
  }, { passive: false });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); imgDcmStep(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); imgDcmStep(-1); }
    else if (e.key === 'Home') { e.preventDefault(); imgDcmSlide(0); }
    else if (e.key === 'End') { e.preventDefault(); imgDcmSlide(Math.max(0, (IMG_DCM.total || 1) - 1)); }
  });
}

// ═══════════════════════════════════════════════════════════════════
// REFERENCE MRI LIBRARY — shared studies that belong to no patient chart.
// Same bytes store, SHA-256 check and viewers as patient scans; the server
// routes are POST/GET /api/images/library and GET/DELETE /api/images/:id.
// ═══════════════════════════════════════════════════════════════════
function imgLibEl(id) { return document.getElementById(id); }

function imgLibMsg(text, ok) {
  const el = imgLibEl('img-lib-msg');
  if (!el) return;
  el.textContent = text || '';
  el.style.color = ok ? 'var(--green)' : 'var(--red)';
}

async function imgLibLoadGallery(more = false) {
  const box = imgLibEl('img-lib-gallery');
  if (!box) return;
  const offset = more ? IMG.lib.length : 0;
  if (!more) {
    IMG.lib = [];
    box.innerHTML = '<div class="empty-card">Loading reference library…</div>';
  }
  try {
    const data = await api(`/images/library?limit=${IMG_PAGE}&offset=${offset}`);
    const batch = Array.isArray(data?.images) ? data.images : [];
    IMG.lib = more ? IMG.lib.concat(batch) : batch;
    IMG.libTotal = Number.isFinite(Number(data?.total)) ? Number(data.total) : IMG.lib.length;
    IMG.libHasMore = data?.hasMore === true;
    imgLibRenderGallery();
  } catch (err) {
    box.innerHTML = `<div class="empty-card">Could not load the reference library: ${esc(err.message || err)}</div>`;
  }
}

function imgLibLoadMore() { imgLibLoadGallery(true); }

function imgLibRenderGallery() {
  const box = imgLibEl('img-lib-gallery');
  if (!box) return;
  if (!IMG.lib.length) {
    box.innerHTML = '<div class="empty-card">No reference MRIs yet. Add openly licensed teaching studies above.</div>';
    return;
  }
  const more = IMG.libHasMore
    ? `<div class="iv-f40341ed">
         <button class="btn btn-ghost btn-sm" data-action="imgLibLoadMore">Load more (${IMG.lib.length} of ${IMG.libTotal})</button>
       </div>`
    : '';
  box.innerHTML = '<div class="iv-35ca8e39">'
    + imgGroup(IMG.lib).map(imgCard).join('') + '</div>' + more;
}

async function imgLibUpload() {
  const fileInput = imgLibEl('img-lib-file');
  if (!fileInput?.files?.length) { imgLibMsg('Choose an image file to add to the library.', false); return; }
  const note = String(imgLibEl('img-lib-note')?.value || '').replace(/[^\x20-\x7E]/g, '').slice(0, 300);
  const out = await imgUploadBatch({
    files: fileInput.files, url: '/api/images/library', note,
    setMsg: (t, ok) => imgLibMsg(t, ok),
  });
  imgLibMsg(out.message, out.ok);
  if (out.uploaded) {
    if (fileInput) fileInput.value = '';
    const noteInput = imgLibEl('img-lib-note');
    if (noteInput) noteInput.value = '';
    await imgLibLoadGallery();
  }
}

// ═══════════════════════════════════════════════════════════════════
// RECORD-CONTEXT GALLERY — same /api/images endpoints, rendered inside the
// patient record's Imaging tab so scans and reports live in one place.
// Reuses the shared DICOM viewer modal and IMG state.
// ═══════════════════════════════════════════════════════════════════
function rImgEl(id) { return document.getElementById(id); }
function rImgMsg(text, ok) {
  const el = rImgEl('r-img-msg');
  if (!el) return;
  el.textContent = text || '';
  el.style.color = ok ? 'var(--green)' : 'var(--red)';
}
async function rImgLoadGallery() {
  const box = rImgEl('r-img-gallery');
  if (!box) return;
  const mrn = String(selectedMRN || '').toUpperCase();
  if (!mrn) { box.innerHTML = '<div class="empty-card">Open a patient record first.</div>'; return; }
  IMG.mrn = mrn;
  box.innerHTML = '<div class="empty-card">Loading scans…</div>';
  try {
    const data = await api('/images?mrn=' + encodeURIComponent(mrn) + '&limit=200&offset=0');
    const batch = Array.isArray(data?.images) ? data.images : [];
    IMG.images = batch;
    IMG.total = Number.isFinite(Number(data?.total)) ? Number(data.total) : batch.length;
    IMG.hasMore = data?.hasMore === true;
    if (!batch.length) { box.innerHTML = '<div class="empty-card">No scans yet. Upload one above.</div>'; return; }
    box.innerHTML = '<div class="iv-15f15936">'
      + imgGroup(batch).map((g) => {
          const items = Array.isArray(g?.items) ? g.items : [g];
          const im = items[0];
          const id = escAttr(im.id);
          const fileUrl = '/api/images/' + encodeURIComponent(im.id) + '/file';
          const isDicom = im.mimeType === 'application/dicom';
          const sliceCount = items.length;
          const thumb = isDicom
            ? '<div data-action="rImgOpenDicom:' + id + '" class="iv-d1366f9b">易<span class="iv-78d033dd">' + (sliceCount > 1 ? 'DICOM · ' + sliceCount + ' slices' : 'DICOM · view') + '</span></div>'
            : '<img src="' + fileUrl + '" alt="' + escAttr(im.originalName || 'Imaging study') + '" loading="lazy" data-action="rImgView:' + id + '" class="iv-e55b2298">';
          const note = (sliceCount > 1 ? items.map((x) => x.note).find(Boolean) : im.note) || '';
          return '<div class="card iv-08e86641">'
            + thumb
            + '<div title="' + escAttr(im.originalName || '') + '" class="iv-179d26da">' + esc(im.originalName || 'Image') + '</div>'
            + '<div class="iv-78d033dd">' + esc(formatDateTime(im.createdAt)) + (sliceCount > 1 ? ' · ' + sliceCount + ' slices' : '') + '</div>'
            + (note ? '<div class="iv-c0ce76ab">' + esc(note) + '</div>' : '')
            + '<div class="iv-e239a1f1">'
            + (isDicom ? '<button class="btn btn-primary btn-sm" data-action="rImgOpenDicom:' + id + '">View' + (sliceCount > 1 ? ' series' : '') + '</button>' : '')
            + '<a class="btn btn-ghost btn-sm iv-80d654f9" href="' + fileUrl + '" target="_blank" rel="noopener">Open</a>'
            + '<button class="btn btn-ghost btn-sm" data-action="' + (sliceCount > 1 ? 'imgDeleteSeries' : 'rImgDelete') + ':' + id + '" style="color:var(--red);">Delete' + (sliceCount > 1 ? ' series' : '') + '</button>'
            + '</div></div>';
        }).join('') + '</div>';
  } catch (err) {
    box.innerHTML = '<div class="empty-card">Could not load scans: ' + esc(err.message || err) + '</div>';
  }
}
async function rImgUpload() {
  const fileInput = rImgEl('r-img-file');
  const mrn = String(selectedMRN || '').toUpperCase();
  if (!mrn) { rImgMsg('Open a patient record first.', false); return; }
  if (!fileInput?.files?.length) { rImgMsg('Choose an image file to upload.', false); return; }
  const note = String(rImgEl('r-img-note')?.value || '').replace(/[^\x20-\x7E]/g, '').slice(0, 300);
  const out = await imgUploadBatch({
    files: fileInput.files, url: '/api/images/' + encodeURIComponent(mrn), note,
    setMsg: (t, ok) => rImgMsg(t, ok),
  });
  rImgMsg(out.message, out.ok);
  if (out.uploaded) {
    if (fileInput) fileInput.value = '';
    const ni = rImgEl('r-img-note'); if (ni) ni.value = '';
    await rImgLoadGallery();
  }
}
function rImgView(id) {
  const im = IMG.images.find((i) => i.id === id);
  if (im && im.mimeType === 'application/dicom') { rImgOpenDicom(id); return; }
  const overlay = document.getElementById('img-viewer');
  const image = document.getElementById('img-viewer-img');
  const cap = document.getElementById('img-viewer-cap');
  if (!im || !overlay || !image) return;
  image.src = '/api/images/' + encodeURIComponent(im.id) + '/file';
  image.alt = im.originalName || 'Imaging study';
  if (cap) cap.textContent = [im.originalName, (typeof formatDateTime === 'function' ? formatDateTime(im.createdAt) : im.createdAt), im.note].filter(Boolean).join(' · ');
  overlay.style.display = 'flex';
}
function rImgOpenDicom(id) {
  const im = IMG.images.find((i) => i.id === id);
  if (!im) return;
  // delegate to the existing DICOM opener by temporarily ensuring IMG has it
  if (typeof imgOpenDicom === 'function') { imgOpenDicom(id); }
}
async function rImgDelete(id) {
  if (!confirm('Delete this image permanently? The file and its metadata are removed.')) return;
  try {
    await api('/images/' + encodeURIComponent(id), { method: 'DELETE' });
    rImgMsg('Image deleted.', true);
    await rImgLoadGallery();
  } catch (err) {
    rImgMsg('Delete failed: ' + (err.message || err), false);
  }
}
