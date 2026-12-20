
// ── Global Error Boundary ──
window.onerror=function(msg,src,line,col,err){console.error("[VELTRUVIA Error]",{msg,src,line,col,err});return false;};
window.addEventListener("unhandledrejection",function(e){console.error("[VELTRUVIA Unhandled Promise]",e.reason);});
// ── 1. EMERGENCY SOS BUTTON ──
async function sendSOS(){
  if(!currentPat)return;
  if(!await AppDialog.confirm('🚨 Send EMERGENCY alert to your doctor with current vitals?',{danger:true}))return;
  const key='msgs_'+_docId+'_'+currentPat.mrn;
  const msgs=LS.get(key)||[];
  const vitals=`[EMERGENCY SOS] Patient: ${currentPat.name} (MRN: ${currentPat.mrn})\n` +
    `Timestamp: ${new Date().toLocaleString()}\n` +
    `Diagnosis: ${currentPat.diag||'—'}\n` +
    `Phase: ${currentPat.phase||'—'}`;
  const entry={role:'patient',text:vitals,timestamp:Date.now(),urgent:true};
  msgs.push(entry);
  LS.set(key,msgs);
  // Save locally (offline-safe), then attempt server delivery — and tell the
  // truth about which happened. An SOS the doctor never receives is a safety
  // failure, so the message must never claim success it did not earn.
  let delivered=false;
  try{
    await api('/sync/send-message',{method:'POST',body:JSON.stringify({mrn:currentPat.mrn,docId:_docId,role:'patient',text:vitals,urgent:true})});
    delivered=true;
  }catch(e){console.warn('[sos] server delivery failed:',e.message)}
  if(delivered){
    AppDialog.alert('🚨 Emergency alert DELIVERED to your doctor.\n\nIf this is a life-threatening emergency, call your local emergency number now.');
  }else{
    const retry=await AppDialog.confirm('⚠️ NOT delivered — no connection to the server.\n\nThe alert is saved on this phone and will stay here. Do you want to try sending again?',{okLabel:'Retry now',cancelLabel:'Close'});
    if(retry)sendSOS._retry(entry,key);
  }
}
// Retry helper: attempt delivery of an already-saved alert.
sendSOS._retry=async function(entry,key){
  try{
    await api('/sync/send-message',{method:'POST',body:JSON.stringify({mrn:currentPat.mrn,docId:_docId,role:'patient',text:entry.text,urgent:true})});
    AppDialog.alert('🚨 Emergency alert DELIVERED on retry.');
  }catch(e){
    AppDialog.alert('⚠️ Still no connection. The alert remains saved on this phone — please call your doctor or emergency services directly.');
  }
};
// Add SOS button to profile screen
const _origRenderProfile=window.renderProfile;
window.renderProfile=function(){
  if(_origRenderProfile)_origRenderProfile();
  const el=document.getElementById('profile-content');
  if(!el)return;
  const sosBtn=document.createElement('div');
  sosBtn.style.cssText='background:rgba(239,68,68,.08);border:2px solid rgba(239,68,68,.3);border-radius:14px;padding:16px;margin-top:12px;text-align:center;cursor:pointer;';
  sosBtn.onclick=sendSOS;
  sosBtn.innerHTML='<div class="iv-22f7bf78">🚨</div><div class="iv-71556f4a">EMERGENCY SOS</div><div class="iv-7491483f">Tap to alert your doctor with vitals</div>';
  el.appendChild(sosBtn);
};

// ── 2. SYMPTOM TREND GRAPHS ──
function renderSymptomTrends(){
  if(!currentPat)return;
  const mrn=currentPat.mrn;
  const days=30;
  const now=new Date();
  const data=[];
  for(let d=days-1;d>=0;d--){
    const ds=new Date(now-d*86400000).toISOString().slice(0,10);
    const log=LS.get('log_'+mrn+'_'+ds);
    data.push({date:ds,cognitive:log?.cognitive||null,mood:log?.mood||null,headache:log?.headache||null,fatigue:log?.fatigue||null});
  }
  const hasData=data.some(d=>d.cognitive!==null);
  if(!hasData)return '';
  // SVG chart
  const W=340,H=120,PAD=20;
  const metrics=[{key:'cognitive',label:'🧠 Cognition',color:'#3b82f6'},{key:'mood',label:'😊 Mood',color:'#10b981'},{key:'headache',label:'🤕 Headache',color:'#ef4444'},{key:'fatigue',label:'😴 Fatigue',color:'#f59e0b'}];
  let svg=`<svg width="100%" viewBox="0 0 ${W} ${H}" class="iv-5b89f6c9">`;
  // Grid lines
  for(let y=0;y<=10;y+=5){const py=H-PAD-(y/10)*(H-2*PAD);svg+=`<line x1="${PAD}" y1="${py}" x2="${W-PAD}" y2="${py}" stroke="rgba(255,255,255,.08)" stroke-width="0.5"/><text x="${PAD-4}" y="${py+3}" fill="#6b7280" font-size="8" text-anchor="end">${y}</text>`;}
  // Lines
  metrics.forEach(m=>{
    const points=data.filter(d=>d[m.key]!==null).map((d,i)=>{const xi=PAD+(data.indexOf(d)/(data.length-1))*(W-2*PAD);const yi=H-PAD-(d[m.key]/10)*(H-2*PAD);return xi+','+yi});
    if(points.length>1)svg+=`<polyline points="${points.join(' ')}" fill="none" stroke="${m.color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>`;
    // Dots
    data.filter(d=>d[m.key]!==null).forEach((d,i)=>{const xi=PAD+(data.indexOf(d)/(data.length-1))*(W-2*PAD);const yi=H-PAD-(d[m.key]/10)*(H-2*PAD);svg+=`<circle cx="${xi}" cy="${yi}" r="2.5" fill="${m.color}"/>`;});
  });
  svg+='</svg>';
  return `<div class="info-card"><div class="info-card-title">📈 Symptom Trends (30 days)</div>${svg}<div class="iv-b620af68">${metrics.map(m=>`<span class="${m.color==='#3b82f6'?'iv-14a59c66':m.color==='#10b981'?'iv-acd97a46':m.color==='#ef4444'?'iv-b0eb59c1':'iv-6a6a237e'}">${m.label}</span>`).join('')}</div></div>`;
}
// Inject trends into symptom screen
const _origCalNav=window.calNav;
window.calNav=function(dir){if(_origCalNav)_origCalNav(dir);injectTrends();};
function injectTrends(){
  const screen=document.getElementById('screen-symptoms');
  if(!screen||!currentPat)return;
  let existing=screen.querySelector('.trends-injected');
  if(existing)existing.remove();
  const html=renderSymptomTrends();
  if(!html)return;
  const div=document.createElement('div');div.className='trends-injected';div.innerHTML=html;
  const calGrid=screen.querySelector('.cal-grid7');
  if(calGrid&&calGrid.nextSibling)calGrid.parentNode.insertBefore(div,calGrid.nextSibling.nextSibling);
  else screen.appendChild(div);
}

// ── 3. MEDICATION REMINDERS ──
function renderMedReminders(){
  if(!currentPat)return;
  const p=LS.get('pat_'+currentPat.mrn);if(!p)return;
  const am=(p.meds||[]).filter(m=>m.status==='Active');
  if(!am.length)return '';
  let html='<div class="info-card"><div class="info-card-title">💊 Medication Schedule</div>';
  const freqMap={'OD':'Once daily','BID':'Twice daily','TID':'Three times daily','Weekly':'Weekly','Monthly':'Monthly','PRN':'As needed'};
  am.forEach(m=>{
    const times=m.freq==='BID'?['8:00 AM','8:00 PM']:m.freq==='TID'?['8:00 AM','2:00 PM','8:00 PM']:m.freq==='Weekly'?['Monday']:['8:00 AM'];
    html+=`<div class="iv-e985d927">
      <div class="iv-97445a8d"><div class="iv-160b0675">${esc(m.name)}</div><div class="iv-7491483f">${esc(m.dose)} · ${m.route||''} · ${freqMap[m.freq]||m.freq}</div></div>
      <div class="iv-bced9436">${times.join(', ')}</div>
    </div>`;
  });
  html+='</div>';
  return html;
}
// Inject med reminders into symptom screen after trends
const _origInjectTrends=window.injectTrends;
window.injectTrends=function(){
  if(_origInjectTrends)_origInjectTrends();
  const screen=document.getElementById('screen-symptoms');
  if(!screen||!currentPat)return;
  let existing=screen.querySelector('.medrem-injected');
  if(existing)existing.remove();
  const html=renderMedReminders();
  if(!html)return;
  const div=document.createElement('div');div.className='medrem-injected';div.innerHTML=html;
  const trendsDiv=screen.querySelector('.trends-injected');
  if(trendsDiv&&trendsDiv.nextSibling)trendsDiv.parentNode.insertBefore(div,trendsDiv.nextSibling);
  else{const calGrid=screen.querySelector('.cal-grid7');if(calGrid&&calGrid.nextSibling)calGrid.parentNode.insertBefore(div,calGrid.nextSibling.nextSibling);else screen.appendChild(div);}
};

// ── 4. APPOINTMENT CALENDAR SYNC (ICS EXPORT) ──
function exportApptICS(){
  if(!currentPat)return;
  const mrn=currentPat.mrn;
  const appts=(LS.get('appts_'+mrn)||[]).filter(a=>a.date>=new Date().toISOString().slice(0,10));
  if(!appts.length){AppDialog.alert('No upcoming appointments to export.');return;}
  let ics='BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//VELTRUVIA//EN\nCALSCALE:GREGORIAN\n';
  appts.forEach(a=>{
    const dt=(a.date||'').replace(/-/g,'')+(a.time?a.time.replace(':','')+'00':'T090000');
    ics+=`BEGIN:VEVENT\nDTSTART:${dt}\nDTEND:${dt}\nSUMMARY:VELTRUVIA - ${a.type||'Follow-up'}\nDESCRIPTION:Patient: ${currentPat.name} (MRN: ${mrn})\nLOCATION:${a.notes||'Clinic'}\nEND:VEVENT\n`;
  });
  ics+='END:VCALENDAR';
  const blob=new Blob([ics],{type:'text/calendar'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=url;link.download='VELTRUVIA_Appointments.ics';link.click();
  URL.revokeObjectURL(url);
  AppDialog.alert('📅 Calendar file downloaded! Import into Google Calendar or Apple Calendar.');
}
// Add export button to visits screen
const _origRenderVisits=window.renderVisits;
window.renderVisits=function(){if(_origRenderVisits)_origRenderVisits();
  const screen=document.getElementById('screen-visits');
  if(!screen)return;
  let existing=screen.querySelector('.ics-export-btn');
  if(existing)return;
  const btn=document.createElement('button');btn.className='ics-export-btn big-btn nav-btn-style';btn.style.cssText='margin-top:8px;font-size:12px;';btn.textContent='📅 Export to Calendar (ICS)';btn.onclick=exportApptICS;
  const addBtn=screen.querySelector('.big-btn.nav-btn-style');
  if(addBtn)addBtn.parentNode.insertBefore(btn,addBtn.nextSibling);
};

// ── 5. MEDICATION LIST WITH REFILL REMINDERS ──
function renderMedRefillTrack(){
  if(!currentPat)return '';
  const p=LS.get('pat_'+currentPat.mrn);if(!p)return '';
  const am=(p.meds||[]).filter(m=>m.status==='Active');
  if(!am.length)return '';
  let html='<div class="info-card"><div class="info-card-title">💊 Medication Inventory</div>';
  html+='<div class="iv-8494ee64">Track supply and get refill reminders.</div>';
  am.forEach((m,i)=>{
    const inv=LS.get('inv_'+currentPat.mrn+'_'+i)||{supply:30,lastRefill:''};
    const daysLeft=inv.supply||0;
    const refillBy=daysLeft<=7?'var(--red)':daysLeft<=14?'var(--orange)':'var(--green)';
    html+=`<div class="iv-e985d927">
      <div class="iv-97445a8d"><div class="iv-160b0675">${esc(m.name)}</div><div class="iv-7491483f">${esc(m.dose)} · ${m.freq||''}</div></div>
      <div class="iv-54c2afb7">
        <div class="${daysLeft<=7?'iv-19d30fd7':daysLeft<=14?'iv-3541f54d':'iv-f99362e1'}">${daysLeft}</div>
        <div class="iv-d44e6a75">days left</div>
      </div>
      <button data-action="adjustSupply:${i},-1" class="iv-e34b743d">−</button>
      <button data-action="adjustSupply:${i},1" class="iv-e34b743d">+</button>
    </div>`;
  });
  html+='</div>';
  return html;
}
function adjustSupply(medIdx,delta){
  if(!currentPat)return;
  const key='inv_'+currentPat.mrn+'_'+medIdx;
  const inv=LS.get(key)||{supply:30};
  inv.supply=Math.max(0,(inv.supply||0)+delta);
  inv.lastRefill=new Date().toISOString();
  LS.set(key,inv);
  renderProfile();
}

// ── 6. PHOTO UPLOAD FOR SYMPTOM LOGS ──
function addPhotoToLog(){
  const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.capture='environment';
  inp.onchange=function(){
    const file=this.files[0];if(!file)return;
    const reader=new FileReader();
    reader.onload=function(){
      const photos=LS.get('photos_'+currentPat.mrn)||[];
      photos.push({data:reader.result,name:file.name,date:new Date().toISOString().slice(0,10),ts:Date.now()});
      // Keep only last 20 photos to manage localStorage
      if(photos.length>20)photos.splice(0,photos.length-20);
      LS.set('photos_'+currentPat.mrn,photos);
      AppDialog.alert('📷 Photo saved on this phone and attached to today\'s log.\n\nNote: photos stay on this device — show them to your doctor at your next visit.');
    };
    reader.readAsDataURL(file);
  };
  inp.click();
}
// Add photo button to log sheet
const _origOpenSheet=window.openSheet;
window.openSheet=function(id){
  if(_origOpenSheet)_origOpenSheet(id);
  if(id==='log-sheet'&&!document.getElementById('log-photo-btn')){
    const form=document.getElementById('log-form-content');
    if(!form)return;
    const btn=document.createElement('button');
    btn.id='log-photo-btn';
    btn.className='big-btn';
    btn.style.cssText='background:linear-gradient(135deg,#6d28d9,#7c3aed);color:#fff;margin-top:8px;';
    btn.textContent='📷 Add Photo (Wound/Side Effect)';
    btn.onclick=addPhotoToLog;
    form.appendChild(btn);
  }
};

// ── 7. BATCH CSV UPLOAD FOR LAB RESULTS ──
let _batchCSVData = [];
function previewBatchCSV(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const text = e.target.result;
    const lines = text.split('\n').filter(l => l.trim());
    if (lines.length < 2) { AppDialog.alert('CSV must have a header row and at least one data row.'); return; }
    const header = lines[0].toLowerCase();
    const hasHeader = header.includes('mrn') || header.includes('test') || header.includes('result');
    const startIdx = hasHeader ? 1 : 0;
    const cols = lines[0].split(',').map(c => c.trim().toLowerCase());
    // Find column indices
    const mrnIdx = cols.findIndex(c => c === 'mrn' || c === 'patient_mrn' || c === 'patient');
    const testIdx = cols.findIndex(c => c === 'test' || c === 'test_name' || c === 'name');
    const dateIdx = cols.findIndex(c => c === 'date' || c === 'test_date');
    const resIdx = cols.findIndex(c => c === 'result' || c === 'results' || c === 'value');
    const notesIdx = cols.findIndex(c => c === 'notes' || c === 'comment' || c === 'comments');
    _batchCSVData = [];
    for (let i = startIdx; i < lines.length; i++) {
      const parts = lines[i].split(',').map(p => p.trim());
      if (parts.length < 2) continue;
      _batchCSVData.push({
        mrn: mrnIdx >= 0 ? parts[mrnIdx] : (currentLab ? '' : ''),
        test: testIdx >= 0 ? parts[testIdx] : parts[0] || '',
        date: dateIdx >= 0 ? parts[dateIdx] : new Date().toISOString().slice(0, 10),
        results: resIdx >= 0 ? parts[resIdx] : parts[1] || '',
        notes: notesIdx >= 0 ? parts[notesIdx] : ''
      });
    }
    if (!_batchCSVData.length) { AppDialog.alert('No valid data rows found.'); return; }
    // Show preview
    const preview = document.getElementById('batch-csv-preview');
    preview.style.display = 'block';
    let html = '<div class="iv-1e5e75e7">Preview (' + _batchCSVData.length + ' rows):</div>';
    html += '<div class="iv-ccc409a3">';
    html += '<table class="iv-bd505b37"><thead><tr class="iv-851d7870"><th class="iv-b33e919a">MRN</th><th class="iv-b33e919a">Test</th><th class="iv-b33e919a">Date</th><th class="iv-b33e919a">Results</th><th class="iv-b33e919a"></th></tr></thead><tbody>';
    _batchCSVData.forEach((row, i) => {
      const isError = !row.test || !row.results;
      html += '<tr class="iv-374b4fb9">';
      html += '<td class="iv-45a2ef9d">' + (row.mrn || '<span class="iv-45e7ae4d">?</span>') + '</td>';
      html += '<td class="iv-b4369f10">' + esc(row.test) + '</td>';
      html += '<td class="iv-b4369f10">' + row.date + '</td>';
      html += '<td class="iv-b4369f10">' + esc(row.results) + '</td>';
      html += '<td class="iv-b4369f10"><button data-action="removeBatchRow:@numRow" class="iv-31cead61">✕</button></td>';
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    preview.innerHTML = html;
    document.getElementById('batch-csv-submit').style.display = 'block';
  };
  reader.readAsText(file);
}
function removeBatchRow(idx) {
  _batchCSVData.splice(idx, 1);
  if (!_batchCSVData.length) {
    document.getElementById('batch-csv-preview').style.display = 'none';
    document.getElementById('batch-csv-submit').style.display = 'none';
    return;
  }
  // Re-render preview
  const preview = document.getElementById('batch-csv-preview');
  let html = '<div class="iv-1e5e75e7">Preview (' + _batchCSVData.length + ' rows):</div>';
  html += '<div class="iv-ccc409a3">';
  html += '<table class="iv-bd505b37"><thead><tr class="iv-851d7870"><th class="iv-b33e919a">MRN</th><th class="iv-b33e919a">Test</th><th class="iv-b33e919a">Date</th><th class="iv-b33e919a">Results</th><th class="iv-b33e919a"></th></tr></thead><tbody>';
  _batchCSVData.forEach((row, i) => {
    html += '<tr class="iv-1008415a">';
    html += '<td class="iv-45a2ef9d">' + (row.mrn || '<span class="iv-45e7ae4d">?</span>') + '</td>';
    html += '<td class="iv-b4369f10">' + esc(row.test) + '</td>';
    html += '<td class="iv-b4369f10">' + row.date + '</td>';
    html += '<td class="iv-b4369f10">' + esc(row.results) + '</td>';
    html += '<td class="iv-b4369f10"><button data-action="removeBatchRow:@numRow" class="iv-31cead61">✕</button></td>';
    html += '</tr>';
  });
  html += '</tbody></table></div>';
  preview.innerHTML = html;
}
async function submitBatchCSV() {
  if (!_batchCSVData.length) return;
  if (!currentLab || !_docId) return;
  const validRows = _batchCSVData.filter(r => r.test && r.results);
  if (!validRows.length) { AppDialog.alert('No valid rows to submit (each row needs at least a test name and results).'); return; }
  if (!await AppDialog.confirm('Upload ' + validRows.length + ' lab results?')) return;
  const subs = LS.get('lab_subs_' + _docId) || [];
  const allTokens = LS.get('pat_tokens_' + _docId) || [];
  let count = 0;
  validRows.forEach(row => {
    subs.push({
      labId: currentLab.labId, labName: currentLab.name,
      mrn: row.mrn, test: row.test, date: row.date,
      results: row.results, notes: row.notes,
      submittedAt: Date.now(), batch: true
    });
    // Mark corresponding task as used if MRN matches
    const tok = allTokens.find(t => t.labId === currentLab.labId && t.mrn === row.mrn && !t.used);
    if (tok) { tok.used = true; count++; }
  });
  if (count) LS.set('pat_tokens_' + _docId, allTokens);
  LS.set('lab_subs_' + _docId, subs);
  _batchCSVData = [];
  document.getElementById('batch-csv-preview').style.display = 'none';
  document.getElementById('batch-csv-submit').style.display = 'none';
  document.getElementById('batch-csv-input').value = '';
  // Push to the server so the doctor receives the results — report honestly.
  let delivered = false; let warnings = [];
  try { const r = await api('/sync/lab', { method: 'PUT', body: JSON.stringify({ changes: { ['pat_tokens_' + _docId]: allTokens, ['lab_subs_' + _docId]: subs } }) }); delivered = true; warnings = (r && r.warnings) || []; } catch (e) { console.warn('[lab] batch push failed:', e.message); }
  const warnTxt = warnings.length ? ('\n\n⚠️ ' + warnings.join('\n⚠️ ')) : '';
  AppDialog.alert((delivered
    ? '✅ ' + validRows.length + ' lab results uploaded — the doctor\'s record has been updated.' + (count ? ' (' + count + ' tasks marked complete)' : '')
    : '⚠️ ' + validRows.length + ' results saved on this phone, but the server was unreachable — the doctor cannot see them yet. Try Upload again when you have internet.') + warnTxt);
  renderLabUpload();
  refreshLabTasks();
}

// ═══════════════════════════════════════════════════════════════
// CARE PLAN + PLAIN-LANGUAGE RESULTS (patient's own view)
// ═══════════════════════════════════════════════════════════════
const _origRenderProfileCP=window.renderProfile;
window.renderProfile=function(){
  if(_origRenderProfileCP)_origRenderProfileCP();
  const el=document.getElementById('profile-content');if(!el)return;
  const card=document.createElement('div');
  card.style.cssText='background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:16px;margin-top:12px;';
  card.innerHTML='<div class="iv-3e0c8ad2">🧭 What happens next</div><div id="cp-body" class="iv-90dbc5db">Loading…</div>';
  el.appendChild(card);
  loadCarePlan();
};
async function loadCarePlan(){
  const body=document.getElementById('cp-body');if(!body)return;
  try{
    const r=await api('/care/patient-plan');
    const items=(r.plan&&r.plan.items)||[];
    let h='<div class="iv-0b65da68">'+esc(r.plan.headline)+'</div>';
    h+=items.map(i=>'<div class="iv-74ee225d"><span>'+esc(i.title)+'</span><span class="iv-943b989f">'+esc(i.date)+'</span></div>').join('');
    const labs=(r.labs||[]).slice(-4).reverse();
    if(labs.length){
      h+='<div class="iv-bcc3776a">Your latest results</div>';
      h+=labs.map(l=>'<div class="iv-d2ae4021"><b>'+esc(l.name)+'</b> '+esc(String(l.value))+'<div class="iv-71851611">'+esc(l.explanation||'')+'</div></div>').join('');
    }
    body.innerHTML=h;
  }catch(e){body.innerHTML='<span class="iv-73e7884c">Care plan unavailable: '+esc(e.message)+'</span>';}
}
