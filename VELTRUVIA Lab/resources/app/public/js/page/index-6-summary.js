// ═══════════════════════════════════════════════════════════════════
// PATIENT SUMMARY (local, rule-based)
// Builds a short summary from the patient record already stored on
// this device / server. It calls no outside service and invents no
// value: every line comes from the record, or is left out.
// ═══════════════════════════════════════════════════════════════════

// ── Feature switch (server setting, on by default) ──
// When the admin turns patientSummary off, the Summary buttons hide and
// this function refuses to open. Turn it on again in the admin panel.
function psEnabled(){
  const f=window.VELTRUVIA_FLAGS;
  return !(f&&f.patientSummary===false);
}
function applySummaryFlag(){
  const on=psEnabled();
  document.querySelectorAll('[data-summary-btn]').forEach(el=>{el.style.display=on?'':'none';});
}
async function loadFeatureFlags(){
  try{
    const r=await api('/settings/features');
    if(r&&r.flags&&typeof r.flags==='object')window.VELTRUVIA_FLAGS=r.flags;
  }catch(e){}
  applySummaryFlag();
  try{window.dispatchEvent(new Event('veltruvia:flags'));}catch(e){}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',loadFeatureFlags);
else loadFeatureFlags();

function _psAge(p){
  if(p.age)return p.age;
  if(!p.dob)return '';
  const b=new Date(p.dob);
  if(isNaN(b))return '';
  const n=new Date();let a=n.getFullYear()-b.getFullYear();
  const m=n.getMonth()-b.getMonth();
  if(m<0||(m===0&&n.getDate()<b.getDate()))a--;
  return (a>=0&&a<130)?String(a):'';
}

function _psDate(d){
  if(!d)return '';
  const dt=new Date(String(d)+'T00:00:00');
  if(isNaN(dt))return String(d);
  return dt.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'});
}

function _psRow(label,val){
  if(val===undefined||val===null||val==='')return '';
  return `<div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid var(--border);font-size:13px;">
    <span style="color:var(--text-muted);flex:0 0 auto;">${esc(label)}</span>
    <span style="font-weight:600;text-align:right;">${esc(String(val))}</span>
  </div>`;
}

function _psItems(title,items,emptyText){
  const body=items.length
    ?items.map(i=>`<div style="display:flex;justify-content:space-between;gap:12px;padding:5px 0;border-bottom:1px solid var(--border);font-size:13px;">
        <span>${esc(i.main)}</span><span style="color:${i.color||'var(--text-muted)'};font-weight:600;flex:0 0 auto;">${esc(i.meta||'')}</span>
      </div>`).join('')
    :`<div style="font-size:12px;color:var(--text-dim);padding:4px 0;">${esc(emptyText)}</div>`;
  return `<div style="margin-top:14px;">
    <div style="font-size:10px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--text-dim);margin-bottom:4px;">${esc(title)}</div>
    ${body}
  </div>`;
}

// Build the summary sections from a patient record, appointment list and logs.
function psBuildSummary(p,appts,logs){
  const rows=[];

  // ── Core facts ──
  const age=_psAge(p);
  const who=[];
  who.push(_psRow('Age / Gender',[age?age+' years':'',p.gender||''].filter(Boolean).join(' / ')));
  who.push(_psRow('Diagnosis',p.diag||''));
  who.push(_psRow('Treatment phase',p.phase||''));
  who.push(_psRow('Disease status',p.diseaseStatus||''));
  who.push(_psRow('ECOG',p.ecog||''));
  who.push(_psRow('Blood group',p.blood||''));
  const whoHtml=who.join('');
  rows.push(`<div style="margin-top:14px;">
    <div style="font-size:10px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--text-dim);margin-bottom:4px;">Profile</div>
    ${whoHtml||'<div style="font-size:12px;color:var(--text-dim);">No profile details recorded.</div>'}
  </div>`);

  // ── Allergies ──
  const allergyNames=(p.allergies||[]).map(a=>(typeof a==='string'?a:(a&&a.name)||'')).filter(Boolean);
  const allergyItems=(p.allergies||[]).map(a=>{
    if(typeof a==='string')return{main:a,meta:'',color:'var(--red)'};
    return{main:a.name||'',meta:a.severity||'',color:'var(--red)'};
  }).filter(i=>i.main);
  rows.push(_psItems('Allergies',allergyItems,'No allergies recorded.'));

  // ── Medicines ──
  const meds=(p.meds||[]);
  const activeMeds=meds.filter(m=>!m.status||m.status==='Active');
  // Keep raw text here; _psItems escapes every value.
  const medItemsRaw=activeMeds.slice(0,8).map(m=>({
    main:(m.name||''),
    meta:[m.dose,m.freq].filter(Boolean).join(' · '),
    color:'var(--text-muted)',
  }));
  if(activeMeds.length>8)medItemsRaw.push({main:'+ '+(activeMeds.length-8)+' more active medicine(s)',meta:'',color:'var(--text-dim)'});
  // Drug-allergy cross-check (same rule as the record screen).
  const alLow=allergyNames.map(n=>n.toLowerCase());
  const hits=activeMeds.map(m=>String(m.name||'').toLowerCase()).filter(mn=>alLow.some(an=>an&&mn.includes(an)));
  let medHtml=_psItems('Active medicines',medItemsRaw,'No active medicines recorded.');
  if(hits.length){
    medHtml+=`<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:rgba(220,38,38,.08);border:1px solid rgba(220,38,38,.25);color:var(--red);font-size:12px;font-weight:600;">⚠ Possible drug-allergy match: ${esc(hits.join(', '))}</div>`;
  }
  rows.push(medHtml);

  // ── Recent lab results ──
  // Saved record labs plus results from reports sent by a partner lab.
  const allLabs=[...(p.labs||[])].filter(l=>l&&l.name);
  const _mrn=String(p.mrn||'').toLowerCase();
  if(_mrn){
    let _ks=[];try{_ks=LS.keys('lab_subs_');}catch(e){}
    _ks.forEach(k=>{
      const subs=LS.get(k);
      if(!Array.isArray(subs))return;
      subs.forEach(s=>{
        if(!s||String(s.mrn||'').toLowerCase()!==_mrn||!Array.isArray(s.results))return;
        s.results.forEach(r=>{
          if(!r||!r.test)return;
          const n=Number(r.value);
          const m=String(r.refRange||'').match(/^\s*([\d.]+)\s*(?:-|–|—|to)\s*([\d.]+)/i);
          let status='';
          if(Number.isFinite(n)&&m){const lo=Number(m[1]),hi=Number(m[2]);if(n<lo)status='Low';else if(n>hi)status='High';}
          allLabs.push({date:s.date||'',name:r.test,value:String(r.value)+(r.unit?' '+r.unit:''),status});
        });
      });
    });
  }
  const labs=allLabs.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  const seenLab={};
  const latestLabs=[];
  labs.forEach(l=>{const k=String(l.name).toLowerCase();if(seenLab[k])return;seenLab[k]=1;latestLabs.push(l);});
  const abnormal=latestLabs.filter(l=>['High','Low','Critical'].includes(l.status)).slice(0,6);
  const labPick=abnormal.length?abnormal:latestLabs.slice(0,3);
  const _hasVal=v=>v!==undefined&&v!==null&&v!=='';
  const labItems=labPick.map(l=>({
    main:l.name,
    meta:[_hasVal(l.value)?l.value:'',l.status].filter(_hasVal).join(' · '),
    color:l.status==='Critical'?'var(--red)':l.status==='High'?'var(--orange)':l.status==='Low'?'var(--blue)':'var(--green)',
  }));
  rows.push(_psItems(abnormal.length?'Latest abnormal lab results':'Latest lab results',labItems,'No lab results recorded.'));

  // ── Next appointment ──
  const today=new Date().toISOString().slice(0,10);
  const _closedStatus=['cancelled','declined','completed','no-show','noshow'];
  const upcoming=(appts||[]).filter(a=>a&&a.date&&a.date>=today&&!_closedStatus.includes(String(a.status||'').toLowerCase()))
    .sort((a,b)=>String(a.date+(a.start_time||a.time||'')).localeCompare(String(b.date+(b.start_time||b.time||''))));
  const apptItems=upcoming.slice(0,2).map(a=>({
    main:_psDate(a.date)+(a.type?' · '+a.type:''),
    meta:(a.start_time||a.time||'')+(a.status?' · '+a.status:''),
    color:'var(--blue)',
  }));
  rows.push(_psItems('Next appointment',apptItems,'No upcoming appointment recorded.'));

  // ── Last health log ──
  let logItems=[];
  const latestLog=(logs||[]).filter(l=>l&&l.date).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  if(latestLog){
    const parts=[];
    [['Headache','headache'],['Fatigue','fatigue'],['Cognitive','cognitive'],['Nausea','nausea'],['Sleep','sleep'],['Mood','mood'],['Appetite','appetite']].forEach(([label,key])=>{
      const n=Number(latestLog[key]);
      if(Number.isFinite(n)&&n>0)parts.push(label+' '+n+'/10');
    });
    const cogRaw=latestLog.cognitive;
    const cog=cogRaw===undefined||cogRaw===null||cogRaw===''?null:Number(cogRaw);
    const bad=(Number(latestLog.headache)||0)>7||(cog!==null&&Number.isFinite(cog)&&cog<4);
    logItems=[{
      main:_psDate(latestLog.date),
      meta:parts.join(' · ')||(latestLog.notes?String(latestLog.notes).slice(0,80):''),
      color:bad?'var(--red)':'var(--text-muted)',
    }];
    if(bad){
      const highPain=(Number(latestLog.headache)||0)>7;
      const lowCog=cog!==null&&Number.isFinite(cog)&&cog<4;
      const what=highPain&&lowCog?'High pain score and low cognition':highPain?'High pain score':'Low cognition';
      logItems.push({main:'⚠ '+what+' in last log',meta:'',color:'var(--red)'});
    }
  }
  rows.push(_psItems('Last patient log',logItems,'No patient log recorded.'));

  return rows.join('');
}

// Collect appointments and logs for one patient, then open the summary.
async function showPatientSummary(mrn){
  if(!psEnabled()){AppDialog.alert('Patient summary is turned off by the administrator.');return;}
  const wanted=String(mrn||'').trim();
  if(!wanted){AppDialog.alert('Select a patient first.');return;}

  // Find the record on this device, then pull it from the server if needed.
  let p=LS.get('pat_'+wanted);
  if(!p){
    const k=LS.keys('pat_').find(k=>k.toLowerCase()==='pat_'+wanted.toLowerCase());
    if(k)p=LS.get(k);
  }
  if(!p){
    try{
      const r=await api('/sync');
      const keys=(r&&r.keys)||{};
      for(const [k,e] of Object.entries(keys)){
        if(k.toLowerCase()==='pat_'+wanted.toLowerCase()&&e&&e.v!==undefined){p=e.v;break;}
      }
    }catch(e){}
  }
  if(!p){AppDialog.alert('Patient profile not found for '+wanted+'.');return;}

  // Appointments: local list plus the server list, de-duplicated.
  let appts=[...(LS.get('appts_'+wanted)||LS.get('appts_'+(p.mrn||wanted))||[])];
  try{
    const r=await api('/sync/get-appointments/'+encodeURIComponent(p.mrn||wanted));
    if(r&&r.ok&&Array.isArray(r.appointments)){
      r.appointments.forEach(a=>{
        if(!appts.find(x=>(x.id&&a.id&&x.id===a.id)||(x.date===a.date&&(x.time||x.start_time)===(a.time||a.start_time)&&(x.type||'')===(a.type||''))))appts.push(a);
      });
    }
  }catch(e){}

  // Health logs: local keys plus the server copy, one entry per date.
  const logMap={};
  try{ (LS.keys('log_'+(p.mrn||wanted)+'_')||[]).forEach(k=>{const l=LS.get(k);if(l&&l.date)logMap[l.date]=l;}); }catch(e){}
  try{
    const r=await api('/sync/get-logs/'+encodeURIComponent(p.mrn||wanted));
    if(r&&r.ok&&r.logs)Object.entries(r.logs).forEach(([date,l])=>{if(!logMap[date])logMap[date]={date,...l};});
  }catch(e){}
  const logs=Object.values(logMap);

  const old=document.getElementById('pat-summary-modal');
  if(old)old.remove();
  const overlay=document.createElement('div');
  overlay.id='pat-summary-modal';
  overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-modal','true');
  overlay.setAttribute('aria-labelledby','pat-summary-title');
  overlay.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:10050;display:flex;align-items:center;justify-content:center;padding:16px;';
  overlay.innerHTML=`<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:560px;width:100%;max-height:88vh;overflow-y:auto;padding:20px;position:relative;box-shadow:0 20px 50px rgba(0,0,0,.45);">
    <button data-action="elRemove:pat-summary-modal" aria-label="Close summary" style="position:absolute;top:12px;right:12px;background:none;border:none;color:var(--text-dim);font-size:18px;cursor:pointer;">✕</button>
    <div style="font-size:10px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:var(--blue);margin-bottom:4px;">🧠 Patient summary · local</div>
    <div id="pat-summary-title" style="font-size:19px;font-weight:800;padding-right:28px;">${esc(p.name||wanted)}</div>
    <div style="font-size:12px;color:var(--text-muted);font-family:var(--mono);margin-top:2px;">MRN ${esc(p.mrn||wanted)}</div>
    ${psBuildSummary(p,appts,logs)}
    <div style="margin-top:14px;padding:8px 10px;border-radius:8px;background:var(--surface2);border:1px solid var(--border);font-size:11px;color:var(--text-muted);">
      This summary uses only the data saved in this record. It may be incomplete. It does not replace clinical judgment.
    </div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
      <button class="btn btn-ghost btn-sm" data-action="elRemove:pat-summary-modal">Close</button>
      <button class="btn btn-primary btn-sm" data-action="elRemove:pat-summary-modal;;openCalendarPatient:${escAttr(p.mrn||wanted)}">Open full record</button>
    </div>
  </div>`;
  overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove();});
  document.body.appendChild(overlay);
  const closeBtn=overlay.querySelector('button');
  if(closeBtn)closeBtn.focus();
}
