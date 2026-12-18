// ═══════════════════════════════════════════════════════════════════
// LAB TREND EXPLAINER (local, rule-based)
// Compares the saved lab results of one patient and writes a short
// plain-language line for each test. It reads only saved values, calls
// no outside service, and gives no diagnosis and no dose.
// Feature switch: labTrend (off by default).
// To undo: delete this file and its <script> line in index.html.
// ═══════════════════════════════════════════════════════════════════

function ltEnabled(){
  const f=window.VELTRUVIA_FLAGS;
  return !!(f&&f.labTrend===true);
}
function applyLabTrendFlag(){
  const on=ltEnabled();
  document.querySelectorAll('[data-labtrend-btn]').forEach(el=>{el.style.display=on?'':'none';});
}
window.addEventListener('veltruvia:flags',applyLabTrendFlag);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',applyLabTrendFlag);
else applyLabTrendFlag();

function _ltDate(d){
  if(!d)return '';
  const dt=new Date(String(d)+'T00:00:00');
  if(isNaN(dt))return String(d);
  return dt.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
}

function _ltNum(v){
  if(v===null||v===undefined||v==='')return null;
  const n=Number(String(v).trim());
  return Number.isFinite(n)?n:null;
}

// Read the low and high limit from a recorded range like "12.0–15.5".
// Returns null when the range is not a simple two-number range.
function _ltRange(ref){
  const m=String(ref||'').match(/^\s*([\d.]+)\s*(?:-|–|—|to)\s*([\d.]+)/i);
  if(!m)return null;
  const lo=Number(m[1]),hi=Number(m[2]);
  if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi<lo)return null;
  return {lo,hi};
}

// Collect all saved lab results for one patient:
// 1) results typed into the record (p.labs), and
// 2) reports sent by a partner lab (lab_subs_*), which keep their own shape.
function ltCollectLabs(p){
  const out=(p&&Array.isArray(p.labs)?p.labs:[]).filter(l=>l&&l.name);
  const mrn=String((p&&p.mrn)||'').toLowerCase();
  if(!mrn)return out;
  let keys=[];
  try{keys=LS.keys('lab_subs_');}catch(e){}
  keys.forEach(k=>{
    const subs=LS.get(k);
    if(!Array.isArray(subs))return;
    subs.forEach(s=>{
      if(!s||String(s.mrn||'').toLowerCase()!==mrn||!Array.isArray(s.results))return;
      s.results.forEach(r=>{
        if(!r||!r.test)return;
        const val=r.value;
        const n=_ltNum(val);
        const rg=_ltRange(r.refRange);
        let status='';
        if(n!==null&&rg){status=n<rg.lo?'Low':n>rg.hi?'High':'';}
        out.push({
          date:s.date||s.submittedAt||'',
          name:r.test,
          value:val,
          unit:r.unit||'',
          ref:r.refRange||'',
          status:status,
          source:s.labName||'Lab report',
        });
      });
    });
  });
  return out;
}

// Build one trend row per test name from a lab list.
// Each lab entry: {date, name, value, ref, status}.
function ltBuildTrend(labs){
  const byName={};
  (labs||[]).forEach(l=>{
    if(!l||!l.name)return;
    const key=String(l.name).trim().toLowerCase();
    if(!key)return;
    (byName[key]=byName[key]||{name:String(l.name).trim(),rows:[]}).rows.push(l);
  });
  const out=[];
  Object.values(byName).forEach(g=>{
    const rows=g.rows.slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
    const last=rows[rows.length-1];
    const prev=rows.length>1?rows[rows.length-2]:null;
    const lastN=_ltNum(last.value);
    const prevN=prev?_ltNum(prev.value):null;
    let dir=null,pct=null,unitChanged=false;
    if(prev){
      // Different units are not comparable (for example g/dL and g/L).
      const uPrev=String(prev.unit||'').trim().toLowerCase();
      const uLast=String(last.unit||'').trim().toLowerCase();
      if(lastN!==null&&prevN!==null&&uPrev===uLast){
        if(lastN>prevN)dir='up';
        else if(lastN<prevN)dir='down';
        else dir='same';
        if(prevN!==0)pct=Math.round(((lastN-prevN)/Math.abs(prevN))*1000)/10;
      } else if(uPrev!==uLast||String(last.value)!==String(prev.value)){
        dir='changed';
        if(uPrev!==uLast)unitChanged=true;
      }
    }
    const status=String(last.status||'');
    const serious=status==='Critical'?3:['High','Low'].includes(status)?2:(dir==='up'||dir==='down'||dir==='changed')?1:0;

    const withUnit=(v,u)=>String(v)+(u?' '+u:'');
    let text='';
    if(!prev){
      text='First recorded result for this test: '+withUnit(last.value,last.unit)+(status?' ('+status+')':'')+'.';
    } else {
      const arrow=dir==='up'?'went up':dir==='down'?'went down':dir==='same'?'stayed the same':dir==='changed'?'changed':'was recorded again';
      text=g.name+' '+arrow+' from '+withUnit(prev.value,prev.unit)+' ('+_ltDate(prev.date)+') to '+withUnit(last.value,last.unit)+' ('+_ltDate(last.date)+')';
      if(unitChanged)text+='. The unit changed, so the two values are not compared directly';
      else if(pct!==null&&dir!=='same')text+=' — about '+Math.abs(pct)+'% '+(dir==='up'?'higher':'lower');
      text+='.';
      if(status==='Critical')text+=' This result is marked Critical.';
      else if(status==='High')text+=' This result is above the normal range (High).';
      else if(status==='Low')text+=' This result is below the normal range (Low).';
      else if(status==='Normal')text+=' This result is marked Normal.';
    }
    const color=status==='Critical'?'var(--red)':status==='High'?'var(--orange)':status==='Low'?'var(--blue)':status==='Normal'?'var(--green)':'var(--text-muted)';
    out.push({
      name:g.name, last, prev, dir, pct, status, serious, color, text,
    });
  });
  out.sort((a,b)=>b.serious-a.serious||String(b.last.date||'').localeCompare(String(a.last.date||''))||a.name.localeCompare(b.name));
  return out;
}

async function showLabTrend(mrn){
  if(!ltEnabled()){AppDialog.alert('Lab trend is turned off by the administrator.');return;}
  const wanted=String(mrn||'').trim();
  if(!wanted){AppDialog.alert('Select a patient first.');return;}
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

  const rows=ltBuildTrend(ltCollectLabs(p));
  const shown=rows.slice(0,15);
  const body=shown.length
    ?shown.map(r=>`<div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:12.5px;">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline;">
          <b>${esc(r.name)}</b>
          <span style="color:${r.color};font-weight:700;flex:0 0 auto;">${esc((r.last.value===null||r.last.value===undefined?'':String(r.last.value))+(r.last.unit?' '+r.last.unit:''))}${r.status?' · '+esc(r.status):''}</span>
        </div>
        <div style="color:var(--text-muted);margin-top:2px;line-height:1.4;">${esc(r.text)}</div>
        ${r.last.ref?`<div style="color:var(--text-dim);font-size:11px;margin-top:1px;">Ref: ${esc(String(r.last.ref))}</div>`:''}
      </div>`).join('')
    :'<div style="color:var(--text-dim);font-size:12px;padding:8px 0;">No lab results recorded.</div>';

  const old=document.getElementById('lab-trend-modal');
  if(old)old.remove();
  const overlay=document.createElement('div');
  overlay.id='lab-trend-modal';
  overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-modal','true');
  overlay.setAttribute('aria-labelledby','lab-trend-title');
  overlay.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:10050;display:flex;align-items:center;justify-content:center;padding:16px;';
  overlay.innerHTML=`<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;max-width:600px;width:100%;max-height:88vh;overflow-y:auto;padding:20px;position:relative;box-shadow:0 20px 50px rgba(0,0,0,.45);">
    <button data-action="elRemove:lab-trend-modal" aria-label="Close lab trend" style="position:absolute;top:12px;right:12px;background:none;border:none;color:var(--text-dim);font-size:18px;cursor:pointer;">✕</button>
    <div style="font-size:10px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:var(--blue);margin-bottom:4px;">🧠 Lab trend · local</div>
    <div id="lab-trend-title" style="font-size:19px;font-weight:800;padding-right:28px;">${esc(p.name||wanted)}</div>
    <div style="font-size:12px;color:var(--text-muted);font-family:var(--mono);margin-top:2px;">MRN ${esc(p.mrn||wanted)}</div>
    <div style="margin-top:10px;">${body}</div>
    ${rows.length>15?`<div style="font-size:11px;color:var(--text-dim);margin-top:6px;">Showing 15 of ${rows.length} tests.</div>`:''}
    <div style="margin-top:14px;padding:8px 10px;border-radius:8px;background:var(--surface2);border:1px solid var(--border);font-size:11px;color:var(--text-muted);">
      This compares only the lab results saved in this record. It explains the numbers and does not give a diagnosis or a dose. It does not replace clinical judgment.
    </div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
      <button class="btn btn-ghost btn-sm" data-action="elRemove:lab-trend-modal">Close</button>
      <button class="btn btn-primary btn-sm" data-action="elRemove:lab-trend-modal;;openCalendarPatient:${escAttr(p.mrn||wanted)}">Open full record</button>
    </div>
  </div>`;
  overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove();});
  document.body.appendChild(overlay);
  const closeBtn=overlay.querySelector('button');
  if(closeBtn)closeBtn.focus();
}
