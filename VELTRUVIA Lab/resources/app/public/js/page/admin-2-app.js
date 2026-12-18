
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
  document.getElementById('audit-body').innerHTML=_auditData.slice(0,100).map(e=>`<tr><td>${new Date(e.ts).toLocaleString()}</td><td>${esc(e.actorRole||'')}</td><td><b>${esc(e.action)}</b></td><td class="hide-sm" style="font-family:monospace;font-size:11px;">${esc((e.targetId||'—').slice(0,14))}</td><td class="hide-sm">${esc(e.ip||'')}</td></tr>`).join('');
  loadSetup();
  loadFeatureFlags();
}
// ── Feature switches ─────────────────────────────────────────────
async function loadFeatureFlags(){
  const el=document.getElementById('feature-flags');if(!el)return;
  try{
    const r=await api('/settings/features/list');
    el.innerHTML=(r.flags||[]).map(f=>'<div style="display:flex;gap:12px;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);">'+
      '<div><b>'+esc(f.label)+'</b><div style="font-size:11.5px;color:var(--dim);">'+esc(f.description)+'</div></div>'+
      '<button class="'+(f.enabled?'btn-r':'btn-g')+'" data-action="setFeatureFlag:'+esc(f.name)+','+(f.enabled?'false':'true')+'">'+(f.enabled?'Turn off':'Turn on')+'</button></div>').join('')||'<div style="color:var(--dim);">No switches.</div>';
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
  if(!daily||!daily.length){el.innerHTML='<div style="color:var(--dim);font-size:12px;">No activity data</div>';return;}
  const max=Math.max(...daily.map(d=>d.count),1);
  el.innerHTML=daily.map(d=>{const h=Math.round((d.count/max)*100);return '<div style="flex:1;background:var(--blue);border-radius:3px 3px 0 0;height:'+h+'%;min-width:4px;position:relative;" title="'+esc(d.day)+': '+Number(d.count)+'"></div>'}).join('');
}
function renderTopActions(actions){
  const el=document.getElementById('d-top-actions');
  if(!actions||!actions.length){el.innerHTML='<div style="color:var(--dim);font-size:12px;">No actions recorded</div>';return;}
  const max=actions[0].count;
  el.innerHTML=actions.map(a=>{const w=Math.round((a.count/max)*100);return '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:12px;"><span style="min-width:140px;font-family:monospace;font-size:10.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+esc(a.action)+'</span><div style="flex:1;height:14px;background:#e2e8f0;border-radius:3px;overflow:hidden;"><div style="width:'+w+'%;height:100%;background:var(--blue2);border-radius:3px;"></div></div><span style="min-width:24px;text-align:right;font-weight:700;">'+a.count+'</span></div>'}).join('');
}
function renderHealth(health,dash){
  const el=document.getElementById('d-health');
  const dbOk=health.checks&&health.checks.database?health.checks.database.ok:true;
  const memOk=health.checks&&health.checks.memory?health.checks.memory.ok:true;
  el.innerHTML=
    '<div>Database: <b style="color:'+(dbOk?'var(--green)':'var(--red)')+'">'+(dbOk?'✓ Healthy':'✗ Unhealthy')+'</b></div>'+
    '<div>Memory: <b style="color:'+(memOk?'var(--green)':'var(--red)')+'">'+dash.system.memoryMB.rss+' MB RSS</b></div>'+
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
    el.innerHTML='<div style="margin-bottom:6px;font-weight:700;">'+s.completed+' of '+s.total+' checks complete</div>'+
      s.steps.map(st=>'<div style="display:flex;gap:8px;align-items:flex-start;padding:3px 0;"><span style="color:'+(st.done?'var(--green)':'var(--orange)')+';">'+(st.done?'✓':'○')+'</span><span><b>'+esc(st.label)+'</b> <span style="color:var(--dim);">— '+esc(st.detail)+'</span></span></div>').join('');
  }catch(e){el.textContent='Setup status unavailable: '+e.message;}
  const b=document.getElementById('backup-status');
  if(b){
    try{
      const r=await api('/ops/backups');
      b.innerHTML=r.count
        ? '<div>'+r.count+' backup(s) in <code>backups/</code></div>'+r.files.slice(0,4).map(f=>'<div style="color:var(--dim);font-size:11.5px;">'+esc(f.file)+' — '+(f.bytes/1024/1024).toFixed(1)+' MB — '+esc(f.modifiedAt.slice(0,19).replace('T',' '))+'</div>').join('')
        : '<div style="color:var(--orange);">No backups yet. A boot snapshot is written on every start.</div>';
    }catch(e){b.textContent='Backups unavailable: '+e.message;}
  }
}
async function verifyBackup(){
  const el=document.getElementById('backup-report');if(!el)return;
  el.innerHTML='Running restore drill…';
  try{
    const r=await api('/ops/backups/verify',{method:'POST',body:'{}'});
    el.innerHTML='<div style="font-weight:700;color:'+(r.ok?'var(--green)':'var(--red)')+';">'+(r.ok?'✓ Backup verified':'✗ Backup failed verification')+' — '+esc(r.file)+'</div>'+
      (r.checks||[]).map(c=>'<div style="font-size:11.5px;"><span style="color:'+(c.ok?'var(--green)':'var(--red)')+';">'+(c.ok?'✓':'✗')+'</span> '+esc(c.name)+': '+esc(c.detail)+'</div>').join('')+
      (r.error?'<div style="color:var(--red);font-size:11.5px;">'+esc(r.error)+'</div>':'');
  }catch(e){el.innerHTML='<div style="color:var(--red);">Drill failed: '+esc(e.message)+'</div>';}
}
document.getElementById('csv-file')?.addEventListener('change',async function(){
  const file=this.files&&this.files[0];if(!file)return;
  const out=document.getElementById('setup-import-result');
  out.textContent='Importing '+file.name+'…';
  try{
    const csv=await file.text();
    const r=await api('/ops/setup/import-patients',{method:'POST',body:JSON.stringify({csv})});
    if(!r.created){out.innerHTML='<span style="color:var(--orange);">No patients created.</span> '+(r.skipReasons||[]).map(s=>esc(s.reason)).join(', ');return;}
    const rows=r.patients.map(p=>p.mrn+','+p.name.replace(/,/g,' ')+','+p.password).join('\n');
    out.innerHTML='<div style="color:var(--green);font-weight:700;">'+r.created+' patient(s) created — passwords shown once.</div>'+
      '<div style="font-size:11px;color:var(--orange);margin:4px 0;">Download and hand these out securely, then delete the file.</div>'+
      '<a class="btn-g" style="font-size:11px;display:inline-block;text-decoration:none;" download="veltruvia-import-credentials.csv" href="data:text/csv;charset=utf-8,'+encodeURIComponent('mrn,name,password\n'+rows)+'">⬇ Download credentials CSV</a>'+
      (r.skipped?'<div style="font-size:11.5px;color:var(--dim);margin-top:6px;">'+r.skipped+' row(s) skipped.</div>':'');
    loadSetup();
  }catch(e){out.innerHTML='<span style="color:var(--red);">'+esc(e.message)+'</span>';}
  this.value='';
});
