// ═══════════════════════════════════════════════════════════════════
// SYMPTOM-LOG ALERT (local, rule-based)
// Checks the saved daily health logs of your patients and lists the
// ones with a high score or a fever. It reads only saved logs, calls
// no outside service, and is not a diagnosis. The doctor reviews the
// list and decides what to do.
// Feature switch: symptomAlert (off by default).
// To undo: delete this file and its <script> line in index.html.
// ═══════════════════════════════════════════════════════════════════

function laEnabled(){
  const f=window.VELTRUVIA_FLAGS;
  return !!(f&&f.symptomAlert===true);
}
function applyLogAlertFlag(){
  const on=laEnabled();
  document.querySelectorAll('[data-symptomalert-btn]').forEach(el=>{el.style.display=on?'':'none';});
}
window.addEventListener('veltruvia:flags',applyLogAlertFlag);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',applyLogAlertFlag);
else applyLogAlertFlag();

// Rules. Each returns a short line, or nothing.
function laCheckLog(log){
  if(!log)return [];
  const alerts=[];
  const n=k=>{const v=log[k];return v===undefined||v===null||v===''?null:Number(v);};
  const headache=n('headache');
  if(headache!==null&&headache>7)alerts.push('High pain score: headache '+headache+'/10');
  const seizure=n('seizure');
  if(seizure!==null&&seizure>3)alerts.push('Seizure activity reported: '+seizure+'/10');
  const cog=n('cognitive');
  if(cog!==null&&Number.isFinite(cog)&&cog<4)alerts.push('Low cognition: '+cog+'/10');
  const temp=String(log.temp||'').trim();
  const tempN=temp?Number(temp.replace(',','.')):null;
  if(tempN!==null&&Number.isFinite(tempN)&&tempN>=38)alerts.push('Fever: '+temp+' °C');
  const nausea=n('nausea');
  if(nausea!==null&&nausea>=8)alerts.push('Severe nausea: '+nausea+'/10');
  const fatigue=n('fatigue');
  if(fatigue!==null&&fatigue>=8)alerts.push('High fatigue: '+fatigue+'/10');
  return alerts;
}

// Scan a list of {mrn, name, logs:[{date,...}]}. Checks logs from the last
// `days` days (default 7). Returns flagged patients, most serious first.
function laScan(patients, days){
  const span=Number.isFinite(days)?days:7;
  const today=new Date();
  const from=new Date(today.getTime()-(span-1)*86400000).toISOString().slice(0,10);
  const out=[];
  (patients||[]).forEach(p=>{
    const logs=(p.logs||[]).filter(l=>l&&l.date&&String(l.date)>=from)
      .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    if(!logs.length)return;
    const latest=logs[0];
    const alerts=laCheckLog(latest);
    if(alerts.length){
      const serious=alerts.some(a=>/Seizure|Fever|Low cognition/.test(a))?2:1;
      out.push({mrn:String(p.mrn||''),name:p.name||String(p.mrn||''),date:latest.date,alerts,serious});
    }
  });
  out.sort((a,b)=>b.serious-a.serious||String(b.date).localeCompare(String(a.date))||a.name.localeCompare(b.name));
  return out;
}

// Gather each of my patients with their saved logs from this app.
function laCollectPatients(){
  const list=[];
  let pats=[];
  try{pats=typeof getMyPatients==='function'?getMyPatients():[];}catch(e){pats=[];}
  if(!Array.isArray(pats))pats=[];
  if(!pats.length){
    try{LS.keys('pat_').forEach(k=>{const p=LS.get(k);if(p&&p.mrn)pats.push(p);});}catch(e){}
  }
  pats.forEach(p=>{
    if(!p||!p.mrn)return;
    const mrn=String(p.mrn);
    const logs=[];
    try{LS.keys('log_'+mrn+'_').forEach(k=>{const l=LS.get(k);if(l&&l.date)logs.push(l);});}catch(e){}
    list.push({mrn,name:p.name||mrn,logs});
  });
  return list;
}

async function showSymptomAlerts(){
  if(!laEnabled()){AppDialog.alert('Symptom-log alert is turned off by the administrator.');return;}
  const patients=laCollectPatients();
  const rows=laScan(patients,7);

  const body=rows.length
    ?rows.map(r=>`<div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:12.5px;">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline;">
          <b>${esc(r.name)}</b>
          <button class="btn btn-ghost btn-sm" data-action="elRemove:symptom-alert-modal;;openCalendarPatient:${escAttr(r.mrn)}">Open record</button>
        </div>
        <div style="color:var(--text-dim);font-size:11px;font-family:var(--mono);">MRN ${esc(r.mrn)} · log ${esc(r.date)}</div>
        ${r.alerts.map(a=>`<div style="color:${/Seizure|Fever|Low cognition/.test(a)?'var(--red)':'var(--orange)'};font-weight:600;margin-top:2px;">⚠ ${esc(a)}</div>`).join('')}
      </div>`).join('')
    :'<div style="color:var(--text-dim);font-size:12px;padding:8px 0;">No flagged symptom logs in the last 7 days.</div>';

  const old=document.getElementById('symptom-alert-modal');
  if(old)old.remove();
  const overlay=document.createElement('div');
  overlay.id='symptom-alert-modal';
  overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-modal','true');
  overlay.setAttribute('aria-labelledby','symptom-alert-title');
  overlay.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:10050;display:flex;align-items:center;justify-content:center;padding:16px;';
  overlay.innerHTML=`<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:600px;width:100%;max-height:88vh;overflow-y:auto;padding:20px;position:relative;box-shadow:0 20px 50px rgba(0,0,0,.45);">
    <button data-action="elRemove:symptom-alert-modal" aria-label="Close symptom alerts" style="position:absolute;top:12px;right:12px;background:none;border:none;color:var(--text-dim);font-size:18px;cursor:pointer;">✕</button>
    <div style="font-size:10px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:var(--blue);margin-bottom:4px;">🧠 Symptom-log alert · local</div>
    <div id="symptom-alert-title" style="font-size:19px;font-weight:800;padding-right:28px;">Symptom log check</div>
    <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">${patients.length} patient(s) checked · last 7 days</div>
    <div style="margin-top:10px;">${body}</div>
    <div style="margin-top:14px;padding:8px 10px;border-radius:8px;background:var(--surface2);border:1px solid var(--border);font-size:11px;color:var(--text-muted);">
      This is a rule-based check of the symptom logs saved in this app. It is not a diagnosis. Review the patient and contact them as needed.
    </div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
      <button class="btn btn-ghost btn-sm" data-action="elRemove:symptom-alert-modal">Close</button>
    </div>
  </div>`;
  overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove();});
  document.body.appendChild(overlay);
  const closeBtn=overlay.querySelector('button');
  if(closeBtn)closeBtn.focus();
}
