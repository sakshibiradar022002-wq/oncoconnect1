
// ── Global Error Boundary ──
window.onerror=function(msg,src,line,col,err){console.error("[VELTRUVIA Error]",{msg,src,line,col,err});return false;};
window.addEventListener("unhandledrejection",function(e){console.error("[VELTRUVIA Unhandled Promise]",e.reason);});
// ═══ STORAGE ═══
// Encrypted-at-rest via SecureStore (js/secure-store.js): AES-256-GCM
// locally, key wrapped by the OS through the desktop app's safeStorage.
const LS={get:k=>SecureStore.get(k),set:(k,v)=>SecureStore.set(k,v),del:k=>SecureStore.del(k),keys:pre=>SecureStore.names(pre)};
SecureStore.init({namespace:'cc'});
function v(id){const el=document.getElementById(id);return el?(el.value||'').trim():''}
function toggle(el){el.classList.toggle('checked')}
function showToast(msg){const t=document.createElement('div');t.style.cssText='position:fixed;top:20px;left:50%;transform:translateX(-50%);background:var(--green2);color:#fff;padding:12px 24px;border-radius:12px;font-size:13px;font-weight:600;z-index:9000;box-shadow:0 8px 32px rgba(5,150,105,.3);animation:toastIn .3s ease,toastOut .3s ease 2.5s forwards;pointer-events:none;font-family:var(--font)';t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),3000)}

let currentPat=null,currentLab=null,calMonth=new Date().getMonth(),calYear=new Date().getFullYear(),_docId=null;

// ═══ SERVER API ═══
async function api(url,opts={}){const r=await fetch('/api'+url,{credentials:'include',headers:{'Content-Type':'application/json'},...opts});if(!r.ok){const e=await r.json().catch(()=>({error:r.statusText}));throw Object.assign(new Error(e.error||r.statusText),{status:r.status})}return r.json()}

// Merge server-returned keys into localStorage (decrypts server-side PHI)
function mergeServerKeys(keys){if(!keys)return;for(const[k,entry]of Object.entries(keys)){if(entry&&entry.v!==undefined){LS.set(k,entry.v)}}}

// ═══ AUTH ═══
function switchLoginTab(tab,btn){document.querySelectorAll('.ltab').forEach(b=>b.classList.remove('active'));btn.classList.add('active');document.getElementById('login-patient').style.display=tab==='patient'?'block':'none';document.getElementById('login-lab').style.display=tab==='lab'?'block':'none'}

window.addEventListener('DOMContentLoaded',async()=>{
  await SecureStore.readyOr({timeoutMs: 1500}); // hydrate local PHI before first read
  // Hide splash screen
  setTimeout(()=>{const sp=document.getElementById('splash');if(sp){sp.style.opacity='0';sp.style.visibility='hidden';setTimeout(()=>sp.remove(),500)}},1600);
  const b=document.getElementById('conn-banner');
  // Stay-logged-in: try to reopen straight into the account BEFORE any
  // early-return below — previously the local-data banner check returned
  // first and the restore never ran in the native app.
  tryRestoreSession();
  // First check local data
  const hasLocal=LS.keys('pat_').length>0||LS.keys('doc_').filter(k=>!k.startsWith('doc_email')).length>0;
  if(hasLocal){b.textContent='🔗 Connected to Doctor Software';b.className='conn-banner';return}
  // No local data — check if server is reachable
  try{await api('/health');b.textContent='🟢 Server connected — log in to sync your data';b.className='conn-banner'}
  catch(e){b.textContent='⚠ Doctor Software not connected — data shared when served from same server';b.className='conn-banner warn'}
  // Default the booking form's date range: today onward, 1 year out.
  try{
    const d=document.getElementById('appt-req-date');
    if(d){const today=new Date().toISOString().slice(0,10);d.min=today;d.max=new Date(Date.now()+365*86400000).toISOString().slice(0,10);}
  }catch(e){}
});

// Find which doctor owns a patient
function findDoctorForPatient(pat){
  // If the patient record has a docId, use it directly — the doctor's
  // profile may not be in localStorage (store-login only syncs patient data)
  // but the docId is still valid as a key for file-based stores.
  if(pat.docId)return pat.docId;
  // Scan all doctor keys in localStorage as fallback
  const docKeys=LS.keys('doc_').filter(k=>!k.startsWith('doc_email'));
  for(const dk of docKeys){
    const patKeys=LS.keys('pat_');
    for(const pk of patKeys){const p=LS.get(pk);if(p&&p.docId===dk)return dk}
  }
  return docKeys[0]||null;
}

async function doLogin(){
  const btn=document.querySelector('#login-patient .log-btn');
  if(window.Busy&&Busy.isBusy(btn))return;
  const run=async()=>{
  const mrn=v('li-mrn'),pass=v('li-pass');
  const errEl=document.getElementById('pat-login-err');
  if(!mrn||!pass){showErr(errEl,'Enter MRN and password.');return}
  // v2.5: track WHY login failed so the messages below are honest instead
  // of the old blanket "No patient accounts exist yet" (which fired for
  // wrong passwords AND offline phones alike).
  let sawServer=false,wrongCreds=false,statusErr=null;
  const netDown=e=>/failed to fetch|networkerror|network request failed|load failed|timed?\s?out/i.test(String(e&&e.message||e));
  // An HTTP status means the server ANSWERED — surface its real reason instead of
  // blaming the password (429 lockout, 5xx outage, 403 pending approval).
  const loginMsg=e=>{const s=e&&e.status;
    if(s===429)return 'Too many attempts. Wait a few minutes and try again.';
    if(s>=500)return 'The clinic server had a problem (HTTP '+s+'). Your credentials may still be correct — try again shortly.';
    return (e&&e.message)||('Sign-in failed'+(s?' (HTTP '+s+')':''));};
  // ── 1. Try shared JSON store login (most reliable cross-app method) ──
  try{
    const result=await api('/sync/store-login',{method:'POST',body:JSON.stringify({mrn, password:pass})});
    if(result&&result.ok&&result.patient){
      const pat={...result.patient,pass:undefined,passPlain:undefined};
      LS.set('pat_'+mrn,pat);
      currentPat=pat;_docId=findDoctorForPatient(pat);
      finishPatientLogin(pat,true);
      return;
    }
    sawServer=true;
  }catch(e){if(e&&e.status){sawServer=true;if(e.status===401||e.status===403)wrongCreds=true;else statusErr=statusErr||e}else if(!netDown(e)){sawServer=true;statusErr=statusErr||e}}
  // ── 2. Try server login (sql.js DB) ──
  try{
    const result=await api('/sync/patient-login',{method:'POST',body:JSON.stringify({mrn, password:pass})});
    if(result&&result.ok&&result.keys){
      mergeServerKeys(result.keys);
      const pat=LS.get('pat_'+mrn);
      if(pat){
        currentPat=pat;_docId=findDoctorForPatient(pat);
        finishPatientLogin(pat,true);
        return;
      }
    }
    sawServer=true;
  }catch(e){if(e&&e.status){sawServer=true;if(e.status===401||e.status===403)wrongCreds=true;else statusErr=statusErr||e}else if(!netDown(e)){sawServer=true;statusErr=statusErr||e}}
  // ── 3. Local fallback (offline mode) ──
  let pat=null;
  if(LS.get('pat_'+mrn))pat=LS.get('pat_'+mrn);
  else{const keys=LS.keys('pat_');for(const k of keys){const p=LS.get(k);if(p&&p.mrn&&p.mrn.toLowerCase()===mrn.toLowerCase()){pat=p;break}}}
  if(!pat){
    if(statusErr){showErr(errEl,loginMsg(statusErr));return}
    if(wrongCreds)showErr(errEl,'Wrong MRN or password. Check the slip your doctor gave you and try again.');
    else if(sawServer)showErr(errEl,'No account found for that MRN on the clinic server. Ask your doctor to register you.');
    else showErr(errEl,"Can't reach the clinic server, and this device has no saved copy of this account. Connect to the internet once (Wi-Fi or mobile data) to log in for the first time.");
    return;
  }
  if(pat.pass&&pat.pass.startsWith('pbkdf2v2:')){
    if(!await verifyPBKDF2v2(pass,pat.pass)){showErr(errEl,'Wrong password.');return}
  }else if(pat.pass&&pat.pass.startsWith('pbkdf2:')){
    if(!await verifyPBKDF2(pass,pat.pass)){showErr(errEl,'Wrong password.');return}
  }else{
    // Never compare plain-text passwords. Online sign-in upgrades the record.
    showErr(errEl,'This device needs one internet sign-in to update the saved account. Connect to the internet and try again.');return;
  }
  delete pat.passPlain;
  currentPat=pat;_docId=findDoctorForPatient(pat);
  finishPatientLogin(pat,false);
  };
  if(window.Busy)Busy.btn(btn,run);else run();
}

// Shared post-login: enter the app + honor the Stay signed-in checkbox.
function finishPatientLogin(pat, viaServer){
  document.getElementById('screen-login').style.display='none';
  document.getElementById('app-shell').style.display='flex';
  document.getElementById('cal-greeting').textContent='Hello, '+pat.name?.split(' ')[0]+' 👋';
  document.getElementById('cal-phase').textContent=(pat.phase||'Treatment')+(pat.diag?' · '+pat.diag:'');
  document.getElementById('cal-today-badge').textContent=new Date().toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
  renderCalendar();
  // v2.5.1: welcome card — greets the patient by name with glanceable stats.
  try{
    const wc=document.getElementById('pat-welcome-card');
    if(wc){
      wc.style.display='flex';
      const fn=(pat.name||'').split(' ')[0]||'';
      const hr=new Date().getHours();
      const daypart=hr<12?'Good morning':hr<17?'Good afternoon':'Good evening';
      const tEl=wc.querySelector('.welcome-title');
      if(tEl)tEl.textContent=fn?`${daypart}, ${fn}`:'Hello 👋';
      const sEl=wc.querySelector('.welcome-sub');
      if(sEl)sEl.textContent=(pat.phase||'Treatment')+(pat.diag?' · '+pat.diag:' · Stay on top of your symptoms');
      // counts: symptom logs total, active meds, scheduled/queued appointments
      let logCount=0;try{const p=pat.mrn;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&(k==='log_'+p+'_'+new Date().toISOString().slice(0,8)+'%'||k.startsWith('log_'+p+'_')))logCount++;}}catch(e){}
      let medCount=0;try{const ra=_remindAll();medCount=Object.keys(ra).filter(id=>ra[id].enabled).length;}catch(e){}
      let apptCount=0;try{const ap=LS.get('appts_'+pat.mrn)||[];apptCount=ap.filter(a=>a.status==='Scheduled'||a.status==='Requested').length;}catch(e){}
      const n1=document.getElementById('wc-logs');if(n1)n1.textContent=logCount;
      const n2=document.getElementById('wc-meds');if(n2)n2.textContent=medCount;
      const n3=document.getElementById('wc-appts');if(n3)n3.textContent=apptCount;
    }
  }catch(e){}
  checkPendingPCR();
  try{setupMedReminders();}catch(e){}   // v2.5: (re)build reminders + device alarms on every login
  const b=document.getElementById('conn-banner');
  if(b){b.textContent=viaServer?'🔗 Connected to Doctor Software':'🔗 Offline mode — data will sync when the server is reachable';b.className='conn-banner';}
  try{
    const cb=document.getElementById('stay-signed-in');
    if(cb&&cb.checked&&window.VxSession){
      VxSession.remember({kind:'patient',mrn:pat.mrn,name:pat.name||''});
      // Native WebView storage is sometimes cleared between visits — keep a
      // plain (non-PHI) pointer in unencrypted localStorage as a fallback so
      // the app can still reopen straight into the account.
      try{localStorage.setItem('current_patient',JSON.stringify({mrn:pat.mrn,docId:pat.docId||_docId||'',at:Date.now()}));}catch(e){}
    }
    else if(window.VxSession){
      VxSession.forget();
      try{localStorage.removeItem('current_patient');}catch(e){}
    }
  }catch(e){}
}

// v2.5: honest expired-session handling — a 401 on a request that carried a
// token means the 30-day session finally ended (or was revoked). Return to
// the login screen with a clear message instead of the old confusion.
window.addEventListener('veltruvia:session-expired',function(){
  if(!currentPat)return;
  currentPat=null;
  try{document.getElementById('app-shell').style.display='none';}catch(e){}
  try{document.getElementById('screen-login').style.display='block';}catch(e){}
  try{const errEl=document.getElementById('pat-login-err');if(errEl)showErr(errEl,'Your session has expired — please log in again.');}catch(e){}
});

// Reopen → skip login when the user chose Stay signed-in. Uses the existing
// session (cookie in web/Electron, Bearer token in native apps) — never a
// password retry, so lockout counters are untouched.
async function tryRestoreSession(){
  try{
    if(!window.VxSession)return;
    let mrn=null;
    const who=VxSession.restore();
    if(who&&who.kind==='patient'&&who.mrn)mrn=who.mrn;
    if(!mrn){
      // Fallback pointer written at login (survives SecureStore hiccups in
      // the native WebView). Contains only MRN/docId — no PHI, no password.
      try{const cp=JSON.parse(localStorage.getItem('current_patient')||'null');if(cp&&cp.mrn)mrn=cp.mrn;}catch(e){}
    }
    if(!mrn)return;
    let pat=LS.get('pat_'+mrn);
    let viaServer=false;
    if(pat){
      try{
        const r=await api('/sync/patient');
        if(r&&r.ok&&r.keys){mergeServerKeys(r.keys);pat=LS.get('pat_'+mrn)||pat;viaServer=true;}
      }catch(e){/* offline or session expired — restore locally */}
    } else {
      // No local profile: try pulling from the server session alone.
      try{
        const r=await api('/sync/patient');
        if(r&&r.ok&&r.keys){mergeServerKeys(r.keys);pat=LS.get('pat_'+mrn);viaServer=true;}
      }catch(e){}
    }
    if(!pat)return;
    currentPat=pat;_docId=findDoctorForPatient(pat);
    // We already know who this is — skip the rest of the splash delay.
    try{const sp=document.getElementById('splash');if(sp){sp.style.opacity='0';sp.style.visibility='hidden';setTimeout(()=>sp.remove(),400);}}catch(e){}
    finishPatientLogin(pat,viaServer);
  }catch(e){/* never block manual login over restore */}
}

async function verifyPBKDF2(input,stored){
  if(!stored||!stored.startsWith('pbkdf2:'))return input===stored;
  const[,saltB64,hashB64]=stored.split(':');
  const enc=new TextEncoder();
  const salt=Uint8Array.from(atob(saltB64),c=>c.charCodeAt(0));
  const keyMaterial=await crypto.subtle.importKey('raw',enc.encode(input),{name:'PBKDF2'},false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:100000,hash:'SHA-512'},keyMaterial,512);
  return btoa(String.fromCharCode(...new Uint8Array(bits)))===hashB64;
}
async function verifyPBKDF2v2(input,stored){
  // Server format: pbkdf2v2:<iterations>:<salt_b64url>:<hash_b64>
  if(!stored||!stored.startsWith('pbkdf2v2:'))return input===stored;
  const[,iterStr,saltB64,hashB64]=stored.split(':');
  const iterations=parseInt(iterStr,10);
  if(!saltB64||!hashB64||!iterations)return false;
  const enc=new TextEncoder();
  const pad=saltB64.replace(/-/g,'+').replace(/_/g,'/');
  const salt=Uint8Array.from(atob(pad),c=>c.charCodeAt(0));
  const keyMaterial=await crypto.subtle.importKey('raw',enc.encode(input),{name:'PBKDF2'},false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations,hash:'SHA-256'},keyMaterial,256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)))===hashB64;
}
async function verifyLabPassword(input,stored){
  if(!stored)return false;
  if(stored.startsWith('pbkdf2v2:'))return verifyPBKDF2v2(input,stored);
  if(stored.startsWith('pbkdf2:'))return verifyPBKDF2(input,stored);
  return input===stored;
}

function showErr(el,msg){el.textContent=msg;el.style.display='block';setTimeout(()=>{if(el)el.style.display='none'},6000)}

function checkPatientAccounts(){
  const keys=LS.keys('pat_');const el=document.getElementById('pat-accounts-list');
  if(!keys.length){el.innerHTML='<div class="iv-73e7884c">No patient accounts found.</div>';return}
  el.innerHTML=keys.slice(0,8).map(k=>{const p=LS.get(k);return p?`<div data-action="setval:li-mrn,${escAttr(p.mrn)}" class="iv-c22c27b0"><strong>${esc(p.name)}</strong> <span class="iv-4b81ad09">${p.mrn}</span></div>`:''}).join('');
  if(keys.length===1){const p=LS.get(keys[0]);if(p)document.getElementById('li-mrn').value=p.mrn}
}

// Lab login
async function doLabLogin(){
  const user=v('li-lab-user'),pass=v('li-lab-pass');
  const errEl=document.getElementById('lab-login-err');
  if(!user||!pass){showErr(errEl,'Enter username and password.');return}
  // ── Try server login first ──
  try{
    const result=await api('/sync/lab-login',{method:'POST',body:JSON.stringify({username:user, password:pass})});
    if(result&&result.ok&&result.keys){
      mergeServerKeys(result.keys);
      let foundLab=null,foundDocId=null;
      for(const k of LS.keys('lab_')){const lab=LS.get(k);if(lab&&lab.username===user){foundLab=lab;foundDocId=k.split('_')[1];break}}
      if(foundLab){
        currentLab=foundLab;_docId=foundDocId;
        document.getElementById('screen-login').style.display='none';
        document.getElementById('app-shell').style.display='none';
        document.getElementById('screen-lab').style.display='block';
        refreshLabTasks();
        const b=document.getElementById('conn-banner');b.textContent='🔗 Connected to Doctor Software';b.className='conn-banner';
        return;
      }
    }
  }catch(e){/* Server unreachable or invalid — try local fallback */}
  // ── Local fallback (offline or server unreachable) ──
  let foundLab=null,foundDocId=null;
  for(const k of LS.keys('lab_')){const lab=LS.get(k);if(lab&&lab.username===user&&(await verifyLabPassword(pass,lab.password))){foundLab=lab;foundDocId=k.split('_')[1];break}}
  if(!foundLab){showErr(errEl,'No matching lab account found.');return}
  currentLab=foundLab;_docId=foundDocId;
  document.getElementById('screen-login').style.display='none';
  document.getElementById('app-shell').style.display='none';
  document.getElementById('screen-lab').style.display='block';
  refreshLabTasks();
}
function checkLabAccounts(){
  const keys=LS.keys('lab_');const el=document.getElementById('lab-accounts-list');
  if(!keys.length){el.innerHTML='<div class="iv-73e7884c">No lab accounts found.</div>';return}
  el.innerHTML=keys.slice(0,5).map(k=>{const l=LS.get(k);return l?`<div data-action="setval:li-lab-user,${escAttr(l.username)}" class="iv-c22c27b0"><strong>${esc(l.name)}</strong> <span class="iv-4b81ad09">${l.username}</span></div>`:''}).join('');
}
// ═══ THEME TOGGLE ═══
function toggleTheme(){
  const html=document.documentElement;
  const current=html.getAttribute('data-theme')||'dark';
  const next=current==='dark'?'light':'dark';
  html.setAttribute('data-theme',next);
  localStorage.setItem('onco_patient_theme',next);
  updateThemeUI(next);
}
function updateThemeUI(theme){
  const icon=document.getElementById('theme-icon');
  const label=document.getElementById('theme-label');
  const track=document.getElementById('theme-track');
  const thumb=document.getElementById('theme-thumb');
  if(!icon)return;
  if(theme==='dark'){
    icon.textContent='🌙';label.textContent='Dark Mode';track.style.background='var(--green)';thumb.style.transform='translateX(0)';
  }else{
    icon.textContent='☀️';label.textContent='Light Mode';track.style.background='var(--green2)';thumb.style.transform='translateX(18px)';
  }
}
(function(){
  const saved=localStorage.getItem('onco_patient_theme')||'dark';
  document.documentElement.setAttribute('data-theme',saved);
  document.addEventListener('DOMContentLoaded',()=>updateThemeUI(saved));
})();
function doLogout(){
  // Revoke session server-side
  fetch('/api/auth/logout',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'}}).catch(()=>{});
  if(window.VxSession)VxSession.forget();
  currentPat=null;currentLab=null;_docId=null;
  document.getElementById('screen-login').style.display='flex';
  document.getElementById('app-shell').style.display='none';
  document.getElementById('screen-lab').style.display='none';
}
// ── Stay signed in ────────────────────────────────────────────────
// No client-side idle logout: the “stay signed in on this device” promise
// means the app reopens straight into the account. The server session is
// long-lived (30 days, sliding) and the UI restores it below on boot.
// Session security: revalidate on tab visibility change — this also lets the
// server slide the session expiry forward for active users.
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&(currentPat||currentLab)){
    const endpoint=currentPat?'/api/sync/patient':'/api/sync/lab';
    fetch(endpoint,{credentials:'include'}).catch(()=>{});
    // v2.8: re-arm the native appointment alarms on every return to the app.
    // A tablet has no Web Push, so the device is the only scheduler it has.
    try{if(currentPat)scheduleNativeAppointmentReminders();}catch(e){}
  }
});

// ═══ PASSWORD CHANGE APPROVAL ═══
async function checkPendingPCR(){
  try{
    const r=await api('/sync/patient/password-change-pending');
    const banner=document.getElementById('pat-pcr-banner');
    if(r.ok&&r.requests&&r.requests.length>0){
      banner.style.display='block';
      window._pcrRequests=r.requests;
    }else{banner.style.display='none';}
  }catch(e){document.getElementById('pat-pcr-banner').style.display='none';}
}

async function approvePCR(){
  const otp=v('pcr-otp');
  const errEl=document.getElementById('pcr-err');
  const okEl=document.getElementById('pcr-ok');
  errEl.style.display='none';okEl.style.display='none';
  if(!otp||otp.length!==6){showErr(errEl,'Enter the 6-digit OTP code.');return;}
  const reqs=window._pcrRequests||[];
  if(!reqs.length){showErr(errEl,'No pending requests found.');return;}
  const req=reqs[0];
  try{
    const r=await api('/sync/patient/password-change-approve',{method:'POST',body:JSON.stringify({requestId:req.id,otp})});
    if(r.ok){
      okEl.style.display='block';
      okEl.textContent='✅ '+r.message;
      errEl.style.display='none';
      document.getElementById('pcr-otp').value='';
      window._pcrRequests=[];
      document.getElementById('pat-pcr-banner').style.display='none';
      // Capture the single-use reset token and let the patient set their own password.
      window._pcrResetToken=r.resetToken;
      window._pcrRequestId=req.id;
      const otpBlock=document.querySelector('#pcr-content > div');
      if(otpBlock) otpBlock.style.display='none';
      const setpw=document.getElementById('pcr-setpw');
      if(setpw) setpw.style.display='block';
    }
  }catch(e){showErr(errEl,e.message);}
}

async function setPCRPassword(){
  const errEl=document.getElementById('pcr-setpw-err');
  const okEl=document.getElementById('pcr-setpw-ok');
  errEl.style.display='none';okEl.style.display='none';
  const np=v('pcr-newpw');
  const cp=v('pcr-confirmpw');
  if(!np||np.length<8){showErr(errEl,'Password must be at least 8 characters.');return;}
  if(np!==cp){showErr(errEl,'Passwords do not match.');return;}
  const token=window._pcrResetToken;
  const requestId=window._pcrRequestId;
  if(!token||!requestId){showErr(errEl,'No approved request found. Approve again.');return;}
  try{
    const r=await api('/sync/patient/password-change-set',{method:'POST',body:JSON.stringify({requestId,resetToken:token,newPassword:np})});
    if(r.ok){
      okEl.style.display='block';
      okEl.textContent='✅ '+r.message;
      document.getElementById('pcr-newpw').value='';
      document.getElementById('pcr-confirmpw').value='';
      window._pcrResetToken=null;
      window._pcrRequestId=null;
    }
  }catch(e){showErr(errEl,e.message);}
}

// ═══ NAVIGATION ═══
function goScreen(name){
  document.querySelectorAll('#app-shell .screen').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.bottom-nav .nav-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById('screen-'+name).classList.add('active');
  document.getElementById('nav-'+name).classList.add('active');
  if(name==='treatment')renderTreatmentPlan();
  if(name==='visits')renderVisits();
  if(name==='appointments')renderPatientAppointments();
  if(name==='rx')renderPatientRx();
  if(name==='messages')renderChat();
  if(name==='profile')renderProfile();
}

// ═══ CALENDAR ═══
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function renderCalendar(){
  const grid=document.getElementById('cal-grid');
  const title=document.getElementById('cal-title');
  title.textContent=MONTHS[calMonth]+' '+calYear;
  let html=DAYS.map(d=>`<div class="cal-head">${d}</div>`).join('');
  const first=new Date(calYear,calMonth,1).getDay();
  const days=new Date(calYear,calMonth+1,0).getDate();
  const today=new Date();
  for(let i=0;i<first;i++)html+='<div class="cal-day empty"></div>';
  for(let d=1;d<=days;d++){
    const ds=`${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const hasLog=currentPat&&LS.get('log_'+currentPat.mrn+'_'+ds);
    const isToday=d===today.getDate()&&calMonth===today.getMonth()&&calYear===today.getFullYear();
    const hasAppt=currentPat&&(LS.get('appts_'+currentPat.mrn)||[]).some(a=>a.date===ds);
    const dots=(hasLog||hasAppt)?'<div class="iv-a791db90">'+(hasLog?'<span class="iv-93a65582"></span>':'')+(hasAppt?'<span class="iv-ecb81c68"></span>':'')+'</div>':'';
    html+='<div class="cal-day'+(isToday?' today':'')+(hasLog?' has-log':'')+'" data-action="viewDayLog:"+ds+">'+d+dots+'</div>';
  }
  grid.innerHTML=html;
}

// ═══════════════════════════════════════════════════════════════
// APPOINTMENT BOOKING
// ═══════════════════════════════════════════════════════════════
let _slotData={},_slotDateIdx=0,_selectedSlot=null;

function switchApptTab(tab){
  document.getElementById('appt-book-panel').style.display=tab==='book'?'block':'none';
  document.getElementById('appt-my-panel').style.display=tab==='my'?'block':'none';
  document.getElementById('appt-tab-book').style.background=tab==='book'?'var(--green)':'var(--surface)';
  document.getElementById('appt-tab-book').style.color=tab==='book'?'#fff':'var(--text)';
  document.getElementById('appt-tab-my').style.background=tab==='my'?'var(--green)':'var(--surface)';
  document.getElementById('appt-tab-my').style.color=tab==='my'?'#fff':'var(--text)';
  if(tab==='my')renderMyAppts();
}

async function renderPatientAppointments(){
  _slotData={};
  // Try shared store with docId first (works in desktop mode without auth)
  if(_docId){
    try{
      const r=await api('/sync/get-slots/'+_docId+'?days=30');
      if(r.ok&&r.slots&&Object.keys(r.slots).length){_slotData=r.slots;}
    }catch(e){}
  }
  // If no slots yet, try get-slots-all (aggregates all doctors + defaults)
  if(!Object.keys(_slotData).length){
    try{
      const r=await api('/sync/get-slots-all?days=30');
      if(r.ok&&r.slots&&Object.keys(r.slots).length){_slotData=r.slots;}
    }catch(e){}
  }
  // Fallback: try server DB
  if(!Object.keys(_slotData).length){
    try{
      const r=await api('/schedule/slots?days=30');
      if(r.ok&&r.slots&&Object.keys(r.slots).length)_slotData=r.slots;
    }catch(e){}
  }
  _slotDateIdx=0;_selectedSlot=null;
  renderSlotDate();
  // Keep the Join Video Call button visible. The patient can always type the
  // room code from the doctor, even when no room is listed for this account.
  const vcBtn=document.getElementById('video-call-btn-container');
  if(vcBtn)vcBtn.style.display='block';
}

function slotNav(dir){_slotDateIdx+=dir;if(_slotDateIdx<0)_slotDateIdx=0;_selectedSlot=null;renderSlotDate()}

function renderSlotDate(){
  const d=new Date();d.setDate(d.getDate()+_slotDateIdx);
  const ds=d.toISOString().slice(0,10);
  const label=d.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
  document.getElementById('slot-date-label').textContent=label;
  const slots=_slotData[ds]||[];
  const el=document.getElementById('slot-list');
  const empty=document.getElementById('slot-empty');
  const info=document.getElementById('slot-selected-info');
  if(!slots.length){
    el.innerHTML='';
    const hasAnySlots=Object.keys(_slotData).length>0;
    if(hasAnySlots){
      empty.textContent='No available slots on this date. Try another day.';
    }else{
      empty.textContent='No availability configured yet. Your doctor needs to set their schedule.';
    }
    empty.style.display='block';info.style.display='none';return
  }
  empty.style.display='none';
  // v2.6: visible selection state — slots start BLUE (available), the picked
  // one turns GRAY so the patient can see exactly what they are about to book.
  el.innerHTML=slots.map(s=>{
    const sel=_selectedSlot&&_selectedSlot.date===ds&&_selectedSlot.time===s.time;
    const bg=sel?'var(--text-dim)':'var(--blue)';
    return `<button data-action="selectSlot:${ds},${s.time},${s.endTime},${s.duration}" class="${sel?'iv-81789f0a':'iv-51086b7a'}">${s.time}</button>`;}).join('');
}

function selectSlot(date,time,endTime,dur){
  _selectedSlot={date,time,endTime,duration:parseInt(dur)};
  renderSlotDate(); // repaint so the chosen slot shows gray immediately
  document.getElementById('slot-selected-info').style.display='block';
  const d=new Date(date+'T00:00:00');
  document.getElementById('slot-selected-details').innerHTML=`<div class="iv-4e420aff"><span class="iv-7026cc0f">📅 ${d.toLocaleDateString('en-US',{weekday:'short',month:'long',day:'numeric'})}</span></div><div><span class="iv-8de34d79">⏰ ${time} — ${endTime}</span></div><div class="iv-627512f7">Duration: ${dur} min</div>`;
}

async function confirmBookAppt(){
  if(!_selectedSlot)return AppDialog.alert('Select a time slot first');
  const btn=document.querySelector('[data-action="confirmBookAppt"]');
  const run=async()=>{
  const type=document.getElementById('book-appt-type').value;
  const notes=document.getElementById('book-appt-notes').value;
  // v2.6.1: ONE booking = ONE record. The DB calendar is the source of truth;
  // the shared store only mirrors the request as 'Requested' (with a ref to the
  // calendar row id) so the doctor's offline-capable list still shows it.
  // Previously the store said 'Scheduled' while the calendar said 'pending',
  // so doctor confirmations never reconciled and patients saw duplicates.
  let stored=false;
  let bookingId=null;
  try{
    const r=await api('/schedule/book',{method:'POST',body:JSON.stringify({date:_selectedSlot.date,startTime:_selectedSlot.time,type,notes})});
    if(r.ok){bookingId=r.appointment&&r.appointment.id;AppDialog.alert('✅ '+r.message)}
    else{
      AppDialog.alert('⚠️ '+(r.error||'This slot could not be booked')+'\n\nYour request is saved and your doctor can see it — pick another time if needed.');
      _selectedSlot=null;document.getElementById('slot-selected-info').style.display='none';renderSlotDate();return;
    }
  }catch(e){
    // Network failure vs server refusal are very different situations — say
    // which one happened instead of always claiming the server was down.
    const offline=!e||/failed to fetch|networkerror|load failed|timed?\s?out|internet/i.test(e.message||'');
    if(offline){
      AppDialog.alert('⚠️ No internet connection right now. Your appointment is saved on this device and will sync later — check My Appts.');
    }else{
      AppDialog.alert('⚠️ '+(e.message||'Booking failed')+"\n\nYour request is saved and your doctor can see it in their software.");
    }
  }
  try{
    await api('/sync/save-appointment',{method:'POST',body:JSON.stringify({mrn:currentPat.mrn,appointment:{date:_selectedSlot.date,time:_selectedSlot.time,type,notes,status:'Requested',bookingId:bookingId,createdAt:Date.now()}})});
    stored=true;
  }catch(e){console.warn('[appt] shared-store mirror failed:',e.message)}
  _selectedSlot=null;
  document.getElementById('slot-selected-info').style.display='none';
  // Refresh slots
  try{
    const url=_docId?'/sync/get-slots/'+_docId+'?days=30':'/sync/get-slots-all?days=30';
    const sr=await api(url);if(sr.ok&&sr.slots)_slotData=sr.slots;
  }catch(e){}
  renderSlotDate();
  };
  if(window.Busy)Busy.btn(btn,run);else run();
}

async function renderMyAppts(){
  const el=document.getElementById('my-appt-list');
  // Try authenticated schedule API first, then fall back to shared appointments store
  let appts=[];
  try{
    const r=await api('/schedule/my-appointments');
    if(r.ok&&r.appointments&&r.appointments.length)appts=r.appointments;
  }catch(e){}
  if(!appts.length){
    try{
      const r=await api('/sync/get-appointments/'+currentPat.mrn);
      if(r&&r.ok&&r.appointments)appts=r.appointments;
    }catch(e){}
  }
  if(!appts.length){el.innerHTML='<div class="empty-card">No upcoming appointments.</div>';return}
  // v2.6.1: remember which list each appointment came from so the Cancel
  // button can address the right backend (db:<calendar id> vs store:<index>).
  const dbIds=new Set(appts.filter(a=>a.id).map(a=>a.id));
  const statusColors={pending:'var(--orange)',confirmed:'var(--green)',cancelled:'var(--red)',completed:'var(--blue)',Scheduled:'var(--blue)',Requested:'var(--orange)',Confirmed:'var(--green)',Declined:'var(--red)'};
  el.innerHTML=appts.sort((a,b)=>new Date(b.date)-new Date(a.date)).map(a=>{
    if(!a.id){const idx=(LS.get('appts_'+currentPat.mrn)||[]).findIndex(x=>x.date===a.date&&x.time===a.time&&x.type===a.type&&(x.status||'Scheduled')===a.status);if(idx>=0)a._storeIdx=idx;}
    else a._storeIdx=undefined;
    const d=new Date((a.date||'')+'T00:00:00');
    const status=(a.status||'').toLowerCase();
    const canCancel=status==='pending'||status==='confirmed'||status==='scheduled';
    const displayType=a.type||'Follow-up';
    const displayTime=a.start_time||a.time||'';
    const displayStatus=a.status||'Scheduled';
    return `<div class="info-card iv-fdf33f23">
      <div class="iv-0d971c0c">
        <div><div class="iv-4aaa2433">${esc(displayType)}</div><div class="iv-865c33f0">${a.date?d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}):''} ${displayTime}</div></div>
        <span class="badge ${(()=>{const d=String(displayStatus||'').toLowerCase();return d==='pending'||d==='requested'?'iv-cddcf368':d==='confirmed'?'iv-05f1b726':d==='cancelled'||d==='declined'?'iv-c436e2ee':d==='completed'||d==='scheduled'?'iv-254d946c':'iv-7223f585'})()}">${displayStatus}</span>
      </div>
      ${canCancel?`<button data-action="cancelPatAppt:${a.id?'db:'+a.id:'store:'+((a._storeIdx!==undefined)?a._storeIdx:appts.indexOf(a))}" class="iv-a2ec8f28">Cancel</button>`:''}
    </div>`;
  }).join('');
}

async function cancelPatAppt(ref){
  if(!ref){AppDialog.alert('This appointment was created before the cancel feature existed — ask your doctor to cancel or reschedule it.');return}
  if(!await AppDialog.confirm('Cancel this appointment?',{danger:true}))return;
  const [kind,id]=ref.split(' ');
  if(kind==='db'){
    // Calendar booking: server cancel (notification + free slot included).
    try{
      const r=await api('/schedule/cancel',{method:'POST',body:JSON.stringify({appointmentId:id})});
      if(r.ok){AppDialog.alert('✅ Appointment cancelled');renderMyAppts()}
      else AppDialog.alert((r&&r.error)||('Cancel failed ('+(r&&r.status)+')'));
    }catch(e){AppDialog.alert(e.message)}
  }else{
    // Store-based appointment: mark Cancelled locally, then push — the
    // doctor's list and the slot generator both treat Cancelled as free.
    for(let i=0;i<3;i++){
      try{
        const idx=parseInt(id,10);
        const r=await api('/sync/get-appointments/'+currentPat.mrn);
        const appts=(r&&r.ok&&r.appointments)||[];
        if(!appts[idx]){AppDialog.alert('Appointment not found — it may already be cancelled.');renderMyAppts();return}
        appts[idx].status='Cancelled';appts[idx].cancelledAt=new Date().toISOString();
        await api('/sync/update-appointment',{method:'POST',body:JSON.stringify({mrn:currentPat.mrn,index:idx,status:'Cancelled'})});
        LS.set('appts_'+currentPat.mrn,appts);
        AppDialog.alert('✅ Appointment cancelled');renderMyAppts();return;
      }catch(e){/* retry offline */ await new Promise(r=>setTimeout(r,800))}
    }
    AppDialog.alert('No internet right now — tap Cancel again when you are back online.');
  }
}

// ═══════════════════════════════════════════════════════════════
// PATIENT PRESCRIPTIONS
// ═══════════════════════════════════════════════════════════════
// ═══ PATIENT PRESCRIPTIONS (v2.4 — paper-Rx layout + Add Prescription tab) ═══
let _rxTab='list';
function rRxPatientTab(tab){_rxTab=tab;renderPatientRx();}
// "0-0-1" (morning-afternoon-night) pattern → plain English
function _rxPattern(rx){
  const t=String(rx.timing||'').match(/^(\d)-(\d)-(\d)$/);
  if(!t)return null;
  const words=[];
  if(+t[1])words.push(t[1]+' in the morning');
  if(+t[2])words.push(t[2]+' in the afternoon');
  if(+t[3])words.push(t[3]+' at night');
  return words.length?words.join(' · '):null;
}
function _rxWhenText(rx){const parts=[];const p=_rxPattern(rx);if(rx.whenToTake)parts.push(rx.whenToTake);if(p)parts.push(p);return parts.join(' · ');}
function rxAddFormHtml(){
  return `
  <div class="info-card">
    <div class="info-card-title">➕ Add a medicine you take</div>
    <div class="iv-03cb8bc1">Record a prescription from any doctor (paper slips count) or a supplement you take. Your doctor can see it too.</div>
    <div class="fg"><label>Medicine name *</label><input id="sx-name" placeholder="e.g. DUVANTA 20" class="iv-a484feb8"></div>
    <div class="fg"><label>Composition (optional)</label><input id="sx-comp" placeholder="e.g. Duloxetine 20 mg"></div>
    <div class="fg"><label>When to take — Morning - Afternoon - Night</label>
      <div class="iv-25b52886">
        <input id="sx-m" type="number" min="0" max="4" placeholder="0" class="iv-f31991dc">
        <span class="iv-73e7884c">-</span>
        <input id="sx-a" type="number" min="0" max="4" placeholder="0" class="iv-f31991dc">
        <span class="iv-73e7884c">-</span>
        <input id="sx-n" type="number" min="0" max="4" placeholder="0" class="iv-f31991dc">
        <span class="iv-808b6c5f">M - A - N</span>
      </div>
    </div>
    <div class="fg"><label>Take it</label><select id="sx-when"><option value="">—</option><option>Before food</option><option>After food</option><option>Empty stomach</option><option>With milk</option><option>At bedtime</option></select></div>
    <div class="fg"><label>How long</label><input id="sx-dur" placeholder="e.g. 10 days"></div>
    <div class="fg"><label>Notes (optional)</label><textarea id="sx-notes" rows="2" placeholder="Anything else about this medicine..."></textarea></div>
    <button class="big-btn log-btn" data-action="saveSelfRx">💾 Save Medicine</button>
  </div>`;
}
async function saveSelfRx(){
  if(!currentPat)return;
  const name=v('sx-name');
  if(!name){AppDialog.alert('Enter the medicine name.');return}
  const mRaw=v('sx-m'),aRaw=v('sx-a'),nRaw=v('sx-n');
  const timing=(mRaw||aRaw||nRaw)?`${parseInt(mRaw||'0',10)}-${parseInt(aRaw||'0',10)}-${parseInt(nRaw||'0',10)}`:'';
  const rx={id:'self-'+Date.now().toString(36),medication:name.toUpperCase(),composition:v('sx-comp'),timing,whenToTake:v('sx-when'),duration:v('sx-dur'),instructions:v('sx-notes'),dosage:timing||'—',frequency:v('sx-when')||'',status:'active',selfAdded:true,prescribedDate:new Date().toISOString().slice(0,10)};
  const arr=LS.get('selfrx_'+currentPat.mrn)||[];arr.unshift(rx);LS.set('selfrx_'+currentPat.mrn,arr);
  // Best-effort server sync so the doctor's software can see it too.
  try{await api('/sync/patient',{method:'PUT',body:JSON.stringify({changes:{['selfrx_'+currentPat.mrn]:arr}})})}catch(e){console.warn('[selfrx] push failed:',e.message)}
  _rxTab='list';renderPatientRx();
  showToast('✅ '+rx.medication+' saved');
}
function selfRxDelete(id){
  const arr=(LS.get('selfrx_'+currentPat.mrn)||[]).filter(x=>x.id!==id);
  LS.set('selfrx_'+currentPat.mrn,arr);
  api('/sync/patient',{method:'PUT',body:JSON.stringify({changes:{['selfrx_'+currentPat.mrn]:arr}})}).catch(()=>{});
  renderPatientRx();
}
// Compact report stylesheet for the patient app's paper-Rx print (the full
// _REPORT_CSS lives in the doctor app's index-3-reports.js, which the patient
// app does not load).
const _RX_PRINT_CSS=`
@page{size:A4;margin:0}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Segoe UI',system-ui,-apple-system,sans-serif;font-size:11px;color:#111827;line-height:1.55;background:#dfe4ec;padding:18px 8px}
.page{width:210mm;min-height:297mm;margin:0 auto 20px;padding:15mm 14mm 18mm;background:#fff;box-shadow:0 3px 24px rgba(15,30,60,.3);border-radius:3px;position:relative}
@media screen and (max-width:860px){body{background:#fff;padding:0}.page{width:auto;min-height:auto;margin:0;padding:10mm 4mm;box-shadow:none}}
@media print{body{background:#fff;padding:0}.page{width:210mm;min-height:296mm;margin:0;box-shadow:none;border-radius:0;page-break-after:always}}
.hdr{display:flex;align-items:flex-start;justify-content:space-between;border-bottom:2.5px solid #16345c;padding-bottom:9px;margin-bottom:12px}
.hdr-left h1{font-size:18px;color:#16345c}
.hdr-left .inst-name{font-size:11.5px;color:#1f2937;margin-top:2px}
.hdr-left .sub{font-size:9px;color:#6b7280;letter-spacing:.3px;margin-top:1px}
.hdr-right .report-id{font-size:9px;color:#5b6b82}
.pat-banner{background:#eef3fb;border:1px solid #c9d6ea;border-radius:6px;padding:10px 14px;margin-bottom:12px;display:flex;gap:14px;flex-wrap:wrap}
.pat-banner .field{display:flex;flex-direction:column}
.pat-banner .lbl{font-size:7.5px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;color:#5b6b82}
.pat-banner .val{font-size:12.5px;font-weight:700}
.pat-banner .val.big{font-size:14px}
.rx-table{width:100%;border-collapse:collapse;margin:8px 0 10px;border:1.5px solid #16345c}
.rx-table th{background:#16345c;color:#fff;font-size:9px;text-transform:uppercase;letter-spacing:.8px;padding:7px 9px;text-align:left;border:1px solid #10263f}
.rx-table td{border:1px solid #d8e0ec;padding:8px 9px;font-size:10.5px;vertical-align:top;background:#fff}
.rx-table tr:nth-child(even) td{background:#f6f9fd}
.rx-name{font-size:12.5px;font-weight:800;color:#111827}
.rx-comp{display:block;font-size:9px;color:#5b6b82;margin-top:2px}
.rx-dose{font-size:12px;font-weight:700;color:#16345c;font-family:Consolas,monospace;letter-spacing:2px}
.rx-when{font-size:9.5px;color:#334155}
.rx-line{display:block;font-size:9px;color:#6b7280;margin-top:2px}
`;
function rxPrintPaper(){
  // Print the whole prescription list as a paper-style Rx sheet (A4)
  if(!currentPat)return;
  const pat=currentPat;
  LS.get('selfrx_'+pat.mrn);// warm SecureStore
  (async()=>{
    let serverRx=[];
    try{const r=await api('/rx/my');if(r&&r.ok&&r.prescriptions)serverRx=r.prescriptions;}catch(e){}
    const selfRx=LS.get('selfrx_'+pat.mrn)||[];
    const all=[...serverRx,...selfRx].filter(x=>x.status!=='cancelled');
    if(!all.length){AppDialog.alert('No prescriptions to print yet.');return}
    const rows=all.map(rx=>{
      const p=_rxPattern(rx);
      const dose=p?`<span class="rx-dose">${esc(rx.timing)}</span><span class="rx-line">${esc(p)}</span>`:esc(rx.dosage||'—');
      return `<tr><td><span class="rx-name">${esc(rx.medication)}</span>${(rx.composition||rx.genericName)?`<span class="rx-comp">${esc(rx.composition||rx.genericName)}</span>`:''}</td><td class="iv-86abdab9">${dose}</td><td><span class="rx-when">${esc(rx.whenToTake||'—')}</span><span class="rx-line">${esc([rx.frequency,rx.duration].filter(Boolean).join(' · '))}</span></td></tr>`;
    }).join('');
    const docName=(all.find(x=>x.doctorName)||{}).doctorName||'';
    const html=`
    <div class="page">
      <div class="hdr">
        <div class="hdr-left"><h1>℞ Prescription</h1><div class="inst-name">VELTRUVIA Neuro-Oncology</div><div class="sub">Patient medication record${docName?' · Prescribed by '+esc(docName):''}</div></div>
        <div class="hdr-right"><div class="report-id">${new Date().toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'})}</div></div>
      </div>
      <div class="pat-banner">
        <div class="field"><span class="lbl">Patient</span><span class="val big">${esc(pat.name||'')}</span></div>
        <div class="field"><span class="lbl">MRN</span><span class="val iv-72126da2">${esc(pat.mrn)}</span></div>
        ${pat.diag?`<div class="field"><span class="lbl">Diagnosis</span><span class="val">${esc(pat.diag)}</span></div>`:''}
      </div>
      <table class="rx-table">
        <thead><tr><th class="iv-a9c5e7e4">Medicine</th><th class="iv-44b21af7">Dosage</th><th>When to take · How often · How long</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="iv-18399723">
        <b>Dosage key:</b> numbers are doses in the Morning - Afternoon - Night pattern. Example: 0-0-1 = one dose at night.<br>
        ${docName?`Prescribed by ${esc(docName)}. `:''}Generated from the VELTRUVIA record on ${new Date().toLocaleString()}. Please confirm with your doctor before changing any medicine.
      </div>
    </div>`;
    if(window._vxReportOverlay){_vxReportOverlay('Prescription — '+(pat.name||pat.mrn),`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Prescription</title><style>${_RX_PRINT_CSS}</style></head><body>${html}</body></html>`,{});}
  })();
}
// ═══ MEDICATION ADHERENCE (v2.5.2) — the loop closes: doctor prescribes →
// patient confirms each dose (Taken ✓ / Skipped) → doctor sees adherence %.
// Today's confirmations only; the doctor's dashboard aggregates the rest.
const _ADH_KEY_PREFIX = 'adherence_'; // medlog-style local cache, per med
function _rxAdhId(rx){return String(rx.id||rx.medication).slice(0,48);}
function _todayStr(){return new Date().toISOString().slice(0,10);}
async function loadAdherenceToday(){
  try{
    const r=await api('/features/adherence/'+encodeURIComponent(currentPat.mrn)+'?days=1');
    const entries=(r&&r.ok&&r.entries)||[];
    const today=_todayStr();
    const state={};
    for(const e of entries){
      if(e.scheduled_date!==today)continue;
      const key=_rxAdhId({id:e.prescription_id,medication:e.medication});
      state[key]={status:e.status,times:(state[key]?.times||[]).concat(e.scheduled_time||'')};
    }
    return state;
  }catch(e){return {}}
}
function adherenceButtonsHtml(rx){
  // Derive today's doses from the timing pattern (e.g. 0-1-0) or dosage text.
  const m=String(rx.timing||'').match(/^(\d)-(\d)-(\d)$/);
  let doses=[];
  if(m){const labels=['Morning','Afternoon','Night'];doses=labels.filter((_,i)=>+m[i+1]>0).map(l=>({label:l,times:_doseTimesFor(labels.indexOf(l),rx)}));}
  else doses=[{label:'Daily',times:_doseTimesFor(-1,rx)}];
  if(!doses.length)doses=[{label:'Daily',times:['']}];
  const today=_todayStr();
  const id=_rxAdhId(rx);
  const st=(window.__adherenceToday&&window.__adherenceToday[id])||{};
  const pill=(doseSlot)=>{
    // doseSlot: {label}; look up per-slot status in local cache keyed
    // medid_time. We store one row per dose time; for now the UI confirms
    // per-medication-day and, when timing has multiple slots, per slot.
    const slotState=(st&&st.slots&&st.slots[doseSlot.label])||null;
    if(slotState==='taken')return `<span class="iv-48ca7327">✓ Taken<span class="iv-61b44234">${esc(doseSlot.label)}</span></span>`;
    if(slotState==='skipped')return `<span class="iv-3a1f4a39">– Skipped<span class="iv-61b44234">${esc(doseSlot.label)}</span></span>`;
    return `<button data-action="confirmDose:${id}:${escAttr(doseSlot.label)}:taken" class="iv-18bdb351">✓ Taken</button>
            <button data-action="confirmDose:${id}:${escAttr(doseSlot.label)}:skipped" class="iv-fbc74da9">Skipped</button>`;
  };
  return `<div class="iv-81fc2584">
    <div class="iv-d1838d0a">⏰ Today's doses — confirm to track adherence</div>
    <div class="iv-3de8f987">${doses.map(pill).join('')}</div>
  </div>`;
}
// Turn the 0-1-0 timing index into a concrete clock time (best-effort — the
// doctor may also write whenToTake text we can't parse into exact times).
function _doseTimesFor(slotIdx,rx){
  // morning≈09:00, afternoon≈14:00, night≈21:00 unless whenToTake gives more.
  const map={0:'09:00',1:'14:00',2:'21:00'};
  if(slotIdx<0)return rx.whenToTake?'':map[2];
  return map[slotIdx]||'';
}
async function confirmDose(id,slotLabel,status){
  if(!currentPat)return;
  // id is _rxAdhId(rx) — recover the medication name from the rendered list
  // (we pass it through the button data-action in a second field).
  try{
    const r=await api('/features/adherence',{method:'POST',body:JSON.stringify({
      patientMrn:currentPat.mrn,
      medication:window.__adherenceMedNames?.[id]||id,
      scheduledDate:_todayStr(),
      scheduledTime:_doseTimesFor(['Morning','Afternoon','Night'].indexOf(slotLabel),{})||'',
      status,
      notes:slotLabel?slotLabel+' dose':undefined,
    })});
    if(r&&r.ok){
      showToast(status==='taken'?'✓ Dose confirmed — your doctor can see this':'Dose marked skipped');
      window.__adherenceToday=await loadAdherenceToday();
      renderPatientRx();
    }
  }catch(e){showToast('Could not confirm right now: '+e.message)}
}
async function renderPatientRx(){
  // v2.6: medications come from the doctor. The self-"Add Prescription" tab
  // is gone — patients confirm doses and request refills, they don't create
  // treatment records.
  const el=document.getElementById('rx-list');
  _rxTab='list';
  const tabs=`<div class="rx-tabs">
    <button class="rx-tab active" data-action="rRxPatientTab:list">💊 My Prescriptions</button>
  </div>`;
  try{
    const r=await api('/rx/my');
    const serverRx=(r&&r.ok&&r.prescriptions)?r.prescriptions:[];
    let selfRx=[];try{selfRx=LS.get('selfrx_'+currentPat.mrn)||[];}catch(e){}
    const all=[...serverRx,...selfRx];
    // v2.5.2: once active meds exist, load today's adherence state so the
    // Taken/Skipped buttons reflect what the patient already confirmed.
    try{window.__adherenceToday=await loadAdherenceToday();}catch(e){window.__adherenceToday={};}
    // id → medication-name map for confirmDose POSTs.
    try{window.__adherenceMedNames=Object.fromEntries(all.map(rx=>[_rxAdhId(rx),rx.medication]));}catch(e){}
    if(!all.length){el.innerHTML=tabs+'<div class="empty-card">No prescriptions on file.<br><span class="iv-aad60bd8">Medicines prescribed by your doctor will appear here.</span></div>';return}
    const statusIcon={active:'✅',completed:'✔️',cancelled:'❌',expired:'⏰','pending-refill':'🔄','self':'📝'};
    const statusColor={active:'var(--green)',completed:'var(--text-muted)',cancelled:'var(--red)',expired:'var(--orange)','pending-refill':'var(--blue)',self:'var(--blue)'};
    const timingChips=(t)=>{const m=String(t||'').match(/^(\d)-(\d)-(\d)$/);if(!m)return '';const mk=(v,l)=>`<span class="rx-chip ${+v?'iv-ecbd47d0':'iv-b200b988'}">${l} ${esc(v)}</span>`;return `<div class="iv-eb273ae1">${mk(m[1],'M')}${mk(m[2],'A')}${mk(m[3],'N')}</div>`;};
    el.innerHTML=tabs+`<button class="big-btn iv-4bcfc6b1" data-action="rxPrintPaper">🖨 Print as Paper Rx (A4)</button>`+all.map(rx=>`
      <div class="info-card iv-761d3add">
        <div class="iv-b442e3b7">
          <div><div class="iv-0c7a14e2">${esc(rx.medication)}</div>
          ${(rx.composition||rx.genericName)?`<div class="iv-7491483f">${esc(rx.composition||rx.genericName)}</div>`:''}
          ${rx.selfAdded?'<span class="badge iv-8be9affd">Added by you</span>':''}
          </div>
          <span class="${rx.status==='active'?'iv-055208d5':rx.status==='completed'?'iv-eb355608':rx.status==='cancelled'?'iv-d42766d2':rx.status==='expired'?'iv-f275f816':'iv-981941ee'}">${statusIcon[rx.status]||''} ${rx.selfAdded?'active':esc(rx.status||'')}</span>
        </div>
        ${timingChips(rx.timing)}
        ${_rxWhenText(rx)?`<div class="iv-f29eeb62"><b>When to take:</b> ${esc(_rxWhenText(rx))}</div>`:''}
        <div class="iv-72862e3c">
          ${rx.dosage&&!rx.timing?`<span><b>Dose:</b> ${esc(rx.dosage)}</span>`:''}
          ${rx.duration?`<span><b>Duration:</b> ${esc(rx.duration)}</span>`:''}
          ${rx.route?`<span><b>Route:</b> ${esc(rx.route)}</span>`:''}
          ${rx.refills?`<span><b>Refills:</b> ${rx.refills} left</span>`:''}
        </div>
        ${rx.instructions?`<div class="iv-0e0159e3">📋 ${esc(rx.instructions)}</div>`:''}
        ${(rx.status==='active')?adherenceButtonsHtml(rx):''}
        <div class="iv-bd99cae6">
          ${(!rx.selfAdded&&rx.status==='active')?`<button data-action="requestRefill:${rx.id}" class="iv-8126e91f">🔄 Request Refill</button>`:''}
          ${rx.selfAdded?`<button data-action="selfRxDelete:${rx.id}" class="iv-f1d07f22">Remove</button>`:''}
          <span class="iv-43980703">Prescribed: ${rx.prescribedDate||'—'}</span>
        </div>
      </div>
    `).join('');
  }catch(e){el.innerHTML='<div class="empty-card">Error loading prescriptions.</div>'}
}

async function requestRefill(rxId){
  if(!await AppDialog.confirm('Request a refill for this medication?',{danger:false}))return;
  try{
    const r=await api('/rx/refill-request',{method:'POST',body:JSON.stringify({prescriptionId:rxId})});
    if(r.ok){AppDialog.alert('✅ '+r.message);renderPatientRx()}
  }catch(e){AppDialog.alert(e.message)}
}

// ═══════════════════════════════════════════════════════════════
// VIDEO CALL (TELEHEALTH)
// ═══════════════════════════════════════════════════════════════
let _pc=null,_localStream=null,_remoteStream=null,_signalInterval=null;

async function promptJoinVideo(){
  // First check if there's an active room
  try{
    const r=await api('/sync/th/my-rooms/'+(_docId||'unknown')+'/'+currentPat.mrn);
    if(r.ok&&r.rooms&&r.rooms.length>0){joinVideoCall(r.rooms[0].id);return}
  }catch(e){}
  // Ask for room code
  const code=await AppDialog.prompt('Enter video room code from your doctor:');
  if(code&&code.trim())joinVideoCall(code.trim().toUpperCase());
}
async function checkForVideoRooms(){
  promptJoinVideo();
}

async function joinVideoCall(roomCode){
  // Step 1 — ask the browser for camera + microphone.
  let gUmError=null;
  try{ _localStream=await navigator.mediaDevices.getUserMedia({video:true,audio:true}); }
  catch(e){ gUmError=e; console.error('joinVideoCall getUserMedia failed:', e); }

  // Step 2 — tell the server the patient is in the room. Non-fatal: the
  // call can still start if the room is already active on the server side.
  let joinError=null;
  try{ await api('/sync/th/join-room',{method:'POST',body:JSON.stringify({roomCode})}); }
  catch(e){ joinError=e; console.warn('joinVideoCall join-room failed:', e && e.message); }

  // Step 3 — build the in-call overlay.
  let overlayBuildError=null;
  try {
    const overlay=document.createElement('div');
    overlay.id='video-overlay';
    overlay.style.cssText='position:fixed;inset:0;background:#000;z-index:9999;display:flex;flex-direction:column';
    overlay.innerHTML=`
      <div id="remote-video-wrap" class="iv-c6881897">
        <video id="remote-video" autoplay playsinline class="iv-618aa598"></video>
        <div class="iv-8eb530d3">📹 Video Call</div>
      </div>
      <div class="iv-d71df982">
        <video id="local-video" autoplay playsinline muted class="iv-438929fe"></video>
      </div>
      <div class="iv-cb45a164">
        <button data-action="toggleMute" id="btn-mute" class="iv-014b16f9">🎤</button>
        <button data-action="toggleVideoOff" id="btn-video" class="iv-014b16f9">📹</button>
        <button data-action="endVideoCall:${roomCode}" class="iv-0074b9ae">📞</button>
      </div>
    `;
    document.body.appendChild(overlay);
    const lv=document.getElementById('local-video');
    if(lv && _localStream){ lv.srcObject=_localStream; }
  } catch(e){ overlayBuildError=e; console.error('joinVideoCall overlay build failed:', e); }

  // Step 4 — fail loudly only if the call cannot start at all.
  // getUserMedia is the only step that is expected to fail on consent, so
  // when it fails we tell the user honestly instead of swallowing it.
  if(gUmError){
    const ov0=document.getElementById('video-overlay');if(ov0)ov0.remove();
    AppDialog.alert('Camera/microphone access needed for video calls.\n'+(gUmError&&gUmError.message?gUmError.message:''));return;
  }
  if(overlayBuildError){ AppDialog.alert('Video call failed to open its screen.\n'+(overlayBuildError&&overlayBuildError.message?overlayBuildError.message:'')); return; }
  // The server refused the join (wrong room, ended room, or not this
  // patient's room). Stop here and say why instead of showing a dead call.
  if(joinError && (joinError.status===403 || joinError.status===404)){
    if(_localStream){_localStream.getTracks().forEach(t=>t.stop());_localStream=null}
    const ov1=document.getElementById('video-overlay');if(ov1)ov1.remove();
    AppDialog.alert('Could not join room '+roomCode+'.\n'+(joinError.message||'Room not found'));return;
  }

  // Step 5 — WebRTC signaling (best-effort).
  try {
    _pc=new RTCPeerConnection(window.VELTRUVIA_RTC ? window.VELTRUVIA_RTC.rtcConfiguration() : {iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
    if(!_pc || !_localStream){ AppDialog.alert('Video call failed to start.\n(missing media tracks)'); return; }
    _localStream.getTracks().forEach(t=>_pc.addTrack(t,_localStream));
    _pc.onicecandidate=e=>{ if(e.candidate) api('/sync/th/signal',{method:'POST',body:JSON.stringify({roomCode,type:'candidate',data:e.candidate,sender:'patient'})}); };
    _pc.ontrack=e=>{ const el=document.getElementById('remote-video'); if(el) el.srcObject=e.streams[0]; };
    const offer=await _pc.createOffer();
    await _pc.setLocalDescription(offer);
    await api('/sync/th/signal',{method:'POST',body:JSON.stringify({roomCode,type:'offer',data:offer,sender:'patient'})});
    let lastTs=0;
    _signalInterval=setInterval(async()=>{
      try{
        const r=await fetch('/api/sync/th/signal/'+roomCode+'?since='+lastTs,{credentials:'include'});
        const d=await r.json();
        if(d.messages){ for(const m of d.messages){ lastTs=Math.max(lastTs,m.timestamp);
          if(m.type==='answer'&&m.sender==='doctor') await _pc.setRemoteDescription(new RTCSessionDescription(m.data));
          if(m.type==='candidate'&&m.sender==='doctor'&&m.data) await _pc.addIceCandidate(new RTCIceCandidate(m.data));
        }}
      }catch(e){}
    },2000);
  } catch(e){ console.error('joinVideoCall signaling failed:', e); AppDialog.alert('Video call failed to start.\n'+(e&&e.message?e.message:'')); }
}

function toggleMute(){const t=_localStream?.getAudioTracks()[0];if(t){t.enabled=!t.enabled;document.getElementById('btn-mute').textContent=t.enabled?'🎤':'🔇'}}
function toggleVideoOff(){const t=_localStream?.getVideoTracks()[0];if(t){t.enabled=!t.enabled;document.getElementById('btn-video').textContent=t.enabled?'📹':'📷'}}

function endVideoCall(roomCode){
  if(_pc){_pc.close();_pc=null}
  if(_localStream){_localStream.getTracks().forEach(t=>t.stop());_localStream=null}
  if(_signalInterval){clearInterval(_signalInterval);_signalInterval=null}
  const ov=document.getElementById('video-overlay');if(ov)ov.remove();
}

function calNav(dir){calMonth+=dir;if(calMonth>11){calMonth=0;calYear++}if(calMonth<0){calMonth=11;calYear--}renderCalendar()}

async function viewDayLog(dateStr){
  if(!currentPat)return;
  const log=LS.get('log_'+currentPat.mrn+'_'+dateStr);
  if(!log){if(await AppDialog.confirm('No log for '+dateStr+'. Log symptoms now?'))openSheet('log-sheet');return}
  renderLogDetail(dateStr);
}

function renderLogDetail(dateStr){
  const log=LS.get('log_'+currentPat.mrn+'_'+dateStr);
  if(!log)return;
  const syms=[
    {label:'🧠 Cognitive',score:log.cognitive},{label:'⚡ Seizure',score:log.seizure},
    {label:'👁️ Vision',score:log.vision},{label:'🤕 Headache',score:log.headache},
    {label:'😴 Fatigue',score:log.fatigue},{label:'🤢 Nausea',score:log.nausea},
    {label:'🍽️ Appetite',score:log.appetite},{label:'🌙 Sleep',score:log.sleep},
    {label:'😊 Mood',score:log.mood}
  ];
  let html=`<div class="iv-b8b1bc57">📅 ${dateStr}</div>`;
  if((log.headache||0)>7)html+='<div class="iv-1feb9162">⚠ High pain score (>7)</div>';
  if((log.cognitive||0)<4)html+='<div class="iv-1feb9162">⚠ Low cognition (<4)</div>';
  syms.forEach(s=>{
    const sc=s.score||0;const col=sc<=3?'var(--green)':sc<=6?'var(--orange)':'var(--red)';
    html+=`<div class="iv-fdf33f23"><div class="iv-d660b044"><span>${s.label}</span><span class="${sc<=3?'iv-7f24e27d':sc<=6?'iv-1e2faccf':'iv-45e7ae4d'}">${sc}/10</span></div><div class="meter"><div class="meter-fill" data-w="${sc*10}" data-c="${col}"></div></div></div>`;
  });
  if(log.items&&log.items.length)html+=`<div class="iv-8a77e5a3"><div class="iv-ea47f108">CHECKED ITEMS</div><div class="iv-7343f609">${log.items.map(i=>`<span class="iv-ccd3609a">${esc(i)}</span>`).join('')}</div></div>`;
  if(log.temp||log.weight||log.bp)html+=`<div class="iv-d2c171b1"><div class="iv-ea47f108">VITALS</div>${log.temp?'<div class="iv-6cb285c6">🌡️ Temp: '+log.temp+'°C</div>':''}${log.bp?'<div class="iv-6cb285c6">💓 BP: '+log.bp+'</div>':''}${log.weight?'<div class="iv-6cb285c6">⚖️ Weight: '+log.weight+' kg</div>':''}</div>`;
  if(log.notes)html+=`<div class="iv-d2c171b1"><div class="iv-ea47f108">NOTES</div><div class="iv-37e316d1">${esc(log.notes)}</div></div>`;
  document.getElementById('log-detail-content').innerHTML=html;
  document.querySelectorAll('#log-detail-content .meter-fill').forEach(el=>{el.style.width=el.dataset.w+'%';el.style.background=el.dataset.c;});
  openSheet('log-detail-sheet');
}

// ═══ LOG SHEET ═══
function openSheet(id){document.getElementById(id).classList.add('open')}
function closeSheet(id){document.getElementById(id).classList.remove('open')}

async function saveLog(){
  if(!currentPat)return;
  const date=new Date().toISOString().slice(0,10);
  const items=[];
  document.querySelectorAll('#log-form-content .check-item.checked').forEach(ci=>items.push(ci.textContent.trim()));
  const clamp=(x,lo,hi,fb)=>{const n=+x;return Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):fb};
  const tempRaw=parseFloat(v('v-temp'));
  const tempVal=Number.isFinite(tempRaw)&&tempRaw>=30&&tempRaw<=45?tempRaw:'';
  const log={date,cognitive:clamp(v('s-cog'),0,10,5),seizure:clamp(v('s-sz'),0,10,0),vision:clamp(v('s-vis'),0,10,5),headache:clamp(v('s-head'),0,10,0),fatigue:clamp(v('s-fat'),0,10,3),nausea:clamp(v('s-naus'),0,10,0),appetite:clamp(v('s-app'),0,10,7),sleep:clamp(v('s-sleep'),0,10,6),mood:clamp(v('s-mood'),0,10,6),temp:tempVal,bp:v('v-bp'),weight:v('v-weight'),meds:v('v-meds'),notes:v('v-notes'),items,savedAt:Date.now()};
  LS.set('log_'+currentPat.mrn+'_'+date,log);
  // Also save to shared store so Doctor can see it — and tell the truth
  // about whether it reached the server.
  let delivered=true;
  try{await api('/sync/save-log',{method:'POST',body:JSON.stringify({mrn:currentPat.mrn,date,log})})}catch(e){delivered=false;console.warn('[log] save to store failed:',e.message)}
  closeSheet('log-sheet');
  renderCalendar();
  AppDialog.alert(delivered?'Log saved! ✓ Your doctor can see today\'s entry.':'⚠️ Log saved on this phone only — no connection to the server. It will stay here; try Save again later to sync.');
}

// ═══ FACT-BR ═══
const FACTBR=[
  {t:'I feel well',s:'ph',r:0},{t:'I have nausea',s:'ph',r:1},{t:'Trouble meeting family needs due to condition',s:'ph',r:1},{t:'I have pain',s:'ph',r:1},{t:'Bothered by treatment side effects',s:'ph',r:1},
  {t:'I feel sad',s:'em',r:1},{t:'Satisfied with coping',s:'em',r:0},{t:'Losing hope',s:'em',r:1},{t:'I feel nervous',s:'em',r:1},{t:'I worry about dying',s:'em',r:1},
  {t:'I am able to work',s:'fn',r:0},{t:'My work is fulfilling',s:'fn',r:0},{t:'I enjoy life',s:'fn',r:0},{t:'Content with quality of life',s:'fn',r:0},
  {t:'I get around on my own',s:'br',r:0},{t:'I think clearly',s:'br',r:0},{t:'I remember things',s:'br',r:0},{t:'Trouble with coordination',s:'br',r:1},{t:'I have headaches',s:'br',r:1},{t:'I have seizures',s:'br',r:1},{t:'Trouble concentrating',s:'br',r:1},{t:'I feel confused',s:'br',r:1}
];
const _fbAns={};
function openFactBr(){
  const el=document.getElementById('factbr-questions');
  el.innerHTML=FACTBR.map((item,i)=>`<div class="iv-2b583d73"><div class="iv-cad29e18">${i+1}. ${item.t}</div><div class="iv-74cac98b">${[0,1,2,3,4].map(n=>`<button class="star-btn" data-idx="${i}" data-action="selFB:@this,${i},${n}"><span class="star-num">${n}</span><span class="star-lbl">${['Not at all','A little','Somewhat','Quite a bit','Very much'][n]}</span></button>`).join('')}</div></div>`).join('');
  openSheet('factbr-sheet');
}
function selFB(btn,idx,val){_fbAns[idx]=val;document.querySelectorAll(`.star-btn[data-idx="${idx}"]`).forEach(b=>b.classList.remove('active'));btn.classList.add('active')}
function saveFactBr(){
  if(!currentPat)return;
  const subs={ph:[],em:[],fn:[],br:[]};
  FACTBR.forEach((item,i)=>{let sc=_fbAns[i]??0;if(item.r)sc=4-sc;subs[item.s].push(sc)});
  const ph=subs.ph.reduce((a,b)=>a+b,0),em=subs.em.reduce((a,b)=>a+b,0),fn=subs.fn.reduce((a,b)=>a+b,0),br=subs.br.reduce((a,b)=>a+b,0);
  const total=ph+em+fn+br,max=FACTBR.length*4,pct=Math.round(total/max*100);
  LS.set('factbr_'+currentPat.mrn+'_'+new Date().toISOString().slice(0,10),{date:new Date().toISOString().slice(0,10),total,max,pct,physical:ph,emotional:em,functional:fn,brain:br,recordedAt:Date.now()});
  closeSheet('factbr-sheet');
  for(const k in _fbAns)delete _fbAns[k];
  AppDialog.alert('FACT-Br Score: '+total+'/'+max+' ('+pct+'%)\nPhysical: '+ph+'\nEmotional: '+em+'\nFunctional: '+fn+'\nBrain Cancer: '+br);
}

// ═══ TREATMENT ═══
function renderTreatmentPlan(){
  if(!currentPat)return;
  const p=LS.get('pat_'+currentPat.mrn);if(!p){document.getElementById('treatment-content').innerHTML='<div class="empty-card">Patient data not found.</div>';return}
  let h='';
  h+=`<div class="info-card iv-aad60bd8">Last updated: ${p.updatedAt?new Date(p.updatedAt).toLocaleDateString():'—'}</div>`;
  // Active meds
  const am=(p.meds||[]).filter(m=>m.status==='Active');
  h+='<div class="info-card"><div class="info-card-title">💊 Active Medications</div>';
  if(am.length)h+=am.map(m=>`<div class="irow"><span class="ikey">💊 ${esc(m.name)}</span><span class="ival">${esc(m.dose)} · ${m.route||''} · ${m.freq||''}</span></div>`).join('');
  else h+='<div class="empty-card">No active medications.</div>';
  h+='</div>';
  // Radiotherapy
  if(p.txTechnique||p.txDose){
    h+='<div class="info-card"><div class="info-card-title">⚡ Radiotherapy</div>';
    h+=`<div class="irow"><span class="ikey">Technique</span><span class="ival">${p.txTechnique||'—'}</span></div>`;
    h+=`<div class="irow"><span class="ikey">Dose</span><span class="ival">${p.txDose||'—'} Gy / ${p.txFractions||'—'} fractions</span></div>`;
    if(p.txStart||p.txEnd)h+=`<div class="irow"><span class="ikey">Period</span><span class="ival">${p.txStart||'—'} → ${p.txEnd||'—'}</span></div>`;
    if(p.txConcChemo)h+=`<div class="irow"><span class="ikey">Concurrent</span><span class="ival">${esc(p.txConcChemo)}</span></div>`;
    if(p.txTargeted)h+=`<div class="irow"><span class="ikey">Targeted</span><span class="ival">${esc(p.txTargeted)}</span></div>`;
    if(p.txImmuno)h+=`<div class="irow"><span class="ikey">Immuno</span><span class="ival">${esc(p.txImmuno)}</span></div>`;
    if(p.txRegimenStatus)h+=`<div class="irow"><span class="ikey">Status</span><span class="ival">${p.txRegimenStatus}</span></div>`;
    h+='</div>';
  }
  // Cycle progress
  if(p.txCycleCurrent&&p.txCycleTotal){
    const pct=Math.round(p.txCycleCurrent/p.txCycleTotal*100);
    h+=`<div class="info-card"><div class="info-card-title">📊 Treatment Progress</div><div class="iv-a42d5f9e">Cycle ${p.txCycleCurrent} of ${p.txCycleTotal} (${pct}%)</div><div class="meter"><div class="meter-fill" data-w="${pct}" data-c="linear-gradient(90deg,var(--green),var(--blue))"></div></div>`;
    if(p.txCTCAE&&p.txCTCAE!=='Grade 0 – None')h+=`<div class="iv-f882458e">⚠ CTCAE: ${p.txCTCAE}${p.txToxicity?' — '+esc(p.txToxicity):''}</div>`;
    h+='</div>';
  }
  // Treatment history
  if(p.txEntries&&p.txEntries.length){
    h+='<div class="info-card"><div class="info-card-title">📋 Treatment Log</div>';
    p.txEntries.slice(0,10).forEach(e=>{h+=`<div class="irow"><span class="ikey">${e.date||'—'}</span><span class="ival">${esc(e.type||'')} ${e.drug?'· '+esc(e.drug):''}${e.notes?' — '+esc(e.notes):''}</span></div>`});
    h+='</div>';
  }
  // Diagnosis summary
  h+='<div class="info-card"><div class="info-card-title">📋 Diagnosis Summary</div>';
  h+=`<div class="irow"><span class="ikey">Diagnosis</span><span class="ival">${esc(p.diag||'—')}</span></div>`;
  if(p.whoGrade&&p.whoGrade!=='Not Graded')h+=`<div class="irow"><span class="ikey">WHO Grade</span><span class="ival">${p.whoGrade}</span></div>`;
  h+=`<div class="irow"><span class="ikey">Status</span><span class="ival">${p.diseaseStatus||'—'}</span></div>`;
  if(p.recist&&p.recist!=='NE – Not Evaluable')h+=`<div class="irow"><span class="ikey">RECIST</span><span class="ival">${p.recist}</span></div>`;
  h+=`<div class="irow"><span class="ikey">Phase</span><span class="ival">${p.phase||'—'}</span></div>`;
  if(p.idh1&&p.idh1!=='Pending')h+=`<div class="irow"><span class="ikey">IDH1</span><span class="ival">${p.idh1}</span></div>`;
  if(p.mgmt&&p.mgmt!=='Pending')h+=`<div class="irow"><span class="ikey">MGMT</span><span class="ival">${p.mgmt}</span></div>`;
  h+='</div>';
  // v2.6: lab results — the lab uploads against the MRN and they land in the
  // patient's own keyspace (lab_subs_<mrn>). Shown under Treatment → lab card.
  let labResults=[];try{labResults=LS.get('lab_subs_'+p.mrn)||[];}catch(e){}
  if(labResults.length){
    const rs=[...labResults].sort((a,b)=>b.submittedAt-a.submittedAt).slice(0,8);
    h+='<div class="info-card"><div class="info-card-title">🧪 Lab Results</div>';
    h+=rs.map(r=>`<div class="lr-item iv-43244ddc"><div class="iv-0d971c0c"><div class="iv-88697aec">${esc(r.test||'Lab report')}</div><span class="iv-4351072d">${r.date?esc(r.date):(r.submittedAt?new Date(r.submittedAt).toLocaleDateString():'')}</span></div>${r.results?`<div class="iv-3c63407c">${esc(r.results)}</div>`:''}${r.notes?`<div class="iv-5d9b4940">📝 ${esc(r.notes)}</div>`:''}<div class="iv-d256f072">Uploaded by ${esc(r.labName||'lab')} · waiting for Dr. review</div><button class="btn btn-ghost btn-sm iv-1682e104" data-action="printPatientLab:${r.submittedAt}">🖨 PDF</button></div>`).join('');
    h+='</div>';
  }
  // Next appointment
  const appts=(LS.get('appts_'+p.mrn)||[]).filter(a=>new Date(a.date)>=new Date()&&a.status!=='Declined').sort((a,b)=>new Date(a.date)-new Date(b.date));
  if(appts.length){const n=appts[0];h+=`<div class="iv-ec52de76"><div class="iv-4cbd6407">Next Appointment</div><div class="iv-0c7a14e2">${new Date(n.date).toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</div><div class="iv-401b273e">${n.time||''} · ${n.type||'Follow-up'}</div></div>`}
  document.getElementById('treatment-content').innerHTML=h;
  document.querySelectorAll('#treatment-content .meter-fill').forEach(el=>{el.style.width=el.dataset.w+'%';el.style.background=el.dataset.c;});
}

// ═══ VISITS ═══
async function renderVisits(){
  if(!currentPat)return;
  let appts=[];
  try{const r=await api('/sync/get-appointments/'+currentPat.mrn);if(r&&r.ok&&r.appointments){appts=r.appointments;}}catch(e){}
  if(!appts.length)appts=LS.get('appts_'+currentPat.mrn)||[];
  appts=appts.sort((a,b)=>new Date(b.date)-new Date(a.date));
  const today=new Date().toISOString().slice(0,10);
  const upcoming=appts.filter(a=>a.date>=today&&a.status!=='Declined');
  const past=appts.filter(a=>a.date<today||a.status==='Declined');
  let h='<div class="sec-head">Upcoming Visits</div>';
  if(upcoming.length)h+=upcoming.map(a=>{const sc={Confirmed:'var(--green)',Requested:'var(--orange)',Scheduled:'var(--blue)',Declined:'var(--red)'}[a.status]||'var(--text-dim)';return `<div class="info-card"><div class="iv-13313b1a"><strong>${a.date} ${a.time||''}</strong><span class="badge ${a.status==='Confirmed'?'iv-334d79a8':a.status==='Requested'?'iv-0506a774':a.status==='Scheduled'?'iv-3812f375':a.status==='Declined'?'iv-547f66e5':'iv-020330ce'}">${a.status}</span></div><div class="iv-bd72d77b">${a.type||'Follow-up'}${a.notes?' · '+esc(a.notes):''}${a.rescheduledFrom?'<br><span class="iv-e760a309">📅 Rescheduled from '+a.rescheduledFrom+'</span>':''}</div></div>`}).join('');
  else h+='<div class="empty-card">No upcoming visits.</div>';
  h+='<div class="sec-head">Past Visits</div>';
  if(past.length)h+=past.slice(0,10).map(a=>{const sc={Confirmed:'var(--green)',Requested:'var(--orange)',Scheduled:'var(--blue)',Declined:'var(--red)'}[a.status]||'var(--text-dim)';return `<div class="info-card iv-2a1f67ee"><div class="iv-13313b1a"><div class="iv-eed0f8fb">${a.date} — ${a.type||'Follow-up'}</div><span class="badge ${a.status==='Confirmed'?'iv-2bf6c064':a.status==='Requested'?'iv-7d7fbed8':a.status==='Scheduled'?'iv-6eb3890e':a.status==='Declined'?'iv-318f2a48':'iv-e6b993cf'}">${a.status}</span></div>${a.rescheduledFrom?'<div class="iv-f82b50c9">📅 Rescheduled from '+a.rescheduledFrom+'</div>':''}</div>`}).join('');
  else h+='<div class="empty-card">No past visits.</div>';
  h+='<button class="big-btn nav-btn-style iv-56f43562" data-action="openSheet:appt-sheet">+ Request New Appointment</button>';
  document.getElementById('visits-content').innerHTML=h;
}
async function submitApptRequest(){
  if(!currentPat)return;
  const run=async()=>{
  const date=v('appt-req-date'),time=v('appt-req-time'),type=v('appt-req-type'),notes=v('appt-req-notes');
  if(!date){AppDialog.alert('Select a date.');return}
  if(date<new Date().toISOString().slice(0,10)){AppDialog.alert('That date is in the past — please pick today or a future date.');return}
  const appt={date,time,type,notes,status:'Requested',createdAt:Date.now()};
  const appts=LS.get('appts_'+currentPat.mrn)||[];
  appts.push(appt);
  LS.set('appts_'+currentPat.mrn,appts);
  let delivered=true;
  try{await api('/sync/save-appointment',{method:'POST',body:JSON.stringify({mrn:currentPat.mrn,appointment:appt})})}catch(e){delivered=false;console.warn('[appt] save to store failed:',e.message)}
  closeSheet('appt-sheet');
  AppDialog.alert(delivered?'Appointment request submitted! ✓':'⚠️ Saved on this device — the server was unreachable, so your doctor may not see it yet. It will show in Visits.');
  try{scheduleNativeAppointmentReminders();}catch(e){}
  renderVisits();
  };
  const btn=document.querySelector('[data-action="submitApptRequest"]');
  if(window.Busy)Busy.btn(btn,run);else run();
}

// ═══ MESSAGES ═══
async function renderChat(){
  if(!currentPat)return;
  if(!_docId){
    document.getElementById('chat-msgs').innerHTML='<div class="empty-card iv-d9f14975">Connect to doctor software to enable messaging.</div>';
    return;
  }
  // Try shared store first, fall back to localStorage
  let msgs=[];
  try{const r=await api('/sync/get-messages/'+_docId+'/'+currentPat.mrn);if(r&&r.ok&&r.msgs)msgs=r.msgs;}catch(e){}
  if(!msgs.length)msgs=(LS.get('msgs_'+_docId+'_'+currentPat.mrn)||[]);
  msgs.sort((a,b)=>a.timestamp-b.timestamp);
  const el=document.getElementById('chat-msgs');
  if(!msgs.length){el.innerHTML='<div class="empty-card iv-d9f14975">No messages yet. Send one below to start a conversation with your doctor.</div>';return}
  el.innerHTML=msgs.map(m=>`<div class="msg-bubble ${m.role==='doctor'?'in':'out'}"><div>${esc(m.text)}</div><div class="msg-time">${new Date(m.timestamp).toLocaleString()}</div></div>`).join('');
  el.scrollTop=el.scrollHeight;
}
async function sendPatMsg(){
  if(!currentPat||!_docId)return;
  const text=v('chat-inp');if(!text)return;
  const key='msgs_'+_docId+'_'+currentPat.mrn;
  const msgs=LS.get(key)||[];
  const entry={role:'patient',text,timestamp:Date.now(),sent:false};
  msgs.push(entry);
  LS.set(key,msgs);
  document.getElementById('chat-inp').value='';
  renderChat();
  // Mark the message honestly: sent = delivered to the server (queued for
  // the doctor); otherwise it stays local-only with a pending marker.
  try{
    await api('/sync/send-message',{method:'POST',body:JSON.stringify({mrn:currentPat.mrn,docId:_docId,role:'patient',text})});
    entry.sent=true;
  }catch(e){entry.pending=true;console.warn('[chat] save to store failed:',e.message)}
  LS.set(key,msgs);
  if(entry.pending&&window.AppDialog&&AppDialog.toast)AppDialog.toast('📴 Message saved on this phone — will not reach your doctor until connection returns');
  renderChat();
}

// ═══ PROFILE ═══
function renderProfile(){
  if(!currentPat)return;
  const p=LS.get('pat_'+currentPat.mrn);if(!p)return;
  const am=(p.meds||[]).filter(m=>m.status==='Active');
  let h=`<div class="info-card"><div class="info-card-title">Patient Information</div>
    <div class="irow"><span class="ikey">Name</span><span class="ival">${esc(p.name)}</span></div>
    <div class="irow"><span class="ikey">MRN</span><span class="ival iv-72126da2">${p.mrn}</span></div>
    <div class="irow"><span class="ikey">DOB / Age</span><span class="ival">${p.dob||'—'} / ${p.age||'—'}</span></div>
    <div class="irow"><span class="ikey">Gender</span><span class="ival">${p.gender||'—'}</span></div>
    <div class="irow"><span class="ikey">Blood</span><span class="ival">${p.blood||'—'}</span></div>
    <div class="irow"><span class="ikey">Phone</span><span class="ival">${p.phone||'—'}</span></div>
    <div class="irow"><span class="ikey">Diagnosis</span><span class="ival">${esc(p.diag||'—')}</span></div>
    <div class="irow"><span class="ikey">Phase</span><span class="ival">${p.phase||'—'}</span></div>
    <div class="irow"><span class="ikey">Disease Status</span><span class="ival">${p.diseaseStatus||'—'}</span></div>
    <div class="irow"><span class="ikey">ECOG</span><span class="ival">${p.ecog||'—'}</span></div>
  </div>`;
  if(am.length){
    h+='<div class="info-card"><div class="info-card-title">💊 Active Medications</div>';
    am.forEach(m=>{h+=`<div class="irow"><span class="ikey">💊 ${esc(m.name)}</span><span class="ival">${esc(m.dose)} · ${m.freq||''}</span></div>`});
    h+='</div>';
  }
  // Allergies
  if(p.allergies&&p.allergies.length){
    h+='<div class="info-card"><div class="info-card-title">⚠️ Allergies</div><div class="iv-7343f609">';
    p.allergies.forEach(a=>{const name=typeof a==='string'?a:a.name;const sev=typeof a==='string'?'':a.severity;h+=`<span class="iv-9cce4c33">${esc(name)}${sev?' ('+sev+')':''}</span>`});
    h+='</div></div>';
  }
  // Emergency contact
  if(p.emergencyName){
    h+='<div class="info-card"><div class="info-card-title">🆘 Emergency Contact</div>';
    h+=`<div class="irow"><span class="ikey">Name</span><span class="ival">${esc(p.emergencyName)}</span></div>`;
    if(p.emergencyPhone)h+=`<div class="irow"><span class="ikey">Phone</span><span class="ival">${esc(p.emergencyPhone)}</span></div>`;
    if(p.emergencyRel)h+=`<div class="irow"><span class="ikey">Relationship</span><span class="ival">${p.emergencyRel}</span></div>`;
    h+='</div>';
  }
  h+='<button class="big-btn nav-btn-style iv-56f43562" data-action="exportMyData">⬇ Export My Data</button>';
  // Push notifications
  h+='<button class="big-btn iv-af4079ff" data-action="subscribeToPush">🔔 Enable Appointment Reminders</button>';
  // Storage bar
  let total=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&(k.startsWith('ccenc_')||k.startsWith('cc_')))total+=(localStorage.getItem(k)||'').length}
  const pct=Math.min(100,Math.round(total/5242880*100));
  h+=`<div class="info-card iv-56f43562"><div class="info-card-title">💾 Storage</div><div class="iv-7184124b"><span>${(total/1024).toFixed(1)} KB</span><span>${pct}%</span></div><div class="iv-1629f722"><div class="iv-1629f722-fill" data-w="${pct}" data-c="${pct>80?'var(--orange)':'var(--green)'}"></div></div></div>`;
  document.getElementById('profile-content').innerHTML=h;
  document.querySelectorAll('#profile-content .iv-1629f722-fill').forEach(el=>{el.style.width=el.dataset.w+'%';el.style.height='100%';el.style.background=el.dataset.c;el.style.borderRadius='3px';});
}
async function exportMyData(){
  if(!currentPat)return;
  const data={};
  for(const name of SecureStore.names()){
    if(!name.includes(currentPat.mrn))continue;
    const v=await SecureStore.getAsync(name);
    if(v!==null&&v!==undefined)data[name]=v;
  }
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='MyData_'+currentPat.mrn+'.json';a.click();
}

// ═══ PUSH NOTIFICATIONS (wired to push-client.js + sw.js in v2.5 —
// the server always supported Web Push; the button used to show a
// "removed" alert, which eroded trust). ═══
function _vxUrlB64ToU8(base64String){
  const padding='='.repeat((4-(base64String.length%4))%4);
  const base64=(base64String+padding).replace(/-/g,'+').replace(/_/g,'/');
  const raw=atob(base64);
  return Uint8Array.from(raw,(c)=>c.charCodeAt(0));
}
async function subscribeToPush(){
  // v2.5.1: native Android shells (Capacitor) have no Web Push — but they
  // don't need it: the same reminders become OS-level local notifications
  // that fire even when VELTRUVIA is closed.
  if(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()){
    try{
      const LN=window.Capacitor.Plugins&&window.Capacitor.Plugins.LocalNotifications;
      if(!LN){AppDialog.alert('Reminders need the VELTRUVIA 2.5.1 build — please update the app from the download page, then try again.');return}
      const perm=await LN.requestPermissions();
      if(perm&&perm.display==='denied'){AppDialog.alert('Notifications are blocked for VELTRUVIA. Allow them in Android Settings → Apps → VELTRUVIA → Notifications.');return}
      await syncMedReminderTable();
      const meds=await scheduleNativeMedReminders();
      const appts=await scheduleNativeAppointmentReminders();
      if(!meds&&!appts){AppDialog.alert('Reminders are switched on, but nothing is scheduled yet — medicine times appear once your doctor sends a prescription, appointments once one is booked.');return}
      AppDialog.alert('✅ Reminders are ON for this device.'+(meds?' Medicine times':'')+(meds&&appts?' and':(appts?' Appointment':''))+(appts?' alerts':'')+' will arrive as phone notifications even when VELTRUVIA is closed.');
    }catch(e){AppDialog.alert('Could not enable reminders: '+((e&&e.message)||'permission denied'))}
    return;
  }
  try{
    if(!('serviceWorker' in navigator)||!('PushManager' in window)){
      AppDialog.alert('Push reminders work in the VELTRUVIA web app (open the web app in Chrome). On this device, medicine reminders fire while the app is open.');
      return;
    }
    const reg=await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
    const perm=await Notification.requestPermission();
    if(perm!=='granted'){AppDialog.alert('Notifications are blocked for this app. Enable them in your browser/device settings to get reminders.');return}
    const keyRes=await fetch('/api/push/vapid-public-key');
    if(!keyRes.ok){AppDialog.alert('Reminders could not be enabled — push is not configured on the clinic server yet.');return}
    const {key}=await keyRes.json();
    if(!key){AppDialog.alert('Reminders could not be enabled — push is not configured on the clinic server yet.');return}
    const existing=await reg.pushManager.getSubscription();
    const sub=existing||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:_vxUrlB64ToU8(key)});
    const r=await fetch('/api/push/subscribe',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({subscription:sub.toJSON()})});
    if(r.ok)AppDialog.alert('✅ Reminders are ON for this device. You\'ll get a notification when appointments change.');
    else AppDialog.alert('Could not save the reminder subscription (server said '+r.status+'). Please try again later.');
  }catch(e){
    AppDialog.alert('Could not enable reminders: '+((e&&e.message)||'permission denied')+'. Check that notifications are allowed for this site.');
  }
}

// ═══ LAB PORTAL ═══
function labTab(tab){
  ['tasks','upload','info'].forEach(t=>{
    document.getElementById('lab-screen-'+t).classList.toggle('active',t===tab);
    document.getElementById('lab-nav-'+t).classList.toggle('active',t===tab);
  });
  if(tab==='tasks')refreshLabTasks();if(tab==='upload')renderLabUpload();if(tab==='info')renderLabInfo();
}
function refreshLabTasks(){
  if(!currentLab||!_docId)return;
  const tokens=(LS.get('pat_tokens_'+_docId)||[]).filter(t=>t.labId===currentLab.labId&&t.status!=='Cancelled');
  const pending=tokens.filter(t=>!t.used);
  const submitted=tokens.filter(t=>t.used);
  const uniquePats=[...new Set(pending.map(t=>t.patName))];
  let h=`<div class="iv-f266a536">
    <div class="info-card iv-91a87015"><div class="iv-b9199e22">🟠</div><div class="iv-92a7c84b">${pending.length}</div><div class="iv-78d033dd">Pending</div></div>
    <div class="info-card iv-91a87015"><div class="iv-b9199e22">🟢</div><div class="iv-92a7c84b">${submitted.length}</div><div class="iv-78d033dd">Submitted</div></div>
    <div class="info-card iv-91a87015"><div class="iv-b9199e22">🔵</div><div class="iv-92a7c84b">${uniquePats.length}</div><div class="iv-78d033dd">Patients</div></div>
  </div>`;
  h+='<div class="sec-head">📋 Assigned Test Requests</div>';
  pending.sort((a,b)=>new Date(a.dueDate)-new Date(b.dueDate));
  if(!pending.length)h+='<div class="empty-card">No pending tasks.</div>';
  else{pending.forEach(t=>{const diff=Math.ceil((new Date(t.dueDate)-new Date())/(1000*60*60*24));let urg='',bc='';if(diff<0){urg='🔴 Overdue!';bc='var(--red)'}else if(diff===0){urg='🔴 Due today';bc='var(--red)'}else if(diff===1){urg='⚠ Due tomorrow';bc='var(--orange)'}else{urg='⚠ Due in '+diff+' days';bc='var(--orange)'}const pc={STAT:'var(--red)',Urgent:'var(--orange)',Routine:'var(--green)'}[t.priority]||'var(--text-dim)';h+=`<div class="info-card ${pc==='var(--red)'?'iv-1ee7d08e':pc==='var(--orange)'?'iv-519af8b1':pc==='var(--green)'?'iv-4474ef9f':'iv-3c24f51a'}"><div class="iv-ed8112dc"><span class="${bc==='var(--red)'?'iv-2cf51c55':'iv-5cfeb328'}">${urg}</span><span class="badge ${pc==='var(--red)'?'iv-547f66e5':pc==='var(--orange)'?'iv-0506a774':pc==='var(--green)'?'iv-334d79a8':'iv-020330ce'}">${t.priority}</span></div><div class="iv-0c95f407">${esc(t.desc)}</div><div class="iv-7491483f">Patient: ${esc(t.patName)} · Dr: ${esc(t.docName||'—')}</div></div>`})}
  // Submitted reports
  const subs=(LS.get('lab_subs_'+_docId)||[]).filter(s=>s.labId===currentLab.labId).sort((a,b)=>b.submittedAt-a.submittedAt);
  h+='<div class="sec-head iv-1b0f4999">📤 Submitted Reports</div>';
  if(subs.length)h+=subs.slice(0,10).map(s=>`<div class="info-card"><div class="iv-13313b1a"><div class="iv-eed0f8fb">${esc(s.test)} <span class="badge iv-b6f0b264">✓ Sent</span></div><button class="btn btn-ghost btn-sm iv-0d5be05f" data-action="printLabSubmission:${s.submittedAt}">🖨 PDF</button></div><div class="iv-627512f7">${esc(s.mrn||'—')} · ${new Date(s.submittedAt).toLocaleDateString()}</div></div>`).join('');
  else h+='<div class="empty-card">No submitted reports yet.</div>';
  document.getElementById('lab-screen-tasks').innerHTML=h;
}
function renderLabUpload(){
  if(!currentLab||!_docId)return;
  const tokens=(LS.get('pat_tokens_'+_docId)||[]).filter(t=>t.labId===currentLab.labId&&t.status!=='Cancelled'&&!t.used);
  let h='';
  // Batch CSV upload section
  h+='<div class="info-card iv-ea45f7cf">';
  h+='<div class="iv-87aa88c8">📦 Batch Upload (CSV)</div>';
  h+='<div class="iv-eb8ca107">Upload multiple lab results at once. CSV format: MRN,Test Name,Date,Results,Notes</div>';
  h+='<input type="file" id="batch-csv-input" accept=".csv" data-action-change="previewBatchCSV:@this" class="iv-53a84d3e">';
  h+='<div id="batch-csv-preview" class="iv-6b99de8b"></div>';
  h+='<button class="big-btn log-btn iv-9714b43b" data-action="submitBatchCSV" id="batch-csv-submit">📤 Upload All Results</button>';
  h+='</div>';
  if(!tokens.length)h+='<div class="empty-card">No pending individual upload tasks. Tasks are assigned by the doctor app.</div>';
  else{tokens.forEach(t=>{
    h+=`<div class="info-card iv-87c136df"><div class="iv-0c95f407">📤 ${esc(t.desc)}</div><div class="iv-eb8ca107">Patient: ${esc(t.patName)} · Due: ${t.dueDate} · ${t.priority}</div>`;
    h+=`<div class="fg"><label>Date</label><input type="date" id="ul-date-${t.taskId}" value="${new Date().toISOString().slice(0,10)}"></div>`;
    h+=`<div class="fg"><label>Test Name</label><input id="ul-test-${t.taskId}" value="${esc(t.desc)}"></div>`;
    h+=`<div class="fg"><label>Results</label><textarea id="ul-res-${t.taskId}" rows="2" placeholder="e.g. WBC: 5.2 x10^9/L (Normal)"></textarea></div>`;
    h+=`<div class="fg"><label>Notes</label><textarea id="ul-notes-${t.taskId}" rows="2" placeholder="Additional notes"></textarea></div>`;
    h+=`<button class="big-btn log-btn" data-action="submitUpload:${t.taskId},${t.mrn}">📤 Submit Report</button></div>`;
  })}
  document.getElementById('lab-screen-upload').innerHTML=h;
}
async function submitUpload(taskId,mrn){
  if(!currentLab||!_docId)return;
  const date=v('ul-date-'+taskId),test=v('ul-test-'+taskId),res=v('ul-res-'+taskId),notes=v('ul-notes-'+taskId);
  if(!test){AppDialog.alert('Enter test name.');return}
  const tokens=LS.get('pat_tokens_'+_docId)||[];
  const tok=tokens.find(t=>t.taskId===taskId);if(tok)tok.used=true;
  LS.set('pat_tokens_'+_docId,tokens);
  const subs=LS.get('lab_subs_'+_docId)||[];
  subs.push({labId:currentLab.labId,labName:currentLab.name,mrn,test,date,results:res,notes,submittedAt:Date.now()});
  LS.set('lab_subs_'+_docId,subs);
  // Push to the server so the doctor actually receives it — and say which
  // happened. "Submitted" must mean the doctor can see it, not just the phone.
  let delivered=false;let warnings=[];
  try{const r=await api('/sync/lab',{method:'PUT',body:JSON.stringify({changes:{['pat_tokens_'+_docId]:tokens,['lab_subs_'+_docId]:subs}})});delivered=true;warnings=(r&&r.warnings)||[];}
  catch(e){console.warn('[lab] push failed:',e.message);}
  const warnTxt=warnings.length?('\n\n⚠️ '+warnings.join('\n⚠️ ')):'';
  AppDialog.alert((delivered?'Report submitted ✓ — the doctor\'s record has been updated.':'⚠️ Saved on this phone, but the server was unreachable — the doctor cannot see it yet. Try Submit again when you have internet.')+warnTxt);
  renderLabUpload();
  refreshLabTasks();
}
// Printable lab report (PDF via the print dialog). Used by the lab app's
// submitted list and by the patient's own Lab Results card.
function _labReportHtml(r, pat){
  const patientName=(pat&&pat.name)||r.patName||'';
  return `<div class="page"><div class="hdr"><div class="hdr-left"><h1>Lab Report</h1><div class="inst-name">${esc(r.labName||'Laboratory')}</div><div class="sub">VELTRUVIA Neuro-Oncology</div></div><div class="hdr-right"><div class="report-id">${new Date().toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'})}</div></div></div><div class="pat-banner"><div class="field"><span class="lbl">Patient</span><span class="val big">${esc(patientName||'—')}</span></div><div class="field"><span class="lbl">MRN</span><span class="val iv-72126da2">${esc(r.mrn||'—')}</span></div><div class="field"><span class="lbl">Test</span><span class="val">${esc(r.test||'—')}</span></div><div class="field"><span class="lbl">Date</span><span class="val">${esc(r.date||'—')}</span></div></div><div class="iv-9cfa2ffa"><b>Results</b><br>${esc(r.results||'—')}</div>${r.notes?`<div class="iv-a28ee01d"><b>Notes:</b> ${esc(r.notes)}</div>`:''}<div class="iv-fb391ed7">Uploaded ${r.submittedAt?esc(new Date(r.submittedAt).toLocaleString()):''} · Please confirm these results with your doctor before changing any medicine.</div></div>`;
}
function printLabSubmission(submittedAt){
  if(!currentLab||!_docId)return;
  const subs=(LS.get('lab_subs_'+_docId)||[]).filter(s=>s.labId===currentLab.labId);
  const r=subs.find(s=>String(s.submittedAt)===String(submittedAt));
  if(!r){AppDialog.alert('Report not found.');return;}
  const pat=(LS.get('lab_pat_'+_docId)||[]).find(p=>p.mrn===r.mrn);
  if(window._vxReportOverlay){_vxReportOverlay('Lab Report — '+(r.mrn||''),`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Lab Report</title><style>${_RX_PRINT_CSS}</style></head><body>${_labReportHtml(r,pat||{name:r.patName})}</body></html>`,{});}
}
function printPatientLab(submittedAt){
  if(!currentPat)return;
  const subs=(LS.get('lab_subs_'+currentPat.mrn)||[]);
  const r=subs.find(s=>String(s.submittedAt)===String(submittedAt));
  if(!r){AppDialog.alert('Report not found.');return;}
  if(window._vxReportOverlay){_vxReportOverlay('Lab Report — '+(currentPat.name||currentPat.mrn),`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Lab Report</title><style>${_RX_PRINT_CSS}</style></head><body>${_labReportHtml(r,currentPat)}</body></html>`,{});}
}
function renderLabInfo(){
  if(!currentLab)return;
  document.getElementById('lab-screen-info').innerHTML=`<div class="info-card"><div class="info-card-title">Lab Profile</div>
    <div class="irow"><span class="ikey">Name</span><span class="ival">${esc(currentLab.name)}</span></div>
    <div class="irow"><span class="ikey">Username</span><span class="ival iv-72126da2">${currentLab.username}</span></div>
    <div class="irow"><span class="ikey">Contact</span><span class="ival">${esc(currentLab.contact||'—')}</span></div>
    <div class="irow"><span class="ikey">Phone</span><span class="ival">${esc(currentLab.phone||'—')}</span></div>
    <div class="irow"><span class="ikey">Email</span><span class="ival">${esc(currentLab.email||'—')}</span></div>
    <div class="irow"><span class="ikey">Address</span><span class="ival">${esc(currentLab.address||'—')}</span></div>
    <div class="irow"><span class="ikey">Specialty</span><span class="ival">${esc(currentLab.specialty||'—')}</span></div>
  </div>`;
}

// ═══════════════════════════════════════════════════════════════
// v2.1 MEDICATION REMINDERS — local alarms per active prescription
// Parses the Rx frequency into daily times; fires Notification +
// vibration + in-app toast while the app is open. Stored locally so
// times survive restarts; user sets them once per medication.
// ═══════════════════════════════════════════════════════════════
const _REMIND_KEY='veltruvia_med_reminders';
function _remindAll(){try{return JSON.parse(localStorage.getItem(_REMIND_KEY)||'{}')}catch(e){return{}}}
function _remindSave(all){try{localStorage.setItem(_REMIND_KEY,JSON.stringify(all))}catch(e){}}
function parseFreqTimes(freq){
  const f=String(freq||'').toLowerCase();
  if(/once|daily|1x|qday|od\b/.test(f))return['08:00'];
  if(/twice|bid\b|2x/.test(f))return['08:00','20:00'];
  if(/three|tid\b|3x/.test(f))return['08:00','14:00','20:00'];
  if(/four|qid\b|4x/.test(f))return['08:00','12:00','16:00','20:00'];
  if(/q(\d+)\s*h/.test(f)){const n=Number(f.match(/q(\d+)\s*h/)[1]);const out=[];for(let h=8;h<24;h+=n)out.push(String(h).padStart(2,'0')+':00');return out.length?out:['08:00'];}
  if(/every\s+morning/.test(f))return['08:00'];
  if(/every\s+night|bedtime|qhs/.test(f))return['21:00'];
  return['08:00'];
}
function setupMedReminders(){
  try{if('Notification' in window&&Notification.permission==='default')Notification.requestPermission();}catch(e){}
  syncMedReminderTable();
}
// Builds the local medicine-reminder table from active prescriptions.
// Awaitable so the native (APK) path can schedule OS alarms after the table
// exists; silent no-op on network failure.
async function syncMedReminderTable(){
  try{
    const r=await api('/rx/my');
    if(!r||!r.ok||!r.prescriptions)return 0;
    const active=r.prescriptions.filter(p=>p.status==='active');
    const all=_remindAll();
    let added=0;
    for(const rx of active){
      if(all[rx.id])continue;
      all[rx.id]={med:rx.medication,times:parseFreqTimes(rx.frequency),enabled:true};
      added++;
    }
    // drop reminders for meds no longer active
    for(const id of Object.keys(all)){if(!active.some(p=>String(p.id)===String(id))){delete all[id];}}
    _remindSave(all);
    if(added)showToast('⏰ '+added+' medication reminder'+(added===1?'':'s')+' scheduled');
    try{scheduleNativeMedReminders();}catch(e){}
    try{scheduleNativeAppointmentReminders();}catch(e){}
    return added;
  }catch(e){return 0}
}
function checkMedReminders(){
  const all=_remindAll();
  const now=new Date();
  const cur=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  const today=now.toISOString().slice(0,10);
  for(const [id,r] of Object.entries(all)){
    if(!r.enabled||!r.times||!r.times.includes(cur))continue;
    const firedKey='veltruvia_rem_'+id+'_'+today+'_'+cur;
    if(localStorage.getItem(firedKey))continue;
    try{localStorage.setItem(firedKey,'1')}catch(e){}
    try{
      if(Notification.permission==='granted')new Notification('💊 Time for '+r.med,{body:'Scheduled dose at '+cur,body_lang:'en'});
    }catch(e){}
    try{if(navigator.vibrate)navigator.vibrate([300,150,300]);}catch(e){}
    try{showToast('💊 Time for '+r.med+' ('+cur+')');}catch(e){}
  }
}
setInterval(checkMedReminders,30000);
setTimeout(setupMedReminders,4000);

// v2.5: REAL device alarms on Android — the 30-second in-app timer above only
// fires while the app is open, which is useless for a 0-0-1 dose at night.
// With Capacitor LocalNotifications (installed in the APK build) the same
// reminder table becomes daily OS-level alarms that fire even when VELTRUVIA
// is closed. Silent no-op in browsers and desktop shells.
async function scheduleNativeMedReminders(){
  try{
    const LN=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.LocalNotifications;
    if(!LN)return;
    const all=_remindAll();
    const slots={};
    for(const r of Object.values(all)){
      if(!r||!r.enabled)continue;
      for(const t of (r.times||[])){
        (slots[t]=slots[t]||[]).push(r.med);
      }
    }
    const notifications=[];
    for(const [t,meds] of Object.entries(slots)){
      const parts=String(t).split(':').map(Number);
      const h=parts[0]||8,m=parts[1]||0;
      notifications.push({
        id:1000+(h*60+m),
        title:'💊 VELTRUVIA medicine reminder',
        body:'Time to take: '+meds.join(', ')+(meds.length>1?'':' (as prescribed)'),
        schedule:{on:{hour:h,minute:m},allowWhileIdle:true},
      });
    }
    if(!notifications.length)return 0;
    try{const p=await LN.requestPermissions();if(p&&p.display==='denied')return 0;}catch(e){}
    let pending=[];
    try{pending=((await LN.getPending())||{notifications:[]}).notifications||[];}catch(e){}
    const wanted=notifications.map(n=>n.id);
    const stale=pending.map(n=>n.id).filter(id=>id<2000&&!wanted.includes(id));
    if(stale.length){try{await LN.cancel({notifications:stale.map(id=>({id}))});}catch(e){}}
    await LN.schedule({notifications});
    console.log('[med-reminders] native daily alarms scheduled:',notifications.length);
    return notifications.length;
  }catch(e){console.debug('[med-reminders] native alarms unavailable:',e&&e.message);return 0}
}

// v2.5.1: appointment reminders as native alarms too. The server's hourly
// push scan can't reach an APK (no Web Push subscription), so on-device we
// schedule a local notification the day before each upcoming appointment.
// IDs 2000+ stay clear of the med-reminder block (1000+).
async function scheduleNativeAppointmentReminders(){
  try{
    const LN=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.LocalNotifications;
    if(!LN||!currentPat)return 0;
    let appts=[];
    try{const r=await api('/sync/get-appointments/'+currentPat.mrn);if(r&&r.ok&&r.appointments)appts=r.appointments;}catch(e){}
    if(!appts.length)appts=LS.get('appts_'+currentPat.mrn)||[];
    const now=new Date();
    const notifications=[];
    appts.forEach((a,i)=>{
      if(!a||!a.date||(a.status&&['Cancelled','Declined','Completed'].indexOf(a.status)>=0))return;
      const when=new Date(a.date+'T'+((a.time&&/^\d{1,2}:\d{2}/.test(a.time))?a.time:'09:00'));
      if(isNaN(when.getTime())||when<=now)return;
      // v2.8: a tablet only rescans while the app is open, so an appointment
      // booked less than a day ahead used to get no alarm at all. Fall back
      // to the closest useful lead time instead of skipping it: two hours
      // before, then ten minutes before, and only give up inside those ten.
      let fireAt=new Date(when.getTime()-86400000);
      if(fireAt<=now){
        fireAt=new Date(when.getTime()-2*3600000);
        if(fireAt<=now)fireAt=new Date(when.getTime()-10*60000);
        if(fireAt<=now)return;
      }
      const sameDay=fireAt.toDateString()===when.toDateString();
      // v2.8: the id comes from the appointment, not its position in the list.
      // Before this, re-sorting the list could move an alarm id onto a
      // different visit. 2000-2899 stays clear of the medicine block (1000+).
      const seed=String(a.id||'')+'|'+a.date+'|'+String(a.time||'')+'|'+String(a.type||'');
      let hash=0;
      for(let k=0;k<seed.length;k++)hash=(hash*31+seed.charCodeAt(k))|0;
      notifications.push({
        id:2000+(Math.abs(hash)%900),
        title:sameDay?'📅 Appointment today':'📅 Appointment tomorrow',
        body:(a.type||'Visit')+' on '+a.date+(a.time?' at '+a.time:'')+'. Tap to review.',
        schedule:{at:fireAt.toISOString(),allowWhileIdle:true},
      });
    });
    let pending=[];
    try{pending=((await LN.getPending())||{notifications:[]}).notifications||[];}catch(e){}
    const wanted=notifications.map(n=>n.id);
    const stale=pending.map(n=>n.id).filter(id=>id>=2000&&id<3000&&!wanted.includes(id));
    if(stale.length){try{await LN.cancel({notifications:stale.map(id=>({id}))});}catch(e){}}
    if(notifications.length)await LN.schedule({notifications});
    console.log('[appt-reminders] native appointment alarms scheduled:',notifications.length);
    return notifications.length;
  }catch(e){console.debug('[appt-reminders] native alarms unavailable:',e&&e.message);return 0}
}

// ═══════════════════════════════════════════════════════════════
// 🪑 PATIENT WAITING ROOM (v2.3) — join puts you in a queue; the
// doctor admits you and the call starts automatically.
// ═══════════════════════════════════════════════════════════════
const _origPromptJoinVideo=promptJoinVideo;
promptJoinVideo=async function(){
  try{
    const r=await api('/sync/th/my-rooms/'+(_docId||'unknown')+'/'+currentPat.mrn);
    if(r.ok&&r.rooms&&r.rooms.length){
      joinVideoCall(r.rooms[0].id);
      return;
    }
  }catch(e){}
  const code=await AppDialog.prompt('Enter video room code from your doctor:');
  if(!code||!code.trim())return;
  const rc=code.trim().toUpperCase();
  // Check the code first, so we do not ask for the camera for a bad code.
  // queue/join exists on every server version and works by room code alone,
  // so the phone does not need the doctor's id.
  try{
    await api('/sync/th/queue/join',{method:'POST',body:JSON.stringify({roomCode:rc})});
  }catch(e){
    if(e&&(e.status===404||e.status===403)){
      AppDialog.alert('Room '+rc+' was not found. Ask your doctor for a new code.');return;
    }
    if(e&&e.status===401){AppDialog.alert('Your session ended. Please log in again.');return;}
    // Network problem: try the room anyway. The call screen shows the error.
  }
  // Join now. The doctor sees the room in the active room list and joins it.
  joinVideoCall(rc);
};
function showWaitingRoom(roomCode){
  const existing=document.getElementById('th-waiting-overlay');if(existing)existing.remove();
  const ov=document.createElement('div');ov.id='th-waiting-overlay';
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:9998;display:flex;align-items:center;justify-content:center';
  ov.innerHTML=`<div class="iv-e78cc654">
    <div class="iv-2817fc3a">🪑</div>
    <div class="iv-5eeb5e8e">You're in the waiting room</div>
    <div class="iv-794a20ea">The doctor will bring you in shortly — keep this screen open.</div>
    <div id="th-wait-spin" class="iv-4e7271fd">waiting…</div>
    <button id="th-wait-cancel" class="iv-92604d7f">Leave waiting room</button>
  </div>`;
  document.body.appendChild(ov);
  const started=Date.now();
  const poll=setInterval(async()=>{
    try{
      // Ask by room code. This does not need the doctor's id, so typed codes
      // work on a phone that has no doctor profile saved. Older servers have
      // no room-status route (they answer 404 "Endpoint not found"); for those,
      // ask the queue endpoint, which also reports the room status by code.
      let room;
      try{
        room=await api('/sync/th/room-status/'+encodeURIComponent(roomCode));
      }catch(err){
        if(err&&err.status===404&&/endpoint not found/i.test(err.message||'')){
          room=await api('/sync/th/queue/join',{method:'POST',body:JSON.stringify({roomCode})});
        }else{throw err;}
      }
      if(room&&room.status==='active'){clearInterval(poll);ov.remove();joinVideoCall(roomCode);return}
      const mins=Math.floor((Date.now()-started)/60000);
      const sp=document.getElementById('th-wait-spin');if(sp)sp.textContent='waiting · '+mins+' min';
    }catch(e){
      const sp=document.getElementById('th-wait-spin');
      if(e&&(e.status===404||e.status===403)){
        clearInterval(poll);
        if(sp)sp.textContent=(e.message||'Room not found')+' — ask your doctor for a new code.';
        return;
      }
      if(sp)sp.textContent='connecting… retrying';
    }
  },3000);
  document.getElementById('th-wait-cancel').onclick=async()=>{
    clearInterval(poll);
    try{await api('/sync/th/queue/leave',{method:'POST',body:JSON.stringify({roomCode})})}catch(e){}
    ov.remove();
  };
}
