
// ── Global Error Boundary ──
window.onerror=function(msg,src,line,col,err){console.error("[VELTRUVIA Error]",{msg,src,line,col,err});return false;};
window.addEventListener("unhandledrejection",function(e){console.error("[VELTRUVIA Unhandled Promise]",e.reason);});
// ── XSS-safe HTML escaping ──
function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
// ── CSV injection prevention (leading formula chars) ──
function csvEscape(val){let s=String(val||'');if(/^=+|^\+|^\-|^@|^\t|^\r/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}

async function api(path, opts){
  const r = await fetch('/api'+path, Object.assign({credentials:'include', headers:{'Content-Type':'application/json'}}, opts));
  const d = await r.json().catch(()=>({}));
  if(!r.ok) throw Object.assign(new Error(d.error||r.statusText), {status:r.status});
  return d;
}
async function doLogin(){
  const msg=document.getElementById('login-msg');msg.textContent='';
  try{
    const r=await api('/auth/login',{method:'POST',body:JSON.stringify({email:document.getElementById('email').value.trim().toLowerCase(),password:document.getElementById('pass').value})});
    document.getElementById('who').textContent=r.user.email;
    await loadAll();
    document.getElementById('login-card').style.display='none';
    document.getElementById('panel').style.display='block';
  }catch(e){ msg.textContent = e.status===403?'This account is not the admin.':e.message; }
}
async function loadAll(){
  const [u,a]=await Promise.all([api('/admin/users'),api('/admin/audit?limit=500')]);
  _auditData=a.entries||[];
  document.getElementById('users-body').innerHTML=u.users.map(x=>`<tr><td><b>${esc(x.name||'—')}</b></td><td>${esc(x.email)}</td><td class="hide-sm">${esc(x.role)}</td><td><span class="badge ${x.active?'b-on':'b-off'}">${x.active?'Active':'Awaiting approval'}</span></td><td class="hide-sm">${x.lastLogin?new Date(x.lastLogin).toLocaleString():'never'}</td><td>${x.active?`<button class="btn-r" data-action="setActive:${esc(x.id)},false">Deactivate</button>`:`<button class="btn-g" data-action="setActive:${esc(x.id)},true">Approve ✓</button>`}</td></tr>`).join('');
  document.getElementById('audit-body').innerHTML=_auditData.slice(0,100).map(e=>`<tr><td>${new Date(e.ts).toLocaleString()}</td><td>${esc(e.actorRole||'')}</td><td><b>${esc(e.action)}</b></td><td class="hide-sm iv-1852e8f8">${esc((e.targetId||'—').slice(0,14))}</td><td class="hide-sm">${esc(e.ip||'')}</td></tr>`).join('');
  loadSetup();
  loadFeatureFlags();
}
// ── Feature switches ─────────────────────────────────────────────
async function loadFeatureFlags(){
  const el=document.getElementById('feature-flags');if(!el)return;
  try{
    const r=await api('/settings/features/list');
    el.innerHTML=(r.flags||[]).map(f=>'<div class="iv-3e83bbb6">'+
      '<div><b>'+esc(f.label)+'</b><div class="iv-c73f23f9">'+esc(f.description)+'</div></div>'+
      '<button class="'+(f.enabled?'btn-r':'btn-g')+'" data-action="setFeatureFlag:'+esc(f.name)+','+(f.enabled?'false':'true')+'">'+(f.enabled?'Turn off':'Turn on')+'</button></div>').join('')||'<div class="iv-4d4aa1d1">No switches.</div>';
  }catch(e){el.textContent='Feature switches unavailable: '+e.message;}
}
async function setFeatureFlag(name,enabled){
  try{
    await api('/settings/features/'+encodeURIComponent(name),{method:'PUT',body:JSON.stringify({enabled:!!enabled})});
    await loadFeatureFlags();
  }catch(e){AppDialog.alert(e.message||'Failed to change switch.');}
}
// ── Approve / deactivate a user account ───────────────────────────
async function setActive(id, active){
  if(!active){
    const ok = await AppDialog.confirm('Deactivate this user account? They will lose access until re-approved.', {danger:true, okLabel:'Deactivate'});
    if(!ok) return;
  }
  try{
    await api('/admin/users/'+encodeURIComponent(id)+'/active', {method:'POST', body:JSON.stringify({active:!!active})});
    AppDialog.alert(active ? 'User approved. They can now sign in.' : 'User deactivated.');
    await Promise.all([loadAll(), loadDashboard()]);
  }catch(e){ AppDialog.alert(e.message || 'Failed to update user.'); }
}
function exportAuditCSV(){
  if(!_auditData.length){AppDialog.alert('No audit data. Load the page first.');return;}
  const header='Timestamp,Actor ID,Actor Role,Action,Target ID,IP,Detail\n';
  const rows=_auditData.map(e=>{
    const d=e.detail?JSON.stringify(e.detail):'';
    return [csvEscape(e.ts),csvEscape(e.actorId),csvEscape(e.actorRole),csvEscape(e.action),csvEscape(e.targetId),csvEscape(e.ip),csvEscape(d)].join(',');
  }).join('\n');
  const blob=new Blob(['\uFEFF'+header+rows],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download='veltruvia-audit-'+new Date().toISOString().slice(0,10)+'.csv';a.click();URL.revokeObjectURL(url);
}
// auto-resume an existing session
api('/admin/users').then(()=>{document.getElementById('login-card').style.display='none';document.getElementById('panel').style.display='block';loadAll();loadDashboard();}).catch(()=>{});
document.getElementById('pass').addEventListener('keydown',e=>{if(e.key==='Enter')doLogin();});

// ── Stay signed in (no client-side idle logout) ──

// ── Session security: page visibility → validate session on return ──
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden){api('/admin/users').catch(e=>{ // Only a real auth loss resets the session; transient errors (429 rate-limit, network blips, 5xx) must not reload-loop
    if(e && (e.status===401)){AppDialog.alert('Session expired. Please sign in again.');location.reload();}else{console.warn('[admin] session check skipped:', e && e.status, e && e.message);}});}
});

// ── Dashboard ──────────────────────────────────────────────────────
async function loadDashboard(){
  try{
    const [dash,health]=await Promise.all([api('/admin/dashboard'),api('/admin/health')]);
    document.getElementById('d-users').textContent=dash.users.total;
    document.getElementById('d-active').textContent=dash.users.active;
    document.getElementById('d-sessions').textContent=dash.sessions.active;
    document.getElementById('d-audit7d').textContent=dash.audit.last7Days;
    document.getElementById('d-logins').textContent=dash.users.recentLogins;
    document.getElementById('d-uptime').textContent=formatUptime(dash.system.uptimeSeconds);
    renderActivityChart(dash.activity.daily);
    renderTopActions(dash.audit.topActions);
    renderHealth(health, dash);
    renderStorage(dash);
  }catch(e){console.warn('Dashboard load failed:',e);}
}
function formatUptime(s){const d=Math.floor(s/86400);const h=Math.floor((s%86400)/3600);const m=Math.floor((s%3600)/60);return d>0?d+'d '+h+'h':h>0?h+'h '+m+'m':m+'m';}
function renderActivityChart(daily){
  const el=document.getElementById('d-activity-chart');
  if(!daily||!daily.length){el.innerHTML='<div class="iv-8854d15e">No activity data</div>';return;}
  const max=Math.max(...daily.map(d=>d.count),1);
  el.innerHTML=daily.map(d=>{const h=Math.round((d.count/max)*100);return '<div title="'+esc(d.day)+': '+Number(d.count)+'" class="iv-15bd1da0"></div>'}).join('');
}
function renderTopActions(actions){
  const el=document.getElementById('d-top-actions');
  if(!actions||!actions.length){el.innerHTML='<div class="iv-8854d15e">No actions recorded</div>';return;}
  const max=actions[0].count;
  el.innerHTML=actions.map(a=>{const w=Math.round((a.count/max)*100);return '<div class="iv-25637dcb"><span class="iv-57c6bf2f">'+esc(a.action)+'</span><div class="iv-c15c02f1"><div class="iv-8c07382e"></div></div><span class="iv-abd3fe3e">'+a.count+'</span></div>'}).join('');
}
function renderHealth(health,dash){
  const el=document.getElementById('d-health');
  const dbOk=health.checks&&health.checks.database?health.checks.database.ok:true;
  const memOk=health.checks&&health.checks.memory?health.checks.memory.ok:true;
  el.innerHTML=
    '<div>Database: <b class="iv-52c5a143">'+(dbOk?'✓ Healthy':'✗ Unhealthy')+'</b></div>'+
    '<div>Memory: <b class="iv-d9fdb5c9">'+dash.system.memoryMB.rss+' MB RSS</b></div>'+
    '<div>Heap: '+dash.system.memoryMB.heapUsed+' / '+dash.system.memoryMB.heapTotal+' MB</div>'+
    '<div>Node: '+dash.system.nodeVersion+' ('+dash.system.environment+')</div>';
}
function renderStorage(dash){
  const el=document.getElementById('d-storage');
  el.innerHTML=
    '<div>Sync entries (kv_store): <b>'+dash.sync.totalKVEntries+'</b></div>'+
    '<div>Doctor accounts with data: <b>'+dash.sync.doctorAccounts+'</b></div>'+
    '<div>Total audit entries: <b>'+dash.audit.totalEntries+'</b></div>'+
    '<div>Last 7 days: <b>'+dash.audit.last7Days+' events</b></div>';
}


// ═══════════════════════════════════════════════════════════════
// FIRST-RUN SETUP + BACKUPS
// ═══════════════════════════════════════════════════════════════
async function loadSetup(){
  const el=document.getElementById('setup-status');if(!el)return;
  try{
    const s=await api('/ops/setup/status');
    el.innerHTML='<div class="iv-58a41437">'+s.completed+' of '+s.total+' checks complete</div>'+
      s.steps.map(st=>'<div class="iv-2c5de76b"><span class="iv-02b9ba97">'+(st.done?'✓':'○')+'</span><span><b>'+esc(st.label)+'</b> <span class="iv-4d4aa1d1">— '+esc(st.detail)+'</span></span></div>').join('');
  }catch(e){el.textContent='Setup status unavailable: '+e.message;}
  const b=document.getElementById('backup-status');
  if(b){
    try{
      const r=await api('/ops/backups');
      b.innerHTML=r.count
        ? '<div>'+r.count+' backup(s) in <code>backups/</code></div>'+r.files.slice(0,4).map(f=>'<div class="iv-b41544ce">'+esc(f.file)+' — '+(f.bytes/1024/1024).toFixed(1)+' MB — '+esc(f.modifiedAt.slice(0,19).replace('T',' '))+'</div>').join('')
        : '<div class="iv-1e2faccf">No backups yet. A boot snapshot is written on every start.</div>';
    }catch(e){b.textContent='Backups unavailable: '+e.message;}
  }
}
async function verifyBackup(){
  const el=document.getElementById('backup-report');if(!el)return;
  el.innerHTML='Running restore drill…';
  try{
    const r=await api('/ops/backups/verify',{method:'POST',body:'{}'});
    el.innerHTML='<div class="iv-ec5b5298">'+(r.ok?'✓ Backup verified':'✗ Backup failed verification')+' — '+esc(r.file)+'</div>'+
      (r.checks||[]).map(c=>'<div class="iv-1ca9a2e3"><span class="iv-1167a825">'+(c.ok?'✓':'✗')+'</span> '+esc(c.name)+': '+esc(c.detail)+'</div>').join('')+
      (r.error?'<div class="iv-3469900d">'+esc(r.error)+'</div>':'');
  }catch(e){el.innerHTML='<div class="iv-45e7ae4d">Drill failed: '+esc(e.message)+'</div>';}
}
document.getElementById('csv-file')?.addEventListener('change',async function(){
  const file=this.files&&this.files[0];if(!file)return;
  const out=document.getElementById('setup-import-result');
  out.textContent='Importing '+file.name+'…';
  try{
    const csv=await file.text();
    const r=await api('/ops/setup/import-patients',{method:'POST',body:JSON.stringify({csv})});
    if(!r.created){out.innerHTML='<span class="iv-1e2faccf">No patients created.</span> '+(r.skipReasons||[]).map(s=>esc(s.reason)).join(', ');return;}
    const rows=r.patients.map(p=>p.mrn+','+p.name.replace(/,/g,' ')+','+p.password).join('\n');
    out.innerHTML='<div class="iv-7026cc0f">'+r.created+' patient(s) created — passwords shown once.</div>'+
      '<div class="iv-c3c0617f">Download and hand these out securely, then delete the file.</div>'+
      '<a class="btn-g iv-a9784dd9" download="veltruvia-import-credentials.csv" href="data:text/csv;charset=utf-8,'+encodeURIComponent('mrn,name,password\n'+rows)+'">⬇ Download credentials CSV</a>'+
      (r.skipped?'<div class="iv-e384b9c5">'+r.skipped+' row(s) skipped.</div>':'');
    loadSetup();
  }catch(e){out.innerHTML='<span class="iv-45e7ae4d">'+esc(e.message)+'</span>';}
  this.value='';
});

async function loadBreaches(){
  const el=document.getElementById('breach-list');if(!el)return;
  try{
    const r=await api('/breach/incidents');
    const types=await api('/breach/incident-types');
    const sel=document.getElementById('breach-type');
    if(sel && types.types){
      sel.innerHTML=Object.entries(types.types).map(([k,v])=>'<option value="'+k+'">'+esc(v)+'</option>').join('');
    }
    if(!r.incidents||!r.incidents.length){el.innerHTML='<div class="iv-1e2faccf">No incidents recorded.</div>';return;}
    el.innerHTML=r.incidents.map(i=>{
      const overdue=i.isOverdue?' <span class="iv-3469900d">OVERDUE</span>':'';
      return '<div class="iv-b41544ce"><b>'+esc(i.incident_type)+'</b> — '+esc(i.severity)+' — '+i.affected_count+' affected — '+esc(i.status)+overdue+'<br><span class="iv-4d4aa1d1">'+esc(i.description.slice(0,120))+'</span></div>';
    }).join('');
  }catch(e){el.textContent='Breach register unavailable: '+e.message;}
}
async function reportBreach(){
  const result=document.getElementById('breach-result');
  const type=document.getElementById('breach-type').value;
  const cls=document.getElementById('breach-class').value;
  const count=parseInt(document.getElementById('breach-count').value,10);
  const desc=document.getElementById('breach-desc').value;
  if(!desc||desc.length<10){result.textContent='Description must be at least 10 characters.';return;}
  if(!count||count<1){result.textContent='Individuals affected must be at least 1.';return;}
  result.textContent='Reporting…';
  try{
    const r=await api('/breach/incidents',{method:'POST',body:JSON.stringify({incidentType:type,description:desc,individualsCount:count,dataTypes:['name'],breachClass:cls})});
    result.innerHTML='<div class="iv-7026cc0f">Incident reported. ID: '+esc(r.incident.id)+'</div>';
    loadBreaches();
  }catch(e){result.innerHTML='<div class="iv-45e7ae4d">'+esc(e.message)+'</div>';}
}
loadBreaches();
