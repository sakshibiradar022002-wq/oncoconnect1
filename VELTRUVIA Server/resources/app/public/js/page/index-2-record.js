
function openRecord(mrn){
  selectedMRN=mrn;const p=LS.get('pat_'+mrn);if(!p)return;
  rLabs=[...(p.labs||[])];rMeds=[...(p.meds||[])];
  rAllergies=(p.allergies||[]).map(a=>typeof a==='string'?{name:a,severity:'Mild'}:a);
  buildRecordTabs(p);
  document.getElementById('rec-pat-name').textContent=p.name;
  document.getElementById('rec-pat-mrn').textContent='MRN: '+p.mrn;
  document.getElementById('record-shell').classList.add('open');
  document.querySelectorAll('.rnav-item').forEach(n=>n.classList.remove('active'));
  document.querySelectorAll('.rtab').forEach(t=>t.classList.remove('active'));
  document.querySelector('.rnav-item').classList.add('active');
  document.getElementById('rt-identity').classList.add('active');
  setTimeout(()=>{rCalcBP();rCalcBMI();rCalcAge();rCalcSpO2();rCalcTemp();calcEQD2();renderAllergyTags();renderLabsTable();renderMedList();renderRecordLogs(mrn);loadTrendsTab(mrn);renderRecordAppts(mrn);renderQuickSummary();checkDrugAllergyWarning();rCalcEGFR();renderMDTNotes(mrn);renderImagingReports(mrn);if(typeof rImgLoadGallery==='function')rImgLoadGallery();renderDrugInteractionBanner(mrn);renderRecordClinicalSupport(mrn);importLabSubs(mrn);renderLabReqs(mrn);rRxLoadAllergySummary();rRxLoadServerPrescriptions();rNotesLoad();rChemoLoad();rRefLoad();rDocsLoad();rOutLoad();loadNCCNTab(mrn);loadPatientBilling(mrn);rDssInit();rAlertLoad(mrn);renderTumorBoard();renderTimeline();renderCaregiver();renderBillingOps();},50);
}

function buildRecordTabs(p){
  const c=document.getElementById('record-content');
  c.innerHTML=`
  <!-- ══ TAB 1: IDENTITY ══ -->
  <div id="rt-identity" class="rtab active">
    <div class="iv-3542654d">
      <div class="iv-729d2fa4"><div class="iv-1668ca12">MRN</div><div class="iv-4b5294e3">${p.mrn}</div></div>
      <div class="iv-668077da"></div>
      <div class="iv-729d2fa4"><div class="iv-1668ca12">Age / Gender</div><div class="iv-88697aec">${p.age||'—'} / ${p.gender||'—'}</div></div>
      <div class="iv-668077da"></div>
      <div class="iv-729d2fa4"><div class="iv-1668ca12">Diagnosis</div><div class="iv-88697aec">${esc(p.diag||'—')}</div></div>
      <div class="iv-668077da"></div>
      <div class="iv-729d2fa4"><div class="iv-1668ca12">ECOG</div><div class="iv-88697aec">${p.ecog||'—'}</div></div>
      <div class="iv-668077da"></div>
      <div class="iv-729d2fa4"><div class="iv-1668ca12">Phase</div><div class="iv-88697aec">${p.phase||'—'}</div></div>
      <div class="iv-668077da"></div>
      <div class="iv-729d2fa4"><div class="iv-1668ca12">Disease Status</div><div class="iv-88697aec">${p.diseaseStatus||'Stable'}</div></div>
    </div>
    <div id="r-allergy-drug-warn" class="iv-bad19e53"></div>
    <div class="rt-section">
      <div class="rt-title">Core Identity</div>
      <div class="g3">
        <div class="fg"><label>Full Name *</label><input id="r-name" value="${esc(p.name)}"></div>
        <div class="fg"><label>MRN</label><input id="r-mrn" value="${esc(p.mrn)}" readonly class="iv-0f19432c"></div>
        <div class="fg"><label>Email</label><input id="r-email" value="${esc(p.email||'')}"></div>
        <div class="fg"><label>Date of Birth</label><input type="date" id="r-dob" value="${p.dob||''}" data-action-input="rCalcAge"></div>
        <div class="fg"><label>Age</label><input id="r-age" readonly value="${p.age||''}" placeholder="Auto"></div>
        <div class="fg"><label>Gender</label><select id="r-gender">${['Male','Female','Other','Prefer not to say'].map(o=>`<option${p.gender===o?' selected':''}>${o}</option>`).join('')}</select></div>
        <div class="fg"><label>Blood Group</label><select id="r-blood">${['O+','O-','A+','A-','B+','B-','AB+','AB-','Unknown'].map(o=>`<option${p.blood===o?' selected':''}>${o}</option>`).join('')}</select></div>
        <div class="fg"><label>Phone</label><input id="r-phone" value="${esc(p.phone||'')}"></div>
        <div class="fg"><label>Treatment Phase</label><select id="r-phase">${['Diagnosis','Pre-Treatment','Treatment Phase','Post-Treatment','Monitoring','Palliative'].map(o=>`<option${p.phase===o?' selected':''}>${o}</option>`).join('')}</select></div>
      </div>
    </div>
    <div class="rt-section">
      <div class="rt-title">Extended Demographics</div>
      <div class="g4">
        <div class="fg"><label>Occupation</label><input id="r-occupation" value="${esc(p.occupation||'')}"></div>
        <div class="fg"><label>Ethnicity</label><select id="r-ethnicity">${['Prefer not to say','South Asian','East Asian','Arab / Middle Eastern','Black / African','White / Caucasian','Hispanic / Latino','Mixed','Other'].map(o=>`<option${(p.ethnicity||'Prefer not to say')===o?' selected':''}>${o}</option>`).join('')}</select></div>
        <div class="fg"><label>Religion / Dietary</label><select id="r-religion">${['Not specified','Muslim','Christian','Hindu','Sikh','Jewish','Buddhist','Other'].map(o=>`<option${(p.religion||'Not specified')===o?' selected':''}>${o}</option>`).join('')}</select></div>
        <div class="fg"><label>Primary Language</label><input id="r-language" value="${esc(p.language||'')}"></div>
        <div class="fg"><label>Health Literacy</label><select id="r-literacy">${['Not assessed','High – reads medical material','Moderate – basic health info','Low – needs verbal explanation','Requires interpreter'].map(o=>`<option${(p.literacy||'Not assessed')===o?' selected':''}>${o}</option>`).join('')}</select></div>
        <div class="fg"><label>Socioeconomic Status</label><select id="r-socio">${['Not recorded','High','Middle','Low','Below poverty line'].map(o=>`<option${(p.socio||'Not recorded')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      </div>
    </div>
    <div class="rt-section">
      <div class="rt-title">Emergency Contact</div>
      <div class="g3">
        <div class="fg"><label>Name</label><input id="r-emergency-name" value="${esc(p.emergencyName||'')}"></div>
        <div class="fg"><label>Phone</label><input id="r-emergency-phone" value="${esc(p.emergencyPhone||'')}"></div>
        <div class="fg"><label>Relationship</label><select id="r-emergency-rel">${['Spouse','Parent','Child','Sibling','Friend','Caregiver','Other'].map(o=>`<option${(p.emergencyRel||'')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      </div>
    </div>
    <div class="rt-section">
      <div class="rt-title">Caregiver Access</div>
      <div id="r-caregiver" class="iv-6cb285c6">Loading…</div>
    </div>
    <div class="rt-section">
      <div class="rt-title">Insurance</div>
      <div class="g3">
        <div class="fg"><label>Provider</label><input id="r-insurance" value="${esc(p.insurance||'')}"></div>
        <div class="fg"><label>Policy ID</label><input id="r-insurance-id" value="${esc(p.insuranceId||'')}"></div>
        <div class="fg"><label>Referral Source</label><input id="r-referral" value="${esc(p.referral||'')}"></div>
      </div>
    </div>
  </div>

  <!-- ══ TAB 2: METRICS ══ -->
  <div id="rt-metrics" class="rtab">
    <div class="g2">
      <div>
        <div class="rt-title">Vitals &amp; Anthropometrics</div>
        <div class="g3">
          <div class="fg"><label>Height (cm)</label><input id="r-h" type="number" min="80" max="250" value="${p.height||''}" placeholder="cm" data-action-input="rCalcBMI"></div>
          <div class="fg"><label>Weight (kg)</label><input id="r-w" type="number" min="20" max="300" value="${p.weight||''}" placeholder="kg" data-action-input="rCalcBMI"></div>
          <div class="fg"><label>BMI (Auto)</label><input id="r-bmi" value="${p.bmi||''}" readonly class="iv-0f19432c"></div>
        </div>
        <div id="r-bmi-cat" class="iv-9114ba37"></div>
        <div class="vitals-box">
          <div class="vitals-box-label">Blood Pressure <span id="r-bp-badge" class="iv-d57cb302"></span></div>
          <div class="g2">
            <div class="fg iv-df671843"><label>Systolic (mmHg)</label><input id="r-sys" type="number" min="70" max="260" value="${p.bp_sys||'120'}" data-action-input="rCalcBP"></div>
            <div class="fg iv-df671843"><label>Diastolic (mmHg)</label><input id="r-dia" type="number" min="40" max="150" value="${p.bp_dia||'80'}" data-action-input="rCalcBP"></div>
          </div>
        </div>
        <div class="vitals-box iv-d2c171b1">
          <div class="vitals-box-label">Heart / Pulse</div>
          <div class="g2">
            <div class="fg iv-df671843"><label>Heart Rate (bpm)</label><input id="r-hr" type="number" min="20" max="300" value="${p.hr||'72'}"></div>
            <div class="fg iv-df671843"><label>Rhythm</label><select id="r-rhythm">${['Regular','Irregular','A-Fib','Bradycardia','Tachycardia'].map(o=>`<option${(p.rhythm||'Regular')===o?' selected':''}>${o}</option>`).join('')}</select></div>
          </div>
        </div>
        <div class="vitals-box iv-d2c171b1">
          <div class="vitals-box-label">SpO₂ / Temperature / Respiratory Rate</div>
          <div class="g3">
            <div class="fg iv-df671843"><label>SpO₂ (%)</label><input id="r-spo2" type="number" min="50" max="100" value="${p.spo2||''}" data-action-input="rCalcSpO2"></div>
            <div class="fg iv-df671843"><label>Temperature (°C)</label><input id="r-temp" type="number" min="30" max="45" step="0.1" value="${p.temp||''}" data-action-input="rCalcTemp"></div>
            <div class="fg iv-df671843"><label>Resp Rate (/min)</label><input id="r-rr" type="number" min="5" max="60" value="${p.rr||''}"></div>
          </div>
          <div id="r-spo2-alert" class="iv-6a2ca988"></div>
          <div id="r-temp-alert" class="iv-6a2ca988"></div>
        </div>

        <div class="iv-56f43562"><div class="rt-title">Performance Status</div>
          <div class="g2">
            <div class="fg"><label>ECOG Performance Status</label><select id="r-ecog">${['0 - Fully active','1 - Restricted in strenuous activity','2 - Ambulatory, >50% of waking','3 - Limited self-care, >50% in bed','4 - Completely disabled'].map(o=>`<option${(p.ecog||'0 - Fully active')===o?' selected':''}>${o}</option>`).join('')}</select></div>
            <div class="fg"><label>KPS (Karnofsky 0-100)</label><input id="r-kps" type="number" min="0" max="100" value="${p.kps||''}" placeholder="0-100"></div>
          </div>
        </div>

        <div class="iv-56f43562"><div class="rt-title">Neurological Examination</div>
          <div class="g3">
            <div class="fg"><label>GCS (E+V+M)</label>
              <div class="iv-25b52886">
                <input id="r-gcs" type="number" min="3" max="15" value="${p.gcs||''}" placeholder="Total" data-action-input="rCalcGCS" class="iv-97445a8d">
                <div class="iv-7491483f">E<input id="r-gcs-e" type="number" min="1" max="4" value="${p.gcsE||''}" class="iv-d99c44ad"> V<input id="r-gcs-v" type="number" min="1" max="5" value="${p.gcsV||''}" class="iv-d99c44ad"> M<input id="r-gcs-m" type="number" min="1" max="6" value="${p.gcsM||''}" class="iv-d99c44ad"></div>
              </div>
              <div id="r-gcs-label" class="iv-5d9b4940">${p.gcs?(p.gcs>=13?'Mild (13-15)':p.gcs>=9?'Moderate (9-12)':'Severe (3-8)'):''}</div>
            </div>
            <div class="fg"><label>mRS</label><select id="r-mrs">${['0 – No symptoms','1 – Minor, no restriction','2 – Slight disability','3 – Moderate, needs help','4 – Moderately severe','5 – Severe, constant care','6 – Death'].map(o=>`<option${(p.mrs||'0 – No symptoms')===o?' selected':''}>${o}</option>`).join('')}</select></div>
            <div class="fg"><label>Barthel ADL (0-100)</label><input id="r-barthel" type="number" min="0" max="100" step="5" value="${p.barthel||''}" placeholder="100=Independent"></div>
          </div>
          <div class="g3 iv-8a77e5a3">
            <div class="fg"><label>Motor Right</label><select id="r-motor-r">${['Normal','Mild weakness (4/5)','Moderate (3/5)','Severe (2/5)','Trace (1/5)','Plegia (0/5)'].map(o=>`<option${(p.motorR||'Normal')===o?' selected':''}>${o}</option>`).join('')}</select></div>
            <div class="fg"><label>Motor Left</label><select id="r-motor-l">${['Normal','Mild weakness (4/5)','Moderate (3/5)','Severe (2/5)','Trace (1/5)','Plegia (0/5)'].map(o=>`<option${(p.motorL||'Normal')===o?' selected':''}>${o}</option>`).join('')}</select></div>
            <div class="fg"><label>Speech</label><select id="r-speech">${['Normal','Mild dysarthria','Severe dysarthria','Expressive aphasia','Receptive aphasia','Global aphasia'].map(o=>`<option${(p.speech||'Normal')===o?' selected':''}>${o}</option>`).join('')}</select></div>
            <div class="fg"><label>Visual Field</label><select id="r-visual">${['Normal','Bitemporal hemianopia','Left homonymous','Right homonymous','Other deficit'].map(o=>`<option${(p.visual||'Normal')===o?' selected':''}>${o}</option>`).join('')}</select></div>
            <div class="fg"><label>MMSE (0-30)</label><input id="r-mmse" type="number" min="0" max="30" value="${p.mmse||''}"></div>
            <div class="fg"><label>Cranial Nerve Deficits</label><input id="r-cranial" value="${esc(p.cranial||'')}"></div>
          </div>
        </div>

        <div class="iv-56f43562"><div class="rt-title">Renal Function &amp; Dosing</div>
          <div class="g3">
            <div class="fg"><label>Serum Creatinine (mg/dL)</label><input id="r-creat" type="number" step="0.01" value="${p.creat||''}" data-action-input="rCalcEGFR"></div>
            <div class="fg"><label>eGFR (CKD-EPI 2021)</label><input id="r-egfr" readonly value="${p.egfr||''}" class="iv-6dfbe77e"><div id="r-egfr-stage" class="iv-c0ce76ab"></div></div>
            <div class="fg"><label>BSA Mosteller (m²)</label><input id="r-bsa" readonly value="${p.bsa||''}" class="iv-6dfbe77e"></div>
          </div>
        </div>
      </div>

      <!-- RIGHT COLUMN -->
      <div class="iv-c7da9158">
        <!-- ALLERGIES -->
        <div class="info-card">
          <div class="iv-7f5b67ce">
            <div class="info-card-title iv-bf7f60a9">⚠️ Allergies</div>
            <span id="r-allergy-count-badge" class="iv-e1f4098f">0</span>
          </div>
          <div class="iv-612952c6">
            <input id="r-allergy-inp" placeholder="Allergen name…" autocomplete="off" data-action-enter="prevent;;rAddAllergy" class="iv-0409a108">
            <select id="r-allergy-sev" class="iv-c94361b9">
              <option>Mild</option><option>Moderate</option><option>Severe</option><option>Life-threatening</option>
            </select>
            <button data-action="rAddAllergy" class="iv-e10f01f6">+</button>
          </div>
          <div id="r-allergy-tags" class="iv-5ccd2f35"></div>
          <div class="iv-612952c6 iv-2acebbcb"><button class="btn btn-ghost btn-sm" data-action="rImportFhirAllergies">Import FHIR bundle</button><input type="file" id="r-fhir-allergy-file" accept="application/json,.json" class="iv-6b99de8b"></div>
        </div>

        <!-- COMORBIDITIES -->
        <div class="info-card">
          <div class="info-card-title">🩺 Comorbidities</div>
          <div class="iv-489324a1">
            ${['Hypertension','Diabetes T2','CKD','Epilepsy/Seizures','DVT/PE','Cardiac Disease','Liver Disease','Thyroid Disorder','Depression/Anxiety','Other Malignancy'].map(c=>{
              const checked=(p.comorbidities||[]).includes(c);
              return `<label class="${checked?'iv-9a9dbeda':'iv-86e560c8'}" data-action="labelclick">
                <input type="checkbox" class="comor-cb iv-6b99de8b" value="${c}" ${checked?'checked':''}>${c}
              </label>`;
            }).join('')}
          </div>
        </div>

        <!-- CLINICAL NOTES -->
        <div class="info-card">
          <div class="info-card-title">📝 Clinical Notes</div>
          <textarea id="r-clin-notes" rows="4" placeholder="Assessment, plan, observations…" class="iv-0e4fca9f">${esc(p.clinNotes||'')}</textarea>
        </div>

      </div>
    </div>
  </div>

  <!-- ══ TAB 3: DIAGNOSIS ══ -->
  <div id="rt-diagnosis" class="rtab">
    <div class="rt-title">Disease Status</div>
    <div class="iv-72118ffd">
      ${[['Active','#1a56db'],['Stable','#0891b2'],['Remission','#059669'],['Progression','#dc2626'],['Relapse','#d97706'],['Deceased','#6e7681']].map(([s,col])=>{
        const active=(p.diseaseStatus||'Stable')===s;
        return `<button data-action="setDS:@this,${s}" data-ds="${s}" class="ds-btn${active?' active '+(col==='#1a56db'?'iv-2a0be3ca':col==='#0891b2'?'iv-70bab652':col==='#059669'?'iv-325981e9':col==='#dc2626'?'iv-7c5c9681':col==='#d97706'?'iv-65967b38':'iv-4f66340d'):''}">${s}</button>`;
      }).join('')}
    </div>
    <input type="hidden" id="r-ds" value="${p.diseaseStatus||'Stable'}">

    <div class="rt-title">Primary Diagnosis</div>
    <div class="info-card">
      <div class="fg"><label>Diagnosis Name</label><input id="r-diag" value="${esc(p.diag||'')}"></div>
      <div class="g2">
        <div class="fg iv-11696618"><label>ICD-10/11 Code</label><div class="iv-49cd0921"><input id="r-icd" value="${esc(p.icd10||'')}" class="iv-7f8cc3d9"><button class="btn btn-ghost btn-sm" data-action="openICDLookup">Browse</button></div></div>
        <div class="fg iv-11696618"><label>WHO CNS Grade (2021)</label><select id="r-who">${['Not Graded','WHO Grade I','WHO Grade II','WHO Grade III','WHO Grade IV'].map(o=>`<option${(p.whoGrade||'Not Graded')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      </div>
    </div>

    <div class="g2">
      <div class="info-card">
        <div class="info-card-title">Classification</div>
        <div class="fg"><label>Primary Site</label><select id="r-site">${['','Frontal lobe','Temporal lobe','Parietal lobe','Occipital lobe','Cerebellum','Brainstem','Ventricular','Suprasellar','Spinal','Other'].map(o=>`<option value="${o}"${(p.primarySite||'')===o?' selected':''}>${o||'— Select —'}</option>`).join('')}</select></div>
        <div class="g2">
          <div class="fg iv-11696618"><label>Laterality</label><select id="r-lat">${['','Left','Right','Bilateral','Midline','N/A'].map(o=>`<option value="${o}"${(p.laterality||'')===o?' selected':''}>${o||'— Select —'}</option>`).join('')}</select></div>
          <div class="fg iv-11696618"><label>Histology</label><input id="r-hist" value="${esc(p.histology||'')}"></div>
          <div class="fg iv-11696618"><label>Histologic Variant</label><input id="r-histvariant" value="${esc(p.histVariant||'')}"></div>
          <div class="fg iv-11696618"><label>Date Diagnosed</label><input type="date" id="r-ddiag" value="${p.dateDiag||''}"></div>
        </div>
      </div>
      <div class="iv-c7da9158">
        <div class="info-card">
          <div class="info-card-title">TNM Staging</div>
          <div class="iv-76b8260b">
            <span class="iv-5872de20">T</span><select id="r-tnmt" class="iv-235aad76">${['TX','T0','T1','T2','T3','T4'].map(o=>`<option${(p.tnmT||'TX')===o?' selected':''}>${o}</option>`).join('')}</select>
            <span class="iv-5872de20">N</span><select id="r-tnmn" class="iv-235aad76">${['NX','N0','N1','N2','N3'].map(o=>`<option${(p.tnmN||'NX')===o?' selected':''}>${o}</option>`).join('')}</select>
            <span class="iv-5872de20">M</span><select id="r-tnmm" class="iv-235aad76">${['MX','M0','M1'].map(o=>`<option${(p.tnmM||'MX')===o?' selected':''}>${o}</option>`).join('')}</select>
            <span class="iv-ac92c729">Stage</span><input id="r-tnms" value="${p.tnmStage||''}" class="iv-a137a1f1">
          </div>
        </div>
        <div class="info-card">
          <div class="info-card-title">RECIST 1.1</div>
          <div class="g2">
            <div class="fg iv-df671843"><label>Criteria</label><select id="r-recist">${['NE – Not Evaluable','CR – Complete Response','PR – Partial Response','SD – Stable Disease','PD – Progressive Disease'].map(o=>`<option${(p.recist||'NE – Not Evaluable')===o?' selected':''}>${o}</option>`).join('')}</select></div>
            <div class="fg iv-df671843"><label>Last Assessment</label><input type="date" id="r-lass" value="${p.lastAssess||''}"></div>
            <div class="fg iv-11696618"><label>Target Lesions (mm)</label><input type="number" id="r-target" value="${p.targetLesions||'0'}" min="0"></div>
            <div class="fg iv-11696618"><label>New Lesions</label><select id="r-newlesions">${['None','Present'].map(o=>`<option${(p.newLesions||'None')===o?' selected':''}>${o}</option>`).join('')}</select></div>
          </div>
        </div>
      </div>
    </div>

    <div id="r-dss-alerts"></div>
    <div class="info-card" id="r-dss-card">
      <div class="info-card-title">Decision Support <span class="iv-ddee256c">computed from the fields above — suggested, not signed</span></div>
      <div id="r-dss" class="iv-6cb285c6"></div>
    </div>
  </div>

  <!-- ══ TAB 4: MOLECULAR ══ -->
  <div id="rt-molecular" class="rtab">
    <div class="rt-title">Core WHO CNS 2021 Panel</div>
    <div class="g4 iv-49f14f8f">
      <div class="fg"><label>IDH1</label><select id="r-idh1">${['Pending','Mutant R132H','Mutant (Other)','Wild-type','N/A'].map(o=>`<option${(p.idh1||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>MGMT Methylation</label><select id="r-mgmt">${['Pending','Methylated','Unmethylated','Indeterminate','N/A'].map(o=>`<option${(p.mgmt||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>1p/19q Co-deletion</label><select id="r-cod">${['Pending','Co-deleted','Intact','N/A'].map(o=>`<option${(p.codeletion||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>TERT Promoter</label><select id="r-tert">${['Pending','Mutant C228T','Mutant C250T','Wild-type','N/A'].map(o=>`<option${(p.tert||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>ATRX</label><select id="r-atrx">${['Pending','Lost','Retained','N/A'].map(o=>`<option${(p.atrx||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>EGFR</label><select id="r-egfrmol">${['Pending','Amplified','Not Amplified','N/A'].map(o=>`<option${(p.egfrmol||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>BRAF V600E</label><select id="r-braf">${['Pending','Mutant','Wild-type','N/A'].map(o=>`<option${(p.braf||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>H3 K27M</label><select id="r-h3k27m">${['Pending','Mutant','Wild-type','N/A'].map(o=>`<option${(p.h3k27m||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
    </div>
    <div class="rt-title">Extended Panel</div>
    <div class="g4">
      <div class="fg"><label>Ki-67 Index (%)</label><input id="r-ki67" type="number" min="0" max="100" value="${p.ki67||''}"></div>
      <div class="fg"><label>P53 Expression</label><select id="r-p53">${['Pending','Positive (>10%)','Negative (<10%)','N/A'].map(o=>`<option${(p.p53||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>PTEN Status</label><select id="r-pten">${['Pending','Lost','Retained','N/A'].map(o=>`<option${(p.pten||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>CDKN2A/B</label><select id="r-cdkn">${['Pending','Homozygous Deletion','Heterozygous Loss','Intact','N/A'].map(o=>`<option${(p.cdkn2ab||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>CDK4 Amplification</label><select id="r-cdk4">${['Pending','Amplified','Not Amplified','N/A'].map(o=>`<option${(p.cdk4||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>PDGFRA Amplification</label><select id="r-pdgfra">${['Pending','Amplified','Not Amplified','N/A'].map(o=>`<option${(p.pdgfra||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>NF1 Status</label><select id="r-nf1">${['Pending','Mutant','Wild-type','N/A'].map(o=>`<option${(p.nf1||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>FGFR1</label><select id="r-fgfr1">${['Pending','Mutant (p.K656E)','Tandem duplication','Wild-type','N/A'].map(o=>`<option${(p.fgfr1||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
    </div>
    <div class="rt-title iv-86de7ac6">Immunotherapy &amp; Tumour Mutational Markers</div>
    <div class="g4">
      <div class="fg"><label>NTRK Fusion</label><select id="r-ntrk">${['Pending','NTRK1','NTRK2','NTRK3','Not fused','N/A'].map(o=>`<option${(p.ntrk||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>TMB (mut/Mb)</label><input id="r-tmb" type="number" min="0" max="500" step="0.1" value="${p.tmb||''}"><div class="iv-c0ce76ab">${p.tmb>=10?'High (≥10)':p.tmb>0?'Low (<10)':''}</div></div>
      <div class="fg"><label>MSI Status</label><select id="r-msi">${['Pending','MSS','MSI-L','MSI-H','N/A'].map(o=>`<option${(p.msi||'Pending')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>PD-L1 Expression (%)</label><input id="r-pdl1" type="number" min="0" max="100" value="${p.pdl1||''}"><div class="iv-c0ce76ab">${p.pdl1>=50?'High ≥50%':p.pdl1>=1?'Low 1-49%':p.pdl1==0?'Negative':''}</div></div>
    </div>
  </div>

  <!-- ══ TAB 5: LABS ══ -->
  <div id="rt-labs" class="rtab">
    <div class="iv-8f42c5fc">
      <div class="rt-title iv-6153157a">Laboratory Results</div>
      <div class="iv-49cd0921">
        <button class="btn btn-ghost btn-sm iv-6b99de8b" data-labtrend-btn data-action="showLabTrend:@v:selectedMRN">📈 Lab trend</button>
        <button class="btn btn-primary btn-sm" data-action="showLabForm">+ Add Result</button>
      </div>
    </div>
    <div id="r-lab-form" class="iv-216e2fb3">
      <div class="iv-9a770e7e">
        <div class="fg iv-11696618"><label>Date</label><input type="date" id="r-lab-date"></div>
        <div class="fg iv-11696618"><label>Test</label><div class="iv-d461c96d"><input id="r-lab-test" placeholder="Search test…" autocomplete="off" data-action-input="filterLabTests:@value" data-action-focus="showLabTestDropdown" data-action-blur="blurhide:lab-test-dropdown"><div id="lab-test-dropdown" class="iv-83dff4d2"></div></div></div>
        <div class="fg iv-11696618"><label>Value</label><input id="r-lab-val"></div>
        <div class="fg iv-11696618"><label>Ref Range</label><input id="r-lab-ref"></div>
        <div class="fg iv-11696618"><label>Status</label><select id="r-lab-status"><option>Normal</option><option>High</option><option>Low</option><option>Critical</option><option>Pending</option></select></div>
      </div>
      <div class="iv-49cd0921"><button class="btn btn-ghost btn-sm" data-action="hideLabForm">Cancel</button><button class="btn btn-primary btn-sm" data-action="saveLabResult">Save</button></div>
    </div>
    <div id="r-labs-empty" class="iv-29498d48">No lab results. Click "+ Add Result" to start.</div>
    <table class="lab-table" id="r-labs-table"><thead><tr><th>Date</th><th>Test</th><th>Value</th><th>Ref Range</th><th>Status</th><th></th></tr></thead><tbody id="r-labs-body"></tbody></table>
    <!-- Lab Requests: ask a lab for a report by a date; delivered reports land in the table above -->
    <div class="iv-a26bda7d">
      <div class="iv-ea49063c">
        <div class="rt-title iv-6153157a">Lab Requests</div>
        <button class="btn btn-primary btn-sm" data-action="showLabReqForm">+ Request Report</button>
      </div>
      <div id="r-lab-req-form" class="iv-e0c3b64a">
        <div class="iv-45d2709e">
          <div class="fg iv-11696618"><label>Test / Panel needed</label><input id="r-lreq-test" placeholder="e.g. CBC + LFT"></div>
          <div class="fg iv-11696618"><label>Select Lab</label><select id="r-lreq-lab"><option value="">— Select —</option></select></div>
          <div class="fg iv-11696618"><label>Report needed by</label><input type="date" id="r-lreq-due"></div>
        </div>
        <div class="iv-49cd0921"><button class="btn btn-ghost btn-sm" data-action="hideLabReqForm">Cancel</button><button class="btn btn-primary btn-sm" data-action="sendLabReqFromRecord">Send to Lab</button></div>
      </div>
      <div id="r-lab-reqs"></div>
    </div>
  </div>

  <!-- ══ TAB 6: PRESCRIPTIONS (Merged E-Prescribing & Medication Management) ══ -->
  <div id="rt-prescriptions" class="rtab">
    <!-- Page Header -->
    <div class="iv-99f74a69">
      <div>
        <div class="iv-cc3b86e6">💊 Prescriptions</div>
        <div class="iv-1f394abe">E-prescribing & medication management · <a href="#" data-action="printDaySheet:@v:selectedMRN" class="iv-4c50f6c1">🖨 Day sheet</a></div>
      </div>
      <div class="iv-49cd0921">
        <button class="btn btn-ghost btn-sm" data-action="rRxLoadServerPrescriptions;;rRxLoadAllergySummary">🔄 Refresh</button>
      </div>
    </div>

    <!-- Prescription tabs: list ⇄ add -->
    <div class="iv-6c07a8ab">
      <button class="btn btn-sm iv-968306de" id="r-rx-tab-list" data-action="rRxTab:list">📋 Prescriptions</button>
      <button class="btn btn-ghost btn-sm" id="r-rx-tab-add" data-action="rRxTab:add">➕ Add Prescription</button>
    </div>

    <!-- Drug Interaction Banner -->
    <div id="r-drug-interaction-banner" class="iv-08fe089c"></div>

    <!-- CDS Allergy Summary -->
    <div id="r-rx-allergy-summary" class="iv-10817420">
      <div class="iv-089c1738">
        <span class="iv-1444c6ea">⚠️</span>
        <span class="iv-720fb54e">Known Patient Allergies</span>
      </div>
      <div id="r-rx-allergy-tags" class="iv-8baf0a16"></div>
      <div class="iv-98148eca">Auto-check runs before every new prescription.</div>
    </div>

    <!-- Create Prescription Form -->
    <div id="r-rx-create-form" class="iv-c2e9496f">
      <div class="iv-23e49fbf">✍️ New Prescription</div>
      <div class="g2">
        <div class="fg iv-759e41d8"><label>Medicine (brand) *</label><input id="r-med-name" placeholder="e.g. DUVANTA 20" data-action-input="rRxLiveAllergyCheck:@value"></div>
        <div class="fg iv-759e41d8"><label>Generic Name</label><input id="r-rx-generic" placeholder="Optional generic name"></div>
        <div class="fg iv-759e41d8"><label>Composition</label><input id="r-med-comp" placeholder="e.g. Duloxetine 20 mg"></div>
        <div class="fg iv-759e41d8"><label>Dosage *</label><input id="r-med-dose" placeholder="e.g. 150 mg/m²"></div>
        <div class="fg iv-759e41d8"><label>Frequency *</label><select id="r-med-freq"><option>QD</option><option>BID</option><option>TID</option><option>QID</option><option>PRN</option><option>Monthly</option><option>Cycle Day 1-5</option></select></div>
        <div class="fg iv-759e41d8"><label>When to take (0-0-1 = morning-afternoon-night)</label>
          <div class="iv-25b52886">
            <input id="r-med-m" type="number" min="0" max="4" placeholder="0" title="Morning" class="iv-5a1178fb">
            <span class="iv-73e7884c">-</span>
            <input id="r-med-a" type="number" min="0" max="4" placeholder="0" title="Afternoon" class="iv-5a1178fb">
            <span class="iv-73e7884c">-</span>
            <input id="r-med-n" type="number" min="0" max="4" placeholder="0" title="Night" class="iv-5a1178fb">
            <span class="iv-808b6c5f">M - A - N</span>
          </div>
        </div>
        <div class="fg iv-759e41d8"><label>Take it</label><select id="r-med-when"><option value="">—</option><option>Before food</option><option>After food</option><option>Empty stomach</option><option>With milk</option><option>At bedtime</option></select></div>
        <div class="fg iv-759e41d8"><label>Route</label><select id="r-med-route"><option value="oral">Oral</option><option value="iv">IV</option><option value="im">IM</option><option value="subcutaneous">Subcutaneous</option><option value="intrathecal">Intrathecal</option><option value="topical">Topical</option></select></div>
        <div class="fg iv-759e41d8"><label>Duration</label><input id="r-med-dur" placeholder="e.g. 30 days"></div>
        <div class="fg iv-759e41d8"><label>Indication</label><input id="r-med-indication" placeholder="e.g. Anti-epileptic"></div>
        <div class="fg iv-759e41d8"><label>Quantity</label><input id="r-med-qty" type="number" placeholder="# pills"></div>
      </div>
      <div class="g2">
        <div class="fg iv-759e41d8"><label>Pharmacy</label><input id="r-med-pharmacy" placeholder="Pharmacy name/address"></div>
        <div class="fg iv-759e41d8"><label>Refills</label><input id="r-med-refills" type="number" value="0" min="0" max="12"></div>
      </div>
      <div class="fg iv-759e41d8"><label>Special Instructions</label><textarea id="r-med-instructions" rows="2" placeholder="e.g. Take with food, avoid sunlight"></textarea></div>
      <!-- Live CDS allergy check -->
      <div id="r-med-allergy-check" class="iv-61a6f299"></div>
      <!-- CDS interaction check -->
      <div id="r-med-interaction-check" class="iv-c017fb54"></div>
      <div class="iv-25b52886">
        <button class="btn btn-ghost btn-sm" data-action="hide:r-rx-create-form;;hide:r-med-allergy-check;;hide:r-med-interaction-check">Cancel</button>
        <button class="btn btn-primary btn-sm" data-action="rRxPrescribeWithCDS">💊 Prescribe with CDS Check</button>
        <div class="iv-6d000617">
          <button class="btn btn-ghost btn-sm iv-11a50812" data-action="showRTabQ:rt-clinical-support,6">⚕️ Full Clinical Support</button>
        </div>
      </div>
    </div>

    <!-- Lists (shown on the Prescriptions tab) -->
    <div id="r-rx-lists">
    <!-- Active E-Prescriptions (Server) -->
    <div class="g2 iv-905d8b3d">
      <div class="info-card">
        <div class="info-card-title iv-69be3752">📋 Active E-Prescriptions <button class="btn btn-ghost btn-sm iv-5a868022" data-action="rRxLoadServerPrescriptions">Refresh</button></div>
        <div id="r-rx-server-list"><div class="empty-card">No prescriptions yet.</div></div>
      </div>
      <div class="info-card">
        <div class="info-card-title">💊 Medication List (Local)</div>
        <div id="r-med-list"><div class="empty-card">No local medications recorded.</div></div>
      </div>
    </div>

    <!-- Quick Drug Reference -->
    <div class="info-card">
      <div class="info-card-title">📖 Quick Drug Reference</div>
      <div class="iv-3e38b570">
        <div data-action="rCdsShowDrugInfo:temozolomide" data-hover="border:var(--blue)::var(--border)" class="iv-cea7dd14"><strong>TMZ</strong><br><span class="iv-d44e6a75">Temozolomide</span></div>
        <div data-action="rCdsShowDrugInfo:bevacizumab" data-hover="border:var(--blue)::var(--border)" class="iv-cea7dd14"><strong>Bevacizumab</strong><br><span class="iv-d44e6a75">Avastin</span></div>
        <div data-action="rCdsShowDrugInfo:carboplatin" data-hover="border:var(--blue)::var(--border)" class="iv-cea7dd14"><strong>Carboplatin</strong><br><span class="iv-d44e6a75">Platinum</span></div>
        <div data-action="rCdsShowDrugInfo:levetiracetam" data-hover="border:var(--blue)::var(--border)" class="iv-cea7dd14"><strong>Levetiracetam</strong><br><span class="iv-d44e6a75">Keppra</span></div>
        <div data-action="rCdsShowDrugInfo:dexamethasone" data-hover="border:var(--blue)::var(--border)" class="iv-cea7dd14"><strong>Dexa</strong><br><span class="iv-d44e6a75">Decadron</span></div>
        <div data-action="rCdsShowDrugInfo:lomustine" data-hover="border:var(--blue)::var(--border)" class="iv-cea7dd14"><strong>Lomustine</strong><br><span class="iv-d44e6a75">CCNU</span></div>
        <div data-action="rCdsShowDrugInfo:procarbazine" data-hover="border:var(--blue)::var(--border)" class="iv-cea7dd14"><strong>Procarbazine</strong><br><span class="iv-d44e6a75">Matulane</span></div>
        <div data-action="rCdsShowDrugInfo:valproic-acid" data-hover="border:var(--blue)::var(--border)" class="iv-cea7dd14"><strong>Valproic Acid</strong><br><span class="iv-d44e6a75">Depakote</span></div>
      </div>
      <div id="r-cds-drug-info" class="iv-56f43562"></div>
    </div>
    </div><!-- /r-rx-lists -->
  </div>

  <!-- ══ TAB 6B: CLINICAL SUPPORT (per-patient) ══ -->
  <div id="rt-clinical-support" class="rtab">
    <div class="iv-73f30006">
      <div class="rt-title iv-6153157a">⚕️ Clinical Decision Support</div>
    </div>

    <!-- Allergy Management -->
    <div class="g2 iv-49f14f8f">
      <div class="info-card">
        <div class="iv-7f5b67ce">
          <div class="info-card-title iv-bf7f60a9">⚠️ Patient Allergies</div>
          <span id="r-cds-allergy-count" class="iv-80813656">0</span>
        </div>
        <div id="r-cds-allergy-list" class="iv-da12f285"></div>
        <div class="iv-2fc33f2a">
          <div class="iv-c9e230b3">Add Server Allergy</div>
          <div class="g2">
            <div class="fg iv-11696618"><label>Drug Name</label><input id="r-cds-allergy-drug" placeholder="e.g. penicillin"></div>
            <div class="fg iv-11696618"><label>Reaction</label><input id="r-cds-allergy-rxn" placeholder="e.g. rash, anaphylaxis"></div>
          </div>
          <div class="fg iv-8a77e5a3"><label>Severity</label><select id="r-cds-allergy-sev"><option value="mild">Mild</option><option value="moderate" selected>Moderate</option><option value="severe">Severe</option><option value="anaphylaxis">Anaphylaxis</option></select></div>
          <button class="btn btn-primary btn-sm" data-action="rCdsAddAllergy">+ Add Allergy</button>
        </div>
      </div>

      <!-- Drug Interaction Checker -->
      <div class="info-card">
        <div class="info-card-title">🔍 Drug Interaction Check</div>
        <div class="iv-430b60a3">Checks interactions between medications. Pre-filled with patient's active meds.</div>
        <div class="fg"><label>Medications (comma-separated, min 2)</label><textarea id="r-cds-meds" rows="2" placeholder="e.g. temozolomide, valproic acid, dexamethasone"></textarea></div>
        <div class="iv-49cd0921">
          <button class="btn btn-primary btn-sm" data-action="rCdsCheckInteractions">🔍 Check Interactions</button>
          <button class="btn btn-ghost btn-sm" data-action="rCdsPrefillMeds">Auto-fill from active meds</button>
        </div>
        <div id="r-cds-interaction-results" class="iv-d6f2af6e"></div>
      </div>
    </div>

    <!-- Dosage Check + Quick Prescribe -->
    <div class="g2 iv-49f14f8f">
      <div class="info-card">
        <div class="info-card-title">💊 Dosage Validation</div>
        <div class="iv-430b60a3">Validate dose against neuro-oncology reference ranges.</div>
        <div class="g2">
          <div class="fg iv-df671843"><label>Medication</label><input id="r-cds-dose-med" placeholder="e.g. temozolomide"></div>
          <div class="fg iv-df671843"><label>Dosage</label><input id="r-cds-dose-val" placeholder="e.g. 150 mg"></div>
        </div>
        <div class="fg"><label>Frequency</label><input id="r-cds-dose-freq" placeholder="e.g. QD x 5 days"></div>
        <button class="btn btn-primary btn-sm" data-action="rCdsCheckDosage">✅ Validate Dosage</button>
        <div id="r-cds-dose-results" class="iv-56f43562"></div>
      </div>

      <div class="info-card">
        <div class="info-card-title">🚀 Clinical Prescribe</div>
        <div class="iv-430b60a3">Create a prescription with automatic allergy + interaction checks.</div>
        <div class="fg"><label>Medication *</label><input id="r-cds-rx-med" placeholder="e.g. Temozolomide"></div>
        <div class="g2">
          <div class="fg iv-df671843"><label>Dosage *</label><input id="r-cds-rx-dose" placeholder="e.g. 150 mg/m²"></div>
          <div class="fg iv-df671843"><label>Frequency *</label><select id="r-cds-rx-freq"><option>QD</option><option>BID</option><option>TID</option><option>QID</option><option>PRN</option><option>Monthly</option><option>Cycle Day 1-5</option></select></div>
        </div>
        <div class="g2">
          <div class="fg iv-df671843"><label>Route</label><select id="r-cds-rx-route"><option value="oral">Oral</option><option value="iv">IV</option><option value="im">IM</option><option value="subcutaneous">Subcutaneous</option><option value="intrathecal">Intrathecal</option><option value="topical">Topical</option></select></div>
          <div class="fg iv-df671843"><label>Duration</label><input id="r-cds-rx-dur" placeholder="e.g. 30 days"></div>
        </div>
        <div class="fg"><label>Special Instructions</label><textarea id="r-cds-rx-instr" rows="2" placeholder="e.g. Take on empty stomach"></textarea></div>
        <div id="r-cds-rx-warnings" class="iv-ea0cc7e3"></div>
        <button class="btn btn-primary btn-full" data-action="rCdsQuickPrescribe">⚕️ Prescribe with CDS Check</button>
      </div>
    </div>

    <!-- Drug Info Reference -->
    <div class="info-card">
      <div class="info-card-title">📖 Quick Drug Reference</div>
      <div class="iv-026026f7">
        <div data-action="rCdsShowDrugInfo:temozolomide" data-hover="border:var(--blue)::var(--border)" class="iv-bc5573b8"><strong>Temozolomide</strong><br><span class="iv-78d033dd">TMZ · Temodar</span></div>
        <div data-action="rCdsShowDrugInfo:bevacizumab" data-hover="border:var(--blue)::var(--border)" class="iv-bc5573b8"><strong>Bevacizumab</strong><br><span class="iv-78d033dd">Anti-VEGF · Avastin</span></div>
        <div data-action="rCdsShowDrugInfo:carboplatin" data-hover="border:var(--blue)::var(--border)" class="iv-bc5573b8"><strong>Carboplatin</strong><br><span class="iv-78d033dd">Platinum agent</span></div>
        <div data-action="rCdsShowDrugInfo:lomustine" data-hover="border:var(--blue)::var(--border)" class="iv-bc5573b8"><strong>Lomustine</strong><br><span class="iv-78d033dd">CCNU · Nitrosourea</span></div>
        <div data-action="rCdsShowDrugInfo:procarbazine" data-hover="border:var(--blue)::var(--border)" class="iv-bc5573b8"><strong>Procarbazine</strong><br><span class="iv-78d033dd">MAO inhibitor</span></div>
        <div data-action="rCdsShowDrugInfo:levetiracetam" data-hover="border:var(--blue)::var(--border)" class="iv-bc5573b8"><strong>Levetiracetam</strong><br><span class="iv-78d033dd">Antiepileptic · Keppra</span></div>
        <div data-action="rCdsShowDrugInfo:dexamethasone" data-hover="border:var(--blue)::var(--border)" class="iv-bc5573b8"><strong>Dexamethasone</strong><br><span class="iv-78d033dd">Steroid · Decadron</span></div>
        <div data-action="rCdsShowDrugInfo:valproic-acid" data-hover="border:var(--blue)::var(--border)" class="iv-bc5573b8"><strong>Valproic Acid</strong><br><span class="iv-78d033dd">Antiepileptic · Depakote</span></div>
      </div>
      <div id="r-cds-drug-info" class="iv-d6f2af6e"></div>
    </div>
  </div>

  <!-- ══ TAB 7: TREATMENT ══ -->
  <div id="rt-treatment" class="rtab">
    <div class="rt-title">Radiotherapy</div>
    <div class="g3">
      <div class="fg"><label>Technique</label><select id="r-tx-tech">${['IMRT','VMAT','SRS','SBRT','3D-CRT','Proton','Other'].map(o=>`<option${(p.txTechnique||'IMRT')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>Device</label><select id="r-tx-dev">${['LINAC','Gamma Knife','CyberKnife','Tomotherapy','Proton Unit','Other'].map(o=>`<option${(p.txDevice||'LINAC')===o?' selected':''}>${o}</option>`).join('')}</select></div>
      <div class="fg"><label>Total Dose (Gy)</label><input id="r-tx-dose" type="number" min="0" step="0.1" value="${p.txDose||''}" data-action-input="calcEQD2"></div>
      <div class="fg"><label>Fractions</label><input id="r-tx-frac" type="number" min="0" value="${p.txFractions||''}" data-action-input="calcEQD2"></div>
      <div class="fg"><label>Concurrent Chemo</label><input id="r-tx-chemo" value="${esc(p.txConcChemo||'')}"></div>
      <div class="fg"><label>Targeted Therapy</label><input id="r-tx-targeted" value="${esc(p.txTargeted||'')}"></div>
      <div class="fg"><label>Immunotherapy</label><input id="r-tx-immuno" value="${esc(p.txImmuno||'')}"></div>
      <div class="fg"><label>Start Date</label><input type="date" id="r-tx-start" value="${p.txStart||''}"></div>
      <div class="fg"><label>End Date</label><input type="date" id="r-tx-end" value="${p.txEnd||''}"></div>
      <div class="fg"><label>Regimen Status</label><select id="r-tx-regimen-status">${['Planned','Ongoing','Completed','Stopped – Toxicity','Stopped – Progression'].map(o=>`<option${(p.txRegimenStatus||'Planned')===o?' selected':''}>${o}</option>`).join('')}</select></div>
    </div>

    <div class="g2 iv-56f43562">
      <div>
        <div class="rt-title">Cycle Tracker</div>
        <div class="g2">
          <div class="fg"><label>Current Cycle</label><input id="r-tx-cycle-current" type="number" min="0" value="${p.txCycleCurrent||''}"></div>
          <div class="fg"><label>Total Cycles</label><input id="r-tx-cycle-total" type="number" min="0" value="${p.txCycleTotal||''}"></div>
        </div>
        <div class="iv-15e90203"><div class="iv-txcycle-fill" data-w="${p.txCycleCurrent&&p.txCycleTotal?Math.round(p.txCycleCurrent/p.txCycleTotal*100):0}"></div></div>
      </div>
      <div>
        <div class="rt-title">CTCAE Toxicity</div>
        <div class="fg"><label>Grade</label><select id="r-tx-ctcae">${['Grade 0 – None','Grade 1 – Mild','Grade 2 – Moderate','Grade 3 – Severe','Grade 4 – Life-threatening','Grade 5 – Death'].map(o=>`<option${(p.txCTCAE||'Grade 0 – None')===o?' selected':''}>${o}</option>`).join('')}</select></div>
        <div class="fg"><label>Description</label><input id="r-tx-toxicity" value="${esc(p.txToxicity||'')}"></div>
      </div>
    </div>

    <!-- EQD2/BED Calculator -->
    <div class="info-card iv-1b0f4999">
      <div class="info-card-title">🧮 EQD₂ / BED Calculator <span class="iv-5c392272">α/β: <input id="r-eqd2-ab" type="number" value="${p.txAlphaBeta||2}" min="1" max="20" step="0.5" data-action-input="calcEQD2" class="iv-f8b5754c"></span></div>
      <div class="iv-028065eb">
        <div class="iv-91a87015"><div class="iv-78d033dd">BED</div><div id="r-bed-val" class="iv-84023ce6">—</div></div>
        <div class="iv-91a87015"><div class="iv-78d033dd">EQD₂</div><div id="r-eqd2-val" class="iv-ee0c3f27">—</div></div>
        <div class="iv-91a87015"><div class="iv-78d033dd">Dose/Fx</div><div id="r-dpf-display" class="iv-84023ce6">—</div></div>
      </div>
    </div>

    <div class="iv-1b0f4999">
      <div class="iv-ba5de791">
        <div class="rt-title iv-6153157a">Treatment Log</div>
        <button class="btn btn-ghost btn-sm" data-action="showTxEntryForm">+ Add Entry</button>
      </div>
      <div id="r-tx-entry-form" class="iv-2ca3e7d6">
        <div class="iv-0c90ab4d">
          <div class="fg iv-11696618"><label>Date</label><input type="date" id="txe-date"></div>
          <div class="fg iv-11696618"><label>Type</label><select id="txe-type"><option>Cycle Start</option><option>Cycle Complete</option><option>Dose Modification</option><option>Toxicity Event</option><option>Protocol Change</option></select></div>
          <div class="fg iv-11696618"><label>Drug</label><input id="txe-drug"></div>
          <div class="fg iv-11696618"><label>Notes</label><input id="txe-notes"></div>
        </div>
        <div class="iv-49cd0921"><button class="btn btn-ghost btn-sm" data-action="hideTxEntryForm">Cancel</button><button class="btn btn-primary btn-sm" data-action="saveTxEntry">Save</button></div>
      </div>
      <table class="lab-table" id="r-tx-entries-table"><thead><tr><th>Date</th><th>Type</th><th>Drug</th><th>Notes</th><th></th></tr></thead><tbody id="r-tx-entries-body"></tbody></table>
      <button class="btn btn-ghost btn-sm iv-8a77e5a3" data-action="showTxEntryForm">+ Add Entry</button>
    </div>
  </div>

  <!-- ══ TAB 8: APPOINTMENTS ══ -->
  <div id="rt-appointments" class="rtab">
    <div class="iv-73f30006">
      <div class="rt-title iv-6153157a">Appointments</div>
      <div class="iv-49cd0921">
        <button class="btn btn-ghost btn-sm" data-summary-btn ${typeof psEnabled==='function'&&!psEnabled()?'class="iv-6b99de8b"':''} data-action="showPatientSummary:@v:selectedMRN">🧠 Summary</button>
        <button class="btn btn-primary btn-sm" data-action="openAddApptForm">+ Schedule</button>
      </div>
    </div>
    <div id="r-add-appt-form" class="iv-8ba1a8d4">
      <div class="g3">
        <div class="fg iv-df671843"><label>Date</label><input type="date" id="r-appt-date"></div>
        <div class="fg iv-df671843"><label>Time</label><input type="time" id="r-appt-time"></div>
        <div class="fg iv-df671843"><label>Type</label><select id="r-appt-type"><option>Follow-up</option><option>MRI Review</option><option>Lab Review</option><option>Treatment Planning</option><option>Emergency</option><option>Teleconsult</option></select></div>
      </div>
      <div class="fg iv-df671843"><label>Notes</label><input id="r-appt-notes"></div>
      <div class="iv-49cd0921"><button class="btn btn-ghost btn-sm" data-action="cancelApptForm">Cancel</button><button class="btn btn-primary btn-sm" data-action="saveAppt">Save</button></div>
    </div>
    <div id="r-appt-list"></div>
    <div id="r-reminder-status" class="iv-1b0f4999"></div>
  </div>

  <!-- ══ TAB 9: MDT NOTES ══ -->
  <div id="rt-mdt" class="rtab">
    <div id="r-tb" class="iv-905d8b3d"></div>
    <div class="iv-8f42c5fc">
      <div class="rt-title iv-6153157a">Tumor Board / MDT Notes</div>
      <button class="btn btn-primary btn-sm" data-action="showFormDate:r-mdt-form,mdt-date">+ Add Meeting</button>
    </div>
    <div id="r-mdt-form" class="iv-216e2fb3">
      <div class="g2">
        <div class="fg iv-759e41d8"><label>Meeting Date</label><input type="date" id="mdt-date"></div>
        <div class="fg iv-759e41d8"><label>Meeting Type</label><select id="mdt-type">${['Tumor Board','MDT Meeting','Case Conference','Second Opinion','Ethics Committee','Other'].map(o=>`<option>${o}</option>`).join('')}</select></div>
        <div class="fg iv-759e41d8"><label>Venue</label><input id="mdt-venue" placeholder="e.g. AKUH MDT Room"></div>
        <div class="fg iv-759e41d8"><label>Chair</label><input id="mdt-chair" placeholder="e.g. Dr. Ahmed"></div>
      </div>
      <div class="fg iv-761d3add"><label>Attending Specialists</label><input id="mdt-attendees" placeholder="e.g. Neurosurgery, Rad Onc, Pathology"></div>
      <div class="fg iv-761d3add"><label>Case Summary</label><textarea id="mdt-presentation" rows="2" placeholder="Brief case summary"></textarea></div>
      <div class="fg iv-761d3add"><label>Recommendation</label><textarea id="mdt-recommendation" rows="3" placeholder="MDT recommendation"></textarea></div>
      <div class="fg iv-761d3add"><label>Action Items</label><textarea id="mdt-actions" rows="2" placeholder="1. Repeat MRI&#10;2. Refer palliative care"></textarea></div>
      <div class="iv-a76d597a"><button class="btn btn-ghost btn-sm" data-action="hide:r-mdt-form">Cancel</button><button class="btn btn-primary" data-action="saveMDTNote">Save</button></div>
    </div>
    <div id="r-mdt-list"></div>
  </div>

  <!-- ══ TAB 10: IMAGING ══ -->
  <div id="rt-imaging" class="rtab">
    <!-- Scan gallery for this patient (images + reports merged) -->
    <div class="card iv-87c136df">
      <div class="iv-7f5b67ce">
        <div class="card-title iv-11696618">🧠 Scans (images)</div>
        <button class="btn btn-ghost btn-sm" data-action="rImgLoadGallery">↻ Refresh</button>
      </div>
      <div class="fg"><label for="r-img-file">Image or DICOM study (pick many .dcm slices at once)</label>
        <input id="r-img-file" type="file" multiple accept=".png,.jpg,.jpeg,.gif,.webp,.bmp,.dcm" class="iv-63413a3f">
      </div>
      <div class="fg"><label for="r-img-note">Note (optional)</label>
        <input id="r-img-note" placeholder="e.g. Baseline MRI, cycle 1" maxlength="300">
      </div>
      <div id="r-img-msg" class="iv-195de0c4"></div>
      <button class="btn btn-primary btn-sm" data-action="rImgUpload">⬆ Upload scan</button>
      <div id="r-img-gallery" class="iv-56f43562"><div class="empty-card">Loading scans…</div></div>
    </div>
    <div class="iv-8f42c5fc">
      <div class="rt-title iv-6153157a">Imaging Reports</div>
      <button class="btn btn-primary btn-sm" data-action="showFormDate:r-imaging-form,img-date">+ Add Report</button>
    </div>
    <div id="r-imaging-form" class="iv-216e2fb3">
      <div class="g3">
        <div class="fg iv-759e41d8"><label>Study Date</label><input type="date" id="img-date"></div>
        <div class="fg iv-759e41d8"><label>Modality</label><select id="img-modality">${['MRI Brain with contrast','MRI Brain w/o contrast','MRI Spine','CT Head','CT Chest/Abdomen/Pelvis','PET-CT','MR Spectroscopy','fMRI','DTI','Other'].map(o=>`<option>${o}</option>`).join('')}</select></div>
        <div class="fg iv-759e41d8"><label>Facility</label><input id="img-facility" placeholder="e.g. AKUH Radiology"></div>
      </div>
      <div class="g2">
        <div class="fg iv-759e41d8"><label>T1+Gd Findings</label><textarea id="img-t1" rows="2" placeholder="Enhancement characteristics"></textarea></div>
        <div class="fg iv-759e41d8"><label>T2/FLAIR Findings</label><textarea id="img-t2" rows="2" placeholder="FLAIR signal, oedema"></textarea></div>
      </div>
      <div class="g3">
        <div class="fg iv-759e41d8"><label>DWI/ADC</label><input id="img-dwi"></div>
        <div class="fg iv-759e41d8"><label>Mass Effect</label><input id="img-mass" placeholder="e.g. 5mm shift"></div>
        <div class="fg iv-759e41d8"><label>Compared to Previous</label><select id="img-compare">${['First study','Stable','Decreased enhancement','Increased enhancement','New lesion','Post-op change','Pseudo-progression likely','Radiation necrosis likely'].map(o=>`<option>${o}</option>`).join('')}</select></div>
      </div>
      <div class="fg iv-761d3add"><label>Radiological Impression</label><textarea id="img-impression" rows="2" placeholder="Overall impression"></textarea></div>
      <div class="iv-a76d597a"><button class="btn btn-ghost btn-sm" data-action="hide:r-imaging-form">Cancel</button><button class="btn btn-primary" data-action="saveImagingReport">Save Report</button></div>
    </div>
    <div id="r-imaging-list"></div>
  </div>

  <!-- ══ TAB 10b: TRENDS (v2.1) ══ -->
  <div id="rt-trends" class="rtab">
    <div class="rt-title">Vitals &amp; Lab Trends</div>
    <div id="r-trends-body" class="iv-aad8e636">Loading trends…</div>
  </div>

  <!-- ══ TAB 11: HEALTH LOGS ══ -->
  <div id="rt-logs" class="rtab">
    <div id="r-timeline" class="iv-905d8b3d"></div>
    <div class="rt-title">Patient Health Logs</div>
    <div id="r-logs-trends" class="iv-2f35db36">
      <div class="iv-7f5b67ce">
        <div class="iv-9320baeb">Symptom Trends</div>
        <div class="iv-74cac98b">${[7,14,30,90].map(d=>`<button data-action="renderLogsTrend:${p.mrn},${d}" class="${d===7?'iv-8c6b687e':'iv-b2a644d2'}">${d}d</button>`).join('')}</div>
      </div>
      <div class="iv-9290126b">
        <span class="iv-5872de20">Avg mood: <strong id="r-avg-mood" class="iv-f045bbed">—</strong></span>
        <span class="iv-5872de20">Avg cognition: <strong id="r-avg-cog" class="iv-f045bbed">—</strong></span>
        <span class="iv-5872de20">Logs: <strong id="r-log-count" class="iv-f045bbed">—</strong></span>
      </div>
    </div>
    <div id="r-logs-list"></div>
  </div>

  <!-- ══ CLINICAL NOTES ══ -->
  <div id="rt-notes" class="rtab">
    <div class="iv-73f30006">
      <div class="rt-title iv-6153157a">📝 Clinical Notes</div>
      <div class="iv-49cd0921">
        <select id="r-note-type" class="iv-bd63c55c"><option value="progress">Progress Note</option><option value="soap">SOAP Note</option><option value="procedure">Procedure Note</option><option value="discharge">Discharge Summary</option><option value="consult">Consultation</option></select>
        <button class="btn btn-primary btn-sm" data-action="rNotesCreate">+ New Note</button>
      </div>
    </div>
    <div id="r-notes-editor" class="iv-92fbbbcd">
      <div class="g2 iv-761d3add"><div class="fg iv-11696618"><label>Subjective (S)</label><textarea id="r-note-s" rows="3" placeholder="Patient complaints, history..."></textarea></div><div class="fg iv-11696618"><label>Objective (O)</label><textarea id="r-note-o" rows="3" placeholder="Vitals, examination findings..."></textarea></div></div>
      <div class="g2 iv-761d3add"><div class="fg iv-11696618"><label>Assessment (A)</label><textarea id="r-note-a" rows="3" placeholder="Diagnosis, impression..."></textarea></div><div class="fg iv-11696618"><label>Plan (P)</label><textarea id="r-note-p" rows="3" placeholder="Treatment plan, follow-up..."></textarea></div></div>
      <div id="r-note-free-wrap" class="iv-ea6f9370"><div class="fg"><label>Notes</label><textarea id="r-note-free" rows="4" placeholder="Free text notes..."></textarea></div></div>
      <div class="iv-49cd0921"><button class="btn btn-ghost btn-sm" data-action="hide:r-notes-editor">Cancel</button><button class="btn btn-primary btn-sm" data-action="rNotesSave">💾 Save Note</button><button class="btn btn-ghost btn-sm" data-action="rNotesSign">✍️ Sign</button></div>
    </div>
    <div id="r-notes-list"></div>
  </div>

  <!-- ══ CHEMOTHERAPY CYCLES ══ -->
  <div id="rt-chemo" class="rtab">
    <div class="iv-73f30006">
      <div class="rt-title iv-6153157a">🧪 Chemotherapy Cycles</div>
      <button class="btn btn-primary btn-sm" data-action="rChemoShowForm">+ New Protocol</button>
    </div>
    <div id="r-chemo-form" class="iv-92fbbbcd">
      <div class="iv-33e132f2"><span class="iv-4ff818ff">💊</span><span class="iv-88697aec">Start New Protocol</span></div>
      <div class="g2"><div class="fg iv-759e41d8"><label>Protocol *</label><select id="r-chemo-protocol" data-action-change="rChemoLoadProtocol"><option value="">Select protocol...</option></select></div><div class="fg iv-759e41d8"><label>Start Date *</label><input type="date" id="r-chemo-start"></div></div>
      <div class="g2"><div class="fg iv-759e41d8"><label>Total Cycles</label><input type="number" id="r-chemo-total" value="6" min="1"></div><div class="fg iv-759e41d8"><label>Cycle Length (days)</label><input type="number" id="r-chemo-length" value="28" min="1"></div></div>
      <div class="fg iv-759e41d8"><label>Regimen Details</label><textarea id="r-chemo-regimen" rows="3" placeholder="Detailed regimen..."></textarea></div>
      <div class="fg iv-759e41d8"><label>Notes</label><textarea id="r-chemo-notes" rows="2" placeholder="Additional notes..."></textarea></div>
      <div class="iv-49cd0921"><button class="btn btn-ghost btn-sm" data-action="hide:r-chemo-form">Cancel</button><button class="btn btn-primary btn-sm" data-action="rChemoSave">🚀 Start Protocol</button></div>
    </div>
    <div id="r-cosign-pending"></div>
    <div id="r-chemo-list"></div>
  </div>

  <!-- ══ REFERRALS ══ -->
  <div id="rt-referrals" class="rtab">
    <div class="iv-73f30006">
      <div class="rt-title iv-6153157a">🔀 Referrals</div>
      <button class="btn btn-primary btn-sm" data-action="rRefShowForm">+ New Referral</button>
    </div>
    <div id="r-ref-form" class="iv-92fbbbcd">
      <div class="g2"><div class="fg iv-759e41d8"><label>To Specialty *</label><select id="r-ref-specialty"><option>Neurosurgery</option><option>Radiation Oncology</option><option>Medical Oncology</option><option>Neurology</option><option>Palliative Care</option><option>Pathology</option><option>Rehabilitation</option><option>Psychology</option><option>Nutrition</option><option>Other</option></select></div><div class="fg iv-759e41d8"><label>Provider</label><input id="r-ref-provider" placeholder="Specific doctor name"></div></div>
      <div class="fg iv-759e41d8"><label>Reason *</label><textarea id="r-ref-reason" rows="2" placeholder="Reason for referral..."></textarea></div>
      <div class="fg iv-759e41d8"><label>Clinical Summary</label><textarea id="r-ref-summary" rows="3" placeholder="Relevant clinical history..."></textarea></div>
      <div class="iv-25b52886"><div class="fg iv-11696618"><label>Urgency</label><select id="r-ref-urgency"><option value="routine">Routine</option><option value="expedited">Expedited</option><option value="urgent">Urgent</option></select></div><div class="iv-97445a8d"></div><button class="btn btn-ghost btn-sm" data-action="hide:r-ref-form">Cancel</button><button class="btn btn-primary btn-sm" data-action="rRefSave">📤 Send Referral</button></div>
    </div>
    <div id="r-ref-list"></div>
  </div>

  <!-- ══ DOCUMENTS ══ -->
  <div id="rt-docs" class="rtab">
    <div class="iv-73f30006">
      <div class="rt-title iv-6153157a">📎 Documents</div>
      <div class="iv-49cd0921">
        <select id="r-doc-type" class="iv-bd63c55c"><option value="consent">Consent Form</option><option value="pathology">Pathology Report</option><option value="imaging_report">Imaging Report</option><option value="referral_letter">Referral Letter</option><option value="other">Other</option></select>
        <label class="btn btn-primary btn-sm iv-3b6a3a65">📎 Upload <input type="file" id="r-doc-file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" data-action-change="rDocsUpload" class="iv-6b99de8b"></label>
      </div>
    </div>
    <div id="r-docs-list"></div>

    <div class="rt-title iv-86de7ac6">🖼 Attachments (X-rays, lab PDFs, photos)</div>
    <div class="iv-612952c6">
      <label class="btn btn-primary btn-sm iv-3b6a3a65">📤 Upload Attachment <input type="file" id="r-att-file" accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.txt,.csv" data-action-change="rAttUpload" class="iv-6b99de8b"></label>
    </div>
    <div id="r-att-list" class="iv-6002dd78"></div>
  </div>

  <!-- ══ PATIENT OUTCOMES ══ -->
  <div id="rt-outcomes" class="rtab">
    <div class="iv-73f30006">
      <div class="rt-title iv-6153157a">📈 Patient Outcomes</div>
      <button class="btn btn-primary btn-sm" data-action="rOutShowForm">+ Record Outcome</button>
    </div>
    <div id="r-out-form" class="iv-92fbbbcd">
      <div class="g2"><div class="fg iv-759e41d8"><label>Outcome Type *</label><select id="r-out-type"><option value="response">Treatment Response</option><option value="survival">Survival Status</option><option value="qol">Quality of Life</option><option value="toxicity">Toxicity Assessment</option><option value="milestone">Clinical Milestone</option></select></div><div class="fg iv-759e41d8"><label>Date *</label><input type="date" id="r-out-date"></div></div>
      <div class="fg iv-759e41d8"><label>Value *</label><textarea id="r-out-value" rows="3" placeholder="e.g. CR, PR, SD, PD / ECOG 1 / Grade 2 neuropathy..."></textarea></div>
      <div class="fg iv-759e41d8"><label>Notes</label><textarea id="r-out-notes" rows="2" placeholder="Additional context..."></textarea></div>
      <div class="iv-49cd0921"><button class="btn btn-ghost btn-sm" data-action="hide:r-out-form">Cancel</button><button class="btn btn-primary btn-sm" data-action="rOutSave">💾 Record</button></div>
    </div>
    <div id="r-out-list"></div>
  </div>

  <!-- ══ NCCN GUIDELINES & BIOMARKERS ══ -->
  <div id="rt-nccn" class="rtab">
    <div class="iv-73f30006">
      <div class="rt-title iv-6153157a">📋 NCCN Guidelines & 🧬 Biomarkers</div>
    </div>
    <div class="g2 iv-87c136df">
      <div class="card">
        <div class="card-title iv-da12f285">🧬 Patient Biomarkers</div>
        <div id="nccn-bio-list"><div class="empty-card">No biomarker results yet.</div></div>
        <div class="iv-7570e60d">
          <div class="card-title iv-8d2c7096">Add Biomarker</div>
          <div class="g2"><div class="fg iv-11696618"><label>Biomarker</label><select id="nccn-bio-name"><option>MGMT</option><option>EGFR</option><option>BRAF</option><option>IDH1</option><option>IDH2</option><option>1p19q</option><option>TERT</option><option>ATRX</option><option>PTEN</option><option>Ki-67</option><option>H3K27M</option></select></div><div class="fg iv-11696618"><label>Result</label><select id="nccn-bio-result"><option>Methylated</option><option>Unmethylated</option><option>Mutant</option><option>Wild Type</option><option>Amplified</option><option>Deleted</option><option>Loss</option><option>High</option><option>Normal</option><option>Positive</option><option>Negative</option></select></div></div>
          <div class="g2"><div class="fg iv-11696618"><label>Method</label><select id="nccn-bio-method"><option>IHC</option><option>FISH</option><option>NGS</option><option>PCR</option><option>Methylation Array</option><option>WGS</option></select></div><div class="fg iv-11696618"><label>Report Date</label><input type="date" id="nccn-bio-date"></div></div>
          <button class="btn btn-primary btn-sm iv-8a77e5a3" data-action="addBiomarker">+ Add Biomarker</button>
        </div>
      </div>
      <div class="card">
        <div class="card-title iv-da12f285">📋 Recommended Protocols</div>
        <div id="nccn-recommendations"><div class="empty-card">Add biomarkers to get NCCN-based recommendations.</div></div>
      </div>
    </div>
    <div class="card iv-87c136df">
      <div class="card-title iv-da12f285">💊 Cumulative Dose Tracker</div>
      <div id="cum-dose-list"><div class="empty-card">No cumulative doses tracked yet.</div></div>
    </div>
    <div class="card">
      <div class="card-title iv-da12f285">📖 NCCN Protocol Library</div>
      <div class="fg"><label>Filter by cancer type</label><input id="nccn-filter" placeholder="e.g. glioblastoma, meningioma" data-action-input="filterNCCN"></div>
      <div id="nccn-protocol-list"></div>
    </div>
  </div>

  <!-- ══ BILLING (per-patient) ══ -->
  <div id="rt-billing" class="rtab">
    <div id="r-billing-ops" class="iv-2b583d73"></div>
    <div class="iv-73f30006">
      <div class="rt-title iv-6153157a">💰 Billing &amp; Insurance</div>
      <div class="iv-49cd0921"><button class="btn btn-ghost btn-sm" data-action="printLatestInvoice:@v:selectedMRN">🖨 Print latest</button><button class="btn btn-primary btn-sm" data-action="createPatientInvoice">+ New Invoice</button></div>
    </div>
    <div class="iv-386a68b4">
      <button class="btn btn-ghost btn-sm active" data-action="switchPatientBillingTab:invoices,@this">📄 Invoices</button>
      <button class="btn btn-ghost btn-sm" data-action="switchPatientBillingTab:claims,@this">📤 Claims</button>
      <button class="btn btn-ghost btn-sm" data-action="switchPatientBillingTab:payments,@this">💳 Payments</button>
      <button class="btn btn-ghost btn-sm" data-action="switchPatientBillingTab:insurance,@this">🏥 Insurance</button>
    </div>
    <div id="pbv-invoices" class="pt-billing-tab"><div id="pt-billing-invoices"><div class="empty-card">No invoices for this patient.</div></div></div>
    <div id="pbv-claims" class="pt-billing-tab iv-6b99de8b"><div id="pt-billing-claims"><div class="empty-card">No claims for this patient.</div></div></div>
    <div id="pbv-payments" class="pt-billing-tab iv-6b99de8b"><div id="pt-billing-payments"><div class="empty-card">No payments recorded.</div></div></div>
    <div id="pbv-insurance" class="pt-billing-tab iv-6b99de8b">
      <div id="pt-billing-insurance"><div class="empty-card">No insurance on file.</div></div>
      <div class="iv-9e4d959c">
        <div class="card-title iv-8d2c7096">Add Insurance</div>
        <div class="g2"><div class="fg iv-11696618"><label>Payer Name</label><input id="ins-payer" placeholder="e.g. Blue Cross"></div><div class="fg iv-11696618"><label>Plan Type</label><select id="ins-plan"><option>HMO</option><option>PPO</option><option>EPO</option><option>Medicare</option><option>Medicaid</option><option>Tricare</option><option>Other</option></select></div></div>
        <div class="g2"><div class="fg iv-11696618"><label>Member ID</label><input id="ins-member" placeholder="Member ID"></div><div class="fg iv-11696618"><label>Group Number</label><input id="ins-group" placeholder="Group #"></div></div>
        <div class="g2"><div class="fg iv-11696618"><label>Copay ($)</label><input type="number" id="ins-copay" placeholder="0"></div><div class="fg iv-11696618"><label>Deductible ($)</label><input type="number" id="ins-deductible" placeholder="0"></div></div>
        <label class="iv-5a4da34e"><input type="checkbox" id="ins-primary" checked> Primary insurance</label>
        <button class="btn btn-primary btn-sm iv-56f43562" data-action="addPatientInsurance">+ Add Insurance</button>
      </div>
    </div>
  </div>

  <!-- ══ TAB 12: EXPORT ══ -->
  <div id="rt-export" class="rtab">
    <div class="iv-765d57b5">
      <div class="rt-title iv-cf8466da">Generate Clinical Report</div>
      <div class="iv-badffefe">
        <div class="iv-d6031a77">Sections</div>
        <div class="g2">
          <label class="export-option"><input type="checkbox" id="exp-demo" checked> 🪪 Identity</label>
          <label class="export-option"><input type="checkbox" id="exp-metrics" checked> 📊 Metrics</label>
          <label class="export-option"><input type="checkbox" id="exp-diag" checked> 🔬 Diagnosis</label>
          <label class="export-option"><input type="checkbox" id="exp-mol" checked> 🧬 Molecular</label>
          <label class="export-option"><input type="checkbox" id="exp-labs" checked> 🧪 Labs</label>
          <label class="export-option"><input type="checkbox" id="exp-meds" checked> 💊 Prescriptions</label>
          <label class="export-option"><input type="checkbox" id="exp-tx" checked> ⚡ Treatment</label>
          <label class="export-option"><input type="checkbox" id="exp-appts" checked> 🗓 Appointments</label>
          <label class="export-option"><input type="checkbox" id="exp-mdt" checked> 📋 MDT Notes</label>
          <label class="export-option"><input type="checkbox" id="exp-img" checked> 🖼 Imaging</label>
          <label class="export-option"><input type="checkbox" id="exp-logs" checked> 📋 Health Logs</label>
          <label class="export-option"><input type="checkbox" id="exp-clinnotes" checked> 📝 Clinical Notes</label>
        </div>
      </div>
      <div class="iv-badffefe">
        <div class="iv-d6031a77">Date Range</div>
        <div class="g2">
          <div class="fg iv-11696618"><label>From</label><input type="date" id="exp-date-from"></div>
          <div class="fg iv-11696618"><label>To</label><input type="date" id="exp-date-to" value="${new Date().toISOString().slice(0,10)}"></div>
        </div>
      </div>
      <div class="iv-a76d597a">
        <button class="btn btn-ghost iv-97445a8d" data-action="generatePDFDownload">🖨 Print / Preview</button>
        <button class="btn btn-primary iv-4b3de78f" data-action="generatePDFDownload">⬇ Download as PDF</button>
      </div>
      <div class="iv-0bdeb087">
        <div class="iv-5b9b3a9c">💡 How to Save as PDF</div>
        <div class="iv-c8759e64">
          Click "Download as PDF" above → In the print dialog, select <b>"Save as PDF"</b> as the destination.<br>
          • <b>Chrome:</b> Destination → Save as PDF → Save<br>
          • <b>Firefox:</b> Print → PDF → Save<br>
          • <b>Safari:</b> PDF → Save as PDF<br>
          • <b>Edge:</b> Microsoft Print to PDF → Save
        </div>
      </div>
    </div>
  </div>

  <!-- ══ TAB 13: CREDENTIALS ══ -->
  <div id="rt-creds" class="rtab">
    <div class="g2 iv-bcaa1805">
      <div>
        <div class="cred-box iv-87c136df">
          <div class="cred-label">🔑 Patient Login Credentials</div>
          <div class="cred-row"><span class="cred-key">MRN</span><span class="cred-val">${p.mrn}</span></div>
          <div class="cred-row"><span class="cred-key">Password</span><span class="cred-val">${String(p.pass||'').startsWith('pbkdf2')?'•••••••• (encrypted)':esc(p.pass||'—')}</span></div>
          <div class="iv-9b6267e0">Share with patient for VELTRUVIA Patient App.</div>
        </div>
        <div class="info-card">
          <div class="info-card-title">Reset Password</div>
          <div class="iv-3de8f987"><button class="btn btn-primary btn-sm" data-action="generateNewPassword:${p.mrn}">Auto-Generate &amp; Reset</button><button class="btn btn-ghost btn-sm" data-action="requestPasswordChange:${p.mrn}">🔑 Request OTP Change</button></div>
          <div id="cred-reset-msg" class="iv-274b3c36"></div>
          <div id="cred-otp-msg" class="iv-274b3c36"></div>
          <div id="cred-pending-reqs" class="iv-9d656d90"></div>
        </div>
      </div>
      <div>
        <div class="iv-02b7a2e5">
          <div class="iv-66bdbd2c">⚠ Danger Zone</div>
          <div class="iv-e28532ff">Permanently delete this patient record.</div>
          <button class="btn btn-danger btn-full" data-action="deletePatient">🗑 Remove Patient</button>
        </div>
      </div>
    </div>
  </div>
  `;
  document.querySelectorAll('#record-content .iv-txcycle-fill').forEach(el=>{el.style.width=(el.dataset.w||0)+'%';el.style.height='100%';el.style.background='linear-gradient(90deg,var(--blue),var(--green))';el.style.borderRadius='4px';});
}

// ── Calculations ──
function rCalcAge(){const dob=document.getElementById('r-dob')?.value;if(!dob)return;const age=Math.floor((Date.now()-new Date(dob))/(365.25*24*3600*1e3));document.getElementById('r-age').value=age;}
function rCalcBMI(){const h=parseFloat(document.getElementById('r-h')?.value),w=parseFloat(document.getElementById('r-w')?.value);if(h>0&&w>0){const bmi=(w/((h/100)**2)).toFixed(1);document.getElementById('r-bmi').value=bmi;const cat=document.getElementById('r-bmi-cat');if(cat){let lbl='',col='';const b=parseFloat(bmi);if(b<18.5){lbl='Underweight';col='var(--cyan)';}else if(b<25){lbl='Normal';col='var(--green)';}else if(b<30){lbl='Overweight';col='var(--orange)';}else{lbl='Obese';col='var(--red)';}cat.textContent='WHO: '+lbl;cat.style.cssText=`background:${col}22;color:${col};border:1px solid ${col}40;display:block;padding:5px 10px;border-radius:5px;font-size:11px;`;}}}
function rCalcBP(){const s=parseFloat(document.getElementById('r-sys')?.value),d=parseFloat(document.getElementById('r-dia')?.value);if(s>0&&d>0){const badge=document.getElementById('r-bp-badge');if(badge){let lbl='',col='';if(s>=180||d>=110){lbl='Grade 3 HTN';col='var(--red)';}else if(s>=160||d>=100){lbl='Grade 2 HTN';col='var(--red)';}else if(s>=140||d>=90){lbl='Grade 1 HTN';col='var(--orange)';}else if(s>=130||d>=85){lbl='High Normal';col='var(--orange)';}else if(s>=120||d>=80){lbl='Normal';col='var(--green)';}else{lbl='Optimal';col='var(--green)';}if(s>=140&&d<90)lbl='Isolated Systolic';badge.textContent=lbl;badge.style.cssText=`background:${col}22;color:${col};`;}}}
function rCalcSpO2(){const val=parseFloat(document.getElementById('r-spo2')?.value);const el=document.getElementById('r-spo2-alert');if(!el)return;if(isNaN(val)){el.style.display='none';return;}if(val<95){el.textContent='⚠ Hypoxaemia (SpO₂ < 95%)';el.style.cssText='display:block;background:rgba(220,38,38,.1);color:var(--red);padding:4px 10px;border-radius:4px;font-size:11px;';}else{el.style.display='none';}}
function rCalcTemp(){const val=parseFloat(document.getElementById('r-temp')?.value);const el=document.getElementById('r-temp-alert');if(!el)return;if(isNaN(val)){el.style.display='none';return;}if(val>=38.5){el.textContent='⚠ Fever (≥ 38.5°C)';el.style.cssText='display:block;background:rgba(220,38,38,.1);color:var(--red);padding:4px 10px;border-radius:4px;font-size:11px;';}else{el.style.display='none';}}
function rCalcGCS(){const e=parseInt(document.getElementById('r-gcs-e')?.value||0),v2=parseInt(document.getElementById('r-gcs-v')?.value||0),m=parseInt(document.getElementById('r-gcs-m')?.value||0);const tot=e+v2+m;if(e&&v2&&m)document.getElementById('r-gcs').value=tot;const lbl=document.getElementById('r-gcs-label');if(lbl&&tot>=3)lbl.textContent=tot>=13?'Mild (13-15)':tot>=9?'Moderate (9-12)':'Severe (3-8)';}
function rCalcEGFR(){const cr=parseFloat(document.getElementById('r-creat')?.value),age=parseInt(document.getElementById('r-age')?.value)||30,el=document.getElementById('r-egfr');if(!el||!cr||cr<=0){if(el)el.value='';return;}const k=0.9;let egfr=142*Math.pow(cr/k,-0.302)*Math.pow(0.9938,age);if(cr>k)egfr=142*Math.pow(cr/k,-1.200)*Math.pow(0.9938,age);egfr=Math.max(egfr,1).toFixed(0);el.value=egfr;const stage=document.getElementById('r-egfr-stage');if(stage){let st='',col='';if(egfr>=90){st='G1 – Normal';col='var(--green)';}else if(egfr>=60){st='G2 – Mildly decreased';col='var(--green)';}else if(egfr>=45){st='G3a – Mild-moderate';col='var(--orange)';}else if(egfr>=30){st='G3b – Moderate-severe';col='var(--orange)';}else if(egfr>=15){st='G4 – Severe';col='var(--red)';}else{st='G5 – Kidney failure';col='var(--red)';}stage.textContent=st;stage.style.color=col;}document.getElementById('r-bsa').value=calcBSA();}
function calcBSA(){const h=parseFloat(document.getElementById('r-h')?.value),w=parseFloat(document.getElementById('r-w')?.value);if(h>0&&w>0)return Math.sqrt((h*w)/3600).toFixed(2);return '';}
function calcEQD2(){const dose=parseFloat(document.getElementById('r-tx-dose')?.value),fx=parseFloat(document.getElementById('r-tx-frac')?.value),ab=parseFloat(document.getElementById('r-eqd2-ab')?.value)||2;if(dose>0&&fx>0){const dpf=dose/fx;const bed=dose*(1+dpf/ab);const eqd2=dose*(dpf+ab)/(2+ab);document.getElementById('r-bed-val').textContent=bed.toFixed(1);document.getElementById('r-eqd2-val').textContent=eqd2.toFixed(1);document.getElementById('r-dpf-display').textContent=dpf.toFixed(2);}else{document.getElementById('r-bed-val').textContent='—';document.getElementById('r-eqd2-val').textContent='—';document.getElementById('r-dpf-display').textContent='—';}}
function rCalcHR(){const hr=parseFloat(document.getElementById('r-hr')?.value);const alert=document.getElementById('r-hr-alert');if(!alert)return;if(hr<60){alert.textContent='⚠ Bradycardia';alert.style.cssText='display:block;background:rgba(26,86,219,.1);color:var(--blue);padding:3px 8px;border-radius:4px;font-size:11px;';}else if(hr>100){alert.textContent='⚠ Tachycardia';alert.style.cssText='display:block;background:rgba(220,38,38,.1);color:var(--red);padding:3px 8px;border-radius:4px;font-size:11px;';}else{alert.style.display='none';}}

// ── Allergies ──
function rAddAllergy(){const name=v('r-allergy-inp'),sev=v('r-allergy-sev');if(!name)return;rAllergies.push({name,severity:sev});document.getElementById('r-allergy-inp').value='';renderAllergyTags();}
async function rImportFhirAllergies(){
  const fi=document.getElementById('r-fhir-allergy-file');if(!fi||!fi.files||!fi.files[0]){alert('Choose a FHIR JSON file first.');return;}
  try{
    const text=await fi.files[0].text();
    const bundle=JSON.parse(text);
    const r=await api('/fhir/AllergyIntolerance',{method:'POST',body:bundle});
    if(r.imported&&r.imported.length){alert('Imported '+r.imported.length+' allerg'+(r.imported.length===1?'y':'ies')+'. '+(r.rejected&&r.rejected.length?r.rejected.length+' rejected.':''));}
    else if(r.rejected&&r.rejected.length){alert('No allergies imported. '+r.rejected.length+' rejected: '+(r.rejected[0].reason||''));
    } else {alert('Import finished.');}
    if(fi)fi.value='';
  }catch(e){alert('Import failed: '+e.message);}
}
function rRemoveAllergy(idx){rAllergies.splice(idx,1);renderAllergyTags();}
function renderAllergyTags(){const el=document.getElementById('r-allergy-tags');const badge=document.getElementById('r-allergy-count-badge');if(!el)return;el.innerHTML=rAllergies.map((a,i)=>{const col={Mild:'var(--green)',Moderate:'var(--orange)',Severe:'var(--red)','Life-threatening':'var(--red)'}[a.severity]||'var(--red)';return `<span class="atag ${a.severity==='Mild'?'iv-6ffcf77c':a.severity==='Moderate'?'iv-585bc537':'iv-c0e90953'}">${esc(a.name)} <span class="atag-x" data-action="rRemoveAllergy:${i}">✕</span></span>`;}).join('');if(badge){badge.textContent=rAllergies.length;badge.style.display=rAllergies.length?'inline':'none';}}
function checkDrugAllergyWarning(){const el=document.getElementById('r-allergy-drug-warn');if(!el)return;const allergyNames=rAllergies.map(a=>a.name.toLowerCase());const activeMeds=rMeds.filter(m=>m.status==='Active').map(m=>m.name.toLowerCase());const hits=allergyNames.filter(an=>activeMeds.some(m=>m.includes(an)));if(hits.length){el.style.display='block';el.innerHTML='⚠️ <strong>Drug-Allergy Alert:</strong> Active medications may match allergies: '+hits.map(h=>'<strong>'+esc(h)+'</strong>').join(', ');}else{el.style.display='none';}}

// ── Comorbidities ──
function updateComorBadge(){const cbs=document.querySelectorAll('.comor-cb:checked');const badge=document.getElementById('r-comor-badge');if(badge){badge.textContent=cbs.length;badge.style.display=cbs.length?'inline':'none';}}
document.addEventListener('change',e=>{if(e.target.classList.contains('comor-cb'))updateComorBadge();});

// ── Disease Status ──
function setDS(btn,status){document.getElementById('r-ds').value=status;document.querySelectorAll('.ds-btn').forEach(b=>{b.classList.remove('active');b.style.cssText='';});btn.classList.add('active');const cols={Active:'#1a56db',Stable:'#0891b2',Remission:'#059669',Progression:'#dc2626',Relapse:'#d97706',Deceased:'#6e7681'};const c=cols[status]||'#888';btn.style.cssText='background:'+c+';border-color:'+c+';color:#fff;';}

// ── Labs ──
function showLabForm(){document.getElementById('r-lab-form').style.display='block';}
function hideLabForm(){document.getElementById('r-lab-form').style.display='none';}
function saveLabResult(){const entry={date:v('r-lab-date'),name:v('r-lab-test'),value:v('r-lab-val'),ref:v('r-lab-ref'),status:v('r-lab-status'),notes:''};if(!entry.name){AppDialog.alert('Enter a test name.');return;}rLabs.push(entry);hideLabForm();renderLabsTable();}
function renderLabsTable(){const body=document.getElementById('r-labs-body');const empty=document.getElementById('r-labs-empty');if(!rLabs.length){body.innerHTML='';empty.style.display='block';return;}empty.style.display='none';body.innerHTML=rLabs.map((l,i)=>{const sc={Normal:'var(--green)',High:'var(--orange)',Low:'var(--blue)',Critical:'var(--red)',Pending:'var(--text-dim)'}[l.status]||'var(--text-muted)';return `<tr><td class="iv-bb20f098">${l.date||'—'}</td><td>${esc(l.name)}</td><td class="${l.status==='Normal'?'iv-2aa48ae5':l.status==='High'?'iv-5cfeb328':l.status==='Low'?'iv-ac92c729':l.status==='Critical'?'iv-2cf51c55':l.status==='Pending'?'iv-e6ba50cb':'iv-df0b7ed9'}">${esc(l.value)}</td><td class="iv-aad60bd8">${esc(l.ref)}</td><td><span class="badge ${l.status==='Normal'?'iv-334d79a8':l.status==='High'?'iv-0506a774':l.status==='Low'?'iv-3812f375':l.status==='Critical'?'iv-547f66e5':l.status==='Pending'?'iv-020330ce':'iv-1e134ec6'}">${l.status}</span></td><td><button data-action="rLabs.splice:@t:${i},1" class="iv-0cf8c645">✕</button></td></tr>`;}).join('');}
// Pull lab-portal submissions for this patient off the server and surface them
// in the Labs table. Status stays neutral ('Result') — the lab reports values,
// the doctor decides the clinical interpretation. De-duped by submittedAt.
async function importLabSubs(mrn){
  try{
    const r=await api('/sync');
    const subs=(r.keys && r.keys['lab_subs_'+(currentDoc?.docId||'')] && r.keys['lab_subs_'+(currentDoc?.docId||'')].v)||[];
    const mine=subs.filter(s=>s&&s.mrn===mrn);
    const seen=new Set(rLabs.filter(l=>l.submittedAt).map(l=>l.submittedAt));
    let added=0;
    for(const s of mine){
      if(s.submittedAt==null||seen.has(s.submittedAt))continue;
      rLabs.push({date:s.date||'',name:s.test||'Lab result',value:s.results||'',ref:s.labName||'',status:'Result',submittedAt:s.submittedAt});
      seen.add(s.submittedAt);added++;
    }
    if(added)renderLabsTable();
  }catch(e){/* offline or no subs — table stays as-is */}
}
async function filterLabTests(q){const dd=document.getElementById('lab-test-dropdown');if(!dd)return;const matches=q?LAB_TESTS.filter(t=>t.name.toLowerCase().includes(q.toLowerCase())||t.group.toLowerCase().includes(q.toLowerCase())):LAB_TESTS.slice(0,20);const grouped={};matches.forEach(t=>{if(!grouped[t.group])grouped[t.group]=[];grouped[t.group].push(t.name);});dd.innerHTML=Object.entries(grouped).map(([g,tests])=>{let h='<div class="iv-2aa1c0b4">'+g+'</div>';tests.forEach(t=>{h+='<div data-action-mousedown="selectval:r-lab-test" class="iv-674f0489">'+t+'</div>';});return h;}).join('');dd.style.display=matches.length?'block':'none';}
function showLabTestDropdown(){filterLabTests(document.getElementById('r-lab-test')?.value||'');}
function hideLabTestDropdown(){const dd=document.getElementById('lab-test-dropdown');if(dd)dd.style.display='none';}

// ── Lab Requests (per-patient): ask a lab for a report by a date ──
// Stores requests in pat_tokens_<docId> (same channel the Labs panel uses)
// tagged with mrn so the Lab portal sees them as tasks and the patient
// profile can show status. Delivered reports appear in the labs table via
// importLabSubs.
function showLabReqForm(){const f=document.getElementById('r-lab-req-form');if(!f)return;f.style.display='block';populateLabReqDropdowns();}
function hideLabReqForm(){const f=document.getElementById('r-lab-req-form');if(f)f.style.display='none';}
function populateLabReqDropdowns(){
  const sel=document.getElementById('r-lreq-lab');if(!sel)return;
  const labs=LS.keys('lab_'+(currentDoc?.docId||'')+'_').map(k=>LS.get(k)).filter(Boolean);
  sel.innerHTML='<option value="">— Select —</option>'+labs.map(l=>`<option value="${escAttr(l.labId)}">${esc(l.name)}</option>`).join('');
  const due=document.getElementById('r-lreq-due');
  if(due&&!due.value){const d=new Date(Date.now()+7*864e5);due.value=d.toISOString().slice(0,10);}
}
async function sendLabReqFromRecord(){
  const test=v('r-lreq-test'),labId=v('r-lreq-lab'),due=v('r-lreq-due');
  if(!test||!labId||!due){AppDialog.alert('Fill test, lab and needed-by date.');return;}
  if(!selectedMRN){AppDialog.alert('No patient selected.');return;}
  const p=LS.get('pat_'+selectedMRN);
  const labs=LS.keys('lab_'+(currentDoc?.docId||'')+'_').map(k=>LS.get(k)).filter(Boolean);
  const lab=labs.find(l=>l.labId===labId);
  const tokens=LS.get('pat_tokens_'+(currentDoc?.docId||''))||[];
  tokens.push({taskId:'TK-'+Date.now().toString(36),mrn:selectedMRN,patName:p?.name||'',labId,labName:lab?.name||'',desc:test,priority:'Routine',dueDate:due,docId:currentDoc?.docId||'',docName:currentDoc?.name||'',createdAt:Date.now(),status:'Pending Upload',used:false,origin:'patient-profile'});
  LS.set('pat_tokens_'+(currentDoc?.docId||''),tokens);
  const ok=await pushToServer({['pat_tokens_'+(currentDoc?.docId||'')]:tokens});
  flash(ok?'Report request sent to '+ (lab?.name||'lab') +' ✓':'⚠️ Request saved locally — the lab will receive it when the server connection returns');
  hideLabReqForm();
  renderLabReqs(selectedMRN);
}
function renderLabReqs(mrn){
  const el=document.getElementById('r-lab-reqs');if(!el)return;
  const tokens=(LS.get('pat_tokens_'+(currentDoc?.docId||''))||[]).filter(t=>t.mrn===mrn&&t.status!=='Cancelled').sort((a,b)=>new Date(b.dueDate)-new Date(a.dueDate));
  const subs=((LS.get('lab_subs_'+(currentDoc?.docId||'')))||[]).filter(s=>s&&s.mrn===mrn);
  const answered=new Set(subs.map(s=>s.taskId).filter(Boolean));
  if(!tokens.length&&!subs.length){el.innerHTML='<div class="empty-card iv-11696618">No lab requests for this patient yet. Click "+ Request Report" to ask a lab.</div>';return;}
  el.innerHTML=tokens.map(t=>{
    const done=answered.has(t.taskId)||t.used;
    const diff=Math.ceil((new Date(t.dueDate)-new Date())/(1000*60*60*24));
    let dueTxt='',col='var(--text-dim)';
    if(done){dueTxt='✓ Report received';col='var(--ok-text)';}
    else if(diff<0){dueTxt='🔴 Overdue by '+Math.abs(diff)+' day(s)';col='var(--red)';}
    else if(diff===0){dueTxt='🔴 Needed today';col='var(--red)';}
    else{dueTxt='📅 Needed by '+t.dueDate+' ('+diff+'d)';}
    const prioCol={STAT:'var(--red)',Urgent:'var(--orange)',Routine:'var(--green)'}[t.priority]||'var(--text-dim)';
    return `<div class="${done?'iv-7ae2313f':diff<=0?'iv-3c5c7da8':'iv-5c5512ce'}">
      <div class="iv-3922d326">
        <div class="iv-c4274263">${esc(t.desc)}</div>
        <div class="iv-cdf4b444">🔬 ${esc(t.labName||'—')} · ${dueTxt}</div>
      </div>
      <span class="badge ${t.priority==='STAT'?'iv-de25a83d':t.priority==='Urgent'?'iv-ada688b5':t.priority==='Routine'?'iv-dd77e858':'iv-728b8b1b'}">${done?'Received':t.priority}</span>
    </div>`;
  }).join('')+
  subs.filter(s=>!s.taskId).slice(-8).reverse().map(s=>`<div class="iv-7ae2313f">
    <div class="iv-3922d326">
      <div class="iv-c4274263">${esc(s.test||'Lab result')}</div>
      <div class="iv-cdf4b444">🔬 ${esc(s.labName||'—')} · ${esc(s.date||'')} · unlinked upload</div>
    </div>
    <span class="badge iv-76774d4a">Received</span>
  </div>`).join('');
}

const LAB_TESTS=[
{group:'Haematology',name:'CBC'},{group:'Haematology',name:'Haemoglobin'},{group:'Haematology',name:'WBC'},{group:'Haematology',name:'Platelets'},{group:'Haematology',name:'ANC'},{group:'Haematology',name:'HCT'},
{group:'Liver',name:'ALT'},{group:'Liver',name:'AST'},{group:'Liver',name:'ALP'},{group:'Liver',name:'Bilirubin'},{group:'Liver',name:'Albumin'},
{group:'Renal',name:'Creatinine'},{group:'Renal',name:'BUN'},{group:'Renal',name:'eGFR'},{group:'Renal',name:'Uric Acid'},
{group:'Electrolytes',name:'Sodium'},{group:'Electrolytes',name:'Potassium'},{group:'Electrolytes',name:'Chloride'},{group:'Electrolytes',name:'Calcium'},{group:'Electrolytes',name:'Magnesium'},
{group:'Coagulation',name:'PT/INR'},{group:'Coagulation',name:'aPTT'},{group:'Coagulation',name:'D-Dimer'},
{group:'Tumour Markers',name:'CEA'},{group:'Tumour Markers',name:'AFP'},{group:'Tumour Markers',name:'CA-125'},{group:'Tumour Markers',name:'NSE'},{group:'Tumour Markers',name:'S-100B'},
{group:'Endocrine',name:'TSH'},{group:'Endocrine',name:'Free T4'},{group:'Endocrine',name:'Cortisol'},
{group:'Lipids',name:'Total Cholesterol'},{group:'Lipids',name:'LDL'},{group:'Lipids',name:'HDL'},{group:'Lipids',name:'Triglycerides'},
{group:'Inflammatory',name:'CRP'},{group:'Inflammatory',name:'ESR'},{group:'Inflammatory',name:'Ferritin'},{group:'Inflammatory',name:'LDH'},
{group:'CSF',name:'CSF Protein'},{group:'CSF',name:'CSF Glucose'},{group:'CSF',name:'CSF Cell Count'},{group:'CSF',name:'CSF Cytology'},
{group:'Other',name:'HbA1c'},{group:'Other',name:'Vitamin D'},{group:'Other',name:'B12'}
];

// ── Prescriptions (merged E-Prescribing & Medication Management) ──

// ── Prescription tabs: list ⇄ add ──
function rRxTab(tab){
  const list=document.getElementById('r-rx-lists'),form=document.getElementById('r-rx-create-form');
  const tabList=document.getElementById('r-rx-tab-list'),tabAdd=document.getElementById('r-rx-tab-add');
  if(!list||!form)return;
  const showAdd=tab==='add';
  list.style.display=showAdd?'none':'block';
  form.style.display=showAdd?'block':'none';
  if(tabList){tabList.style.background=showAdd?'var(--surface2)':'var(--blue)';tabList.style.color=showAdd?'var(--text)':'#fff';}
  if(tabAdd){tabAdd.style.background=showAdd?'var(--blue)':'transparent';tabAdd.style.color=showAdd?'#fff':'var(--text)';}
  if(showAdd&&selectedMRN)rRxLoadAllergySummary();
}

// ── Save local medication (legacy) ──
function showMedForm(){rRxTab('add');}
function hideMedForm(){document.getElementById('r-rx-create-form').style.display='none';document.getElementById('r-med-allergy-check').style.display='none';document.getElementById('r-med-interaction-check').style.display='none';}
function saveMed(){const med={name:v('r-med-name'),dose:v('r-med-dose'),route:v('r-med-route'),freq:v('r-med-freq'),indication:v('r-med-indication'),status:'Active',addedAt:Date.now()};if(!med.name){AppDialog.alert('Enter drug name.');return;}rMeds.push(med);hideMedForm();renderMedList();checkDrugAllergyWarning();renderDrugInteractionBanner(selectedMRN);}

// ── Live allergy check on med input ──
let _rxAllergyTimeout=null;
function rRxLiveAllergyCheck(name){
  const el=document.getElementById('r-med-allergy-check');
  if(!el)return;
  clearTimeout(_rxAllergyTimeout);
  if(!name||name.length<2||!selectedMRN){el.style.display='none';return;}
  _rxAllergyTimeout=setTimeout(async()=>{
    try{
      const r=await api('/cds/allergy-check',{method:'POST',body:JSON.stringify({patientMrn:selectedMRN,medications:[name]})});
      if(r.ok&&r.alerts&&r.alerts.length){
        el.style.display='block';
        el.innerHTML='<strong>⚠️ ALLERGY WARNING:</strong> '+r.alerts.map(a=>a.message).join(' | ');
      }else{el.style.display='none';}
    }catch(e){el.style.display='none';}
  },400);
  // Also check interactions with current meds
  const intEl=document.getElementById('r-med-interaction-check');
  if(intEl){
    const activeMeds=(rMeds||[]).filter(m=>m.status==='Active').map(m=>m.name).filter(Boolean);
    if(activeMeds.length>=1){
      const allMeds=[name,...activeMeds];
      setTimeout(async()=>{
        try{
          const r2=await api('/cds/interactions',{method:'POST',body:JSON.stringify({medications:allMeds})});
          if(r2.ok&&r2.interactions&&r2.interactions.length){
            intEl.style.display='block';
            intEl.innerHTML='<strong>⚠️ INTERACTIONS:</strong> '+r2.interactions.map(i=>i.drug_a+' ↔ '+i.drug_b+' ('+i.severity+')').join(' | ');
          }else{intEl.style.display='none';}
        }catch(e){intEl.style.display='none';}
      },500);
    }
  }
}

// ── Prescribe with full CDS check (server e-prescription) ──
async function rRxPrescribeWithCDS(){
  if(!selectedMRN)return;
  const med=v('r-med-name');const dose=v('r-med-dose');const freq=v('r-med-freq');
  if(!med||!dose){AppDialog.alert('Enter medication and dosage');return}
  // When-to-take pattern (Indian Rx style): 0-0-1 = night only, 1-0-1 = morning + night
  const mRaw=v('r-med-m'),aRaw=v('r-med-a'),nRaw=v('r-med-n');
  const timing=(mRaw||aRaw||nRaw)?`${parseInt(mRaw||'0',10)}-${parseInt(aRaw||'0',10)}-${parseInt(nRaw||'0',10)}`:undefined;
  const whenToTake=v('r-med-when')||undefined;
  // Run allergy check
  let allergyBlocked=false;
  try{
    const r=await api('/cds/allergy-check',{method:'POST',body:JSON.stringify({patientMrn:selectedMRN,medications:[med]})});
    if(r.ok&&r.alerts&&r.alerts.length){
      if(!await AppDialog.confirm('⚠️ ALLERGY WARNING:\n'+r.alerts.map(a=>a.message).join('\n')+'\n\nProceed anyway?'))return;
      allergyBlocked=true;
    }
  }catch(e){}
  // Create server prescription
  try{      const r=await api('/rx',{method:'POST',body:JSON.stringify({
      patientMrn:selectedMRN,medication:med,
      genericName:v('r-rx-generic')||undefined,
      composition:v('r-med-comp')||undefined,
      timing,whenToTake,
      dosage:dose,frequency:freq,
      route:v('r-med-route'),duration:v('r-med-dur')||undefined,
      quantity:parseInt(v('r-med-qty'))||undefined,
      refills:parseInt(v('r-med-refills'))||0,
      pharmacy:v('r-med-pharmacy')||undefined,
      instructions:v('r-med-instructions')||undefined
    })});
    if(r.ok){
      // Also add to local med list
      rMeds.push({name:med,dose:dose,route:v('r-med-route'),freq:freq,indication:v('r-med-indication'),status:'Active',addedAt:Date.now()});
      // Show warnings if any
      if(r.warnings&&r.warnings.length){
        AppDialog.alert('✅ Prescription created.\n\n⚠️ '+r.warnings.length+' safety warning(s) flagged:\n'+r.warnings.map(w=>w.message).join('\n'));
      }else{
        AppDialog.alert('✅ Prescription created: '+med+' '+dose);
      }
      // Clear form
      document.getElementById('r-med-name').value='';
      document.getElementById('r-med-dose').value='';
      document.getElementById('r-med-instructions').value='';
      ['r-med-comp','r-med-m','r-med-a','r-med-n','r-med-dur','r-med-qty'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
      const whenEl=document.getElementById('r-med-when');if(whenEl)whenEl.value='';
      document.getElementById('r-med-allergy-check').style.display='none';
      document.getElementById('r-med-interaction-check').style.display='none';
      rRxTab('list');
      // Refresh lists
      renderMedList();
      rRxLoadServerPrescriptions();
      rRxLoadAllergySummary();
      checkDrugAllergyWarning();
      renderDrugInteractionBanner(selectedMRN);
    }
  }catch(e){AppDialog.alert(e.message)}
}

// ── Load allergy summary in prescriptions tab ──
async function rRxLoadAllergySummary(){
  if(!selectedMRN)return;
  const wrap=document.getElementById('r-rx-allergy-summary');
  const tags=document.getElementById('r-rx-allergy-tags');
  if(!wrap||!tags)return;
  try{
    const r=await api('/cds/allergies/'+selectedMRN);
    if(!r.ok||!r.allergies||!r.allergies.length){wrap.style.display='none';return;}
    const sevColors={mild:'var(--green)',moderate:'var(--orange)',severe:'var(--red)',anaphylaxis:'#dc2626'};
    tags.innerHTML=r.allergies.map(a=>{
      const c=sevColors[a.severity]||'var(--red)';
      return `<span class="${a.severity==='mild'?'iv-cc7a4af8':a.severity==='moderate'?'iv-7e7f1921':a.severity==='severe'?'iv-7f37fab0':'iv-066abcae'}">⚠ ${a.drug_name} <span class="iv-53770e96">${a.severity}</span></span>`;
    }).join('');
    wrap.style.display='block';
  }catch(e){wrap.style.display='none';}
}

// ── Load server-side prescriptions ──
async function rRxLoadServerPrescriptions(){
  if(!selectedMRN)return;
  const el=document.getElementById('r-rx-server-list');
  if(!el)return;
  try{
    const r=await api('/rx/patient/'+selectedMRN);
    if(!r.ok||!r.prescriptions||!r.prescriptions.length){el.innerHTML='<div class="empty-card">No e-prescriptions on file.</div>';return;}
    window._serverPrescriptions=r.prescriptions; // cached for the paper-Rx print
    const statusColors={active:'var(--green)',completed:'var(--text-muted)',cancelled:'var(--red)',expired:'var(--orange)','pending-refill':'var(--orange)'};
    el.innerHTML=r.prescriptions.map(rx=>`
      <div class="iv-fff3edee">
        <div class="iv-97445a8d">
          <div class="iv-88697aec">💊 ${rx.medication}</div>
          ${rx.composition?`<div class="iv-aad60bd8">${rx.composition}</div>`:''}
          <div class="iv-1f394abe">${rx.dosage} · ${rx.frequency} · ${rx.route||'oral'}${rx.duration?' · '+rx.duration:''}</div>
          ${rx.timing?`<div class="iv-52aa78db">🕐 ${rx.timing}${rx.when_to_take?' · '+rx.when_to_take:''}</div>`:''}
          ${rx.instructions?`<div class="iv-c73e3a80">📝 ${rx.instructions}</div>`:''}
          ${rx.pharmacy?`<div class="iv-aad60bd8">🏪 ${rx.pharmacy}</div>`:''}
        </div>
        <div class="iv-015a5e7f">
          ${rx.status==='active'?`<button class="btn btn-ghost btn-sm" data-action="updateRxServer:${rx.id},completed">Complete</button><button class="btn btn-danger btn-sm" data-action="updateRxServer:${rx.id},cancelled">Cancel</button>`:''}
          ${rx.status==='pending-refill'?`<button class="btn btn-primary btn-sm" data-action="updateRxServer:${rx.id},active">Approve Refill</button>`:''}
          <span class="${rx.status==='active'?'iv-b95365e4':rx.status==='completed'?'iv-e563a2ab':rx.status==='cancelled'?'iv-cbc89d19':'iv-8ee5e3e2'}">${rx.status}</span>
          <span class="iv-78d033dd">${rx.created_at?.split('T')[0]||''}</span>
        </div>
      </div>
    `).join('');
  }catch(e){el.innerHTML='<div class="empty-card">Error loading prescriptions.</div>'}
}
async function updateRxServer(id,status){
  try{await api('/rx',{method:'PATCH',body:JSON.stringify({prescriptionId:id,status})});
  rRxLoadServerPrescriptions();}catch(e){AppDialog.alert(e.message)}
}
function renderMedList(){const el=document.getElementById('r-med-list');if(!rMeds.length){el.innerHTML='<div class="empty-card">No medications recorded.</div>';return;}const sorted=[...rMeds].sort((a,b)=>a.status==='Active'?-1:b.status==='Active'?1:0);el.innerHTML=sorted.map((m,i)=>{const idx=rMeds.indexOf(m);const sc={Active:'var(--green)','On Hold':'var(--orange)',Discontinued:'var(--red)'}[m.status]||'var(--text-dim)';return `<div class="med-item"><div><div class="iv-eed0f8fb">💊 ${esc(m.name)}</div><div class="iv-cdf4b444">${esc(m.dose)} · ${m.route} · ${m.freq}</div></div><span class="badge ${m.status==='Active'?'iv-334d79a8':m.status==='On Hold'?'iv-0506a774':m.status==='Discontinued'?'iv-547f66e5':'iv-020330ce'}">${m.status}</span></div>`;}).join('');}

// ── Drug Interactions (banner list) ──
const DRUG_INTERACTION_PAIRS=[
{drugs:['temozolomide','ondansetron'],warn:'QT prolongation risk.'},{drugs:['temozolomide','valproate'],warn:'Valproate inhibits TMZ clearance.'},
{drugs:['dexamethasone','warfarin'],warn:'Alters warfarin metabolism.'},{drugs:['dexamethasone','insulin'],warn:'Steroid-induced hyperglycaemia.'},
{drugs:['phenytoin','temozolomide'],warn:'CYP3A4 inducer — may reduce TMZ efficacy.'},{drugs:['bevacizumab','aspirin'],warn:'Increased haemorrhage risk.'},
{drugs:['methotrexate','nsaid'],warn:'NSAIDs reduce MTX excretion.'},{drugs:['methotrexate','aspirin'],warn:'Increased MTX toxicity.'},
{drugs:['cyclophosphamide','allopurinol'],warn:'Prolonged half-life.'},{drugs:['procarbazine','alcohol'],warn:'MAOI — alcohol interaction.'},
{drugs:['lomustine','cimetidine'],warn:'Increased haematologic toxicity.'},{drugs:['irinotecan','ketoconazole'],warn:'Increased irinotecan toxicity.'},
{drugs:['vincristine','azole'],warn:'Increased neurotoxicity.'},{drugs:['erlotinib','antacid'],warn:'Reduced erlotinib absorption.'},
{drugs:['olaparib','ketoconazole'],warn:'Increased olaparib exposure.'},{drugs:['pembrolizumab','prednisone'],warn:'Steroids may reduce ICI efficacy.'},
{drugs:['nivolumab','prednisone'],warn:'Steroids may blunt immune response.'},{drugs:['gefitinib','phenytoin'],warn:'Reduced gefitinib levels.'},
{drugs:['lapatinib','warfarin'],warn:'Elevated warfarin levels.'},{drugs:['carbamazepine','temozolomide'],warn:'Lowers TMZ plasma levels.'},
{drugs:['bevacizumab','heparin'],warn:'CNS haemorrhage risk.'},{drugs:['irinotecan','phenytoin'],warn:'Reduces irinotecan efficacy.'},
{drugs:['levetiracetam','methotrexate'],warn:'May reduce MTX clearance.'},{drugs:['dexamethasone','metformin'],warn:'Antagonises metformin.'}
];
function renderDrugInteractionBanner(mrn){const el=document.getElementById('r-drug-interaction-banner');if(!el)return;const p=LS.get('pat_'+mrn);if(!p)return;const names=(p.meds||[]).filter(m=>m.status==='Active').map(m=>(m.name||'').toLowerCase());const hits=[];DRUG_INTERACTION_PAIRS.forEach(pair=>{const matched=pair.drugs.filter(d=>names.some(n=>n.includes(d)));if(matched.length>=2)hits.push({pair:matched.join(' + '),warn:pair.warn});});if(hits.length){el.style.display='block';el.innerHTML='<strong>⚠ Drug Interactions (illustrative only — not a clinical database):</strong><br>'+hits.map(h=>'<span class="iv-6f28f390">• <strong>'+esc(h.pair)+'</strong> — '+esc(h.warn)+'</span>').join('');}else{el.style.display='none';}}

// ── Treatment Entries ──
function showTxEntryForm(){document.getElementById('r-tx-entry-form').style.display='block';}
function hideTxEntryForm(){document.getElementById('r-tx-entry-form').style.display='none';}
function saveTxEntry(){const p=LS.get('pat_'+selectedMRN);if(!p)return;if(!p.txEntries)p.txEntries=[];p.txEntries.unshift({date:v('txe-date'),type:v('txe-type'),drug:v('txe-drug'),notes:v('txe-notes'),addedAt:Date.now()});LS.set('pat_'+selectedMRN,p);pushToServer({['pat_'+selectedMRN]:p});hideTxEntryForm();renderTxEntries(p.txEntries);flash('Entry saved');}
function renderTxEntries(entries){const body=document.getElementById('r-tx-entries-body');if(!body)return;body.innerHTML=(entries||[]).map((e,i)=>`<tr><td class="iv-bb20f098">${e.date||'—'}</td><td>${esc(e.type)}</td><td>${esc(e.drug)}</td><td>${esc(e.notes)}</td><td><button data-action="deleteTxEntry:${i}" class="iv-0cf8c645">✕</button></td></tr>`).join('');}
function deleteTxEntry(idx){const p=LS.get('pat_'+selectedMRN);if(!p)return;p.txEntries.splice(idx,1);LS.set('pat_'+selectedMRN,p);pushToServer({['pat_'+selectedMRN]:p});renderTxEntries(p.txEntries);}

// ── Appointments ──
function openAddApptForm(){document.getElementById('r-add-appt-form').style.display='block';}
function cancelApptForm(){document.getElementById('r-add-appt-form').style.display='none';}
async function saveAppt(){const appt={date:v('r-appt-date'),time:v('r-appt-time'),type:v('r-appt-type'),notes:v('r-appt-notes'),status:'Scheduled',createdAt:Date.now()};if(!appt.date){AppDialog.alert('Select date.');return;}const key='appts_'+selectedMRN;const appts=LS.get(key)||[];appts.push(appt);LS.set(key,appts);pushToServer({[key]:appts});try{await api('/sync/save-appointment',{method:'POST',body:JSON.stringify({mrn:selectedMRN,appointment:appt})})}catch(e){console.warn('[appt] save to store failed:',e.message)}cancelApptForm();renderRecordAppts(selectedMRN);flash('Appointment saved');}
async function updateApptStatus(mrn,idx,newStatus){let target=null;try{const r=await api("/sync/update-appointment",{method:"POST",body:JSON.stringify({mrn,index:idx,status:newStatus})});if(r&&r.ok){try{const g=await api("/sync/get-appointments/"+mrn);if(g&&g.ok&&g.appointments)target=g.appointments[idx]||null;}catch(e){}}}catch(e){console.warn("[appt] sync update failed:",e.message)}const appts=LS.get("appts_"+mrn)||[];const appt=target?appts.find(x=>target.bookingId?x.bookingId===target.bookingId:(x.date===target.date&&x.time===target.time&&x.type===target.type)):null;if(appt){appt.status=target.status;appt.respondedAt=Date.now();LS.set("appts_"+mrn,appts)}renderRecordAppts(mrn);flash("Appointment "+newStatus.toLowerCase());}
async function rescheduleAppt(mrn,idx){let target=null;try{const g=await api("/sync/get-appointments/"+mrn);if(g&&g.ok&&g.appointments)target=g.appointments[idx]||null;}catch(e){}const appts=LS.get("appts_"+mrn)||[];let appt=target?appts.find(x=>target.bookingId?x.bookingId===target.bookingId:(x.date===target.date&&x.time===target.time&&x.type===target.type)):null;if(!appt)appt=appts.slice().sort((a,b)=>new Date(b.date)-new Date(a.date))[idx];if(!appt)return;const oldDate=appt.date;const newDate=await AppDialog.prompt("Enter new date (YYYY-MM-DD):",appt.date,{title:"Reschedule Appointment",required:true});if(!newDate)return;const newTime=await AppDialog.prompt("Enter new time (HH:MM) or leave blank:",appt.time||"");appt.date=newDate;appt.time=newTime||appt.time;appt.status="Scheduled";appt.rescheduledFrom=oldDate;appt.respondedAt=Date.now();LS.set("appts_"+mrn,appts);renderRecordAppts(mrn);flash("Appointment rescheduled to "+newDate);}
async function renderRecordAppts(mrn){const el=document.getElementById('r-appt-list');if(!el)return;let appts=[];try{const r=await api('/sync/get-appointments/'+mrn);if(r&&r.ok&&r.appointments){appts=r.appointments;}}catch(e){}if(!appts.length)appts=LS.get('appts_'+mrn)||[];if(!appts.length){el.innerHTML='<div class="empty-card">No appointments scheduled.</div>';return;}el.innerHTML=appts.map((a,origIdx)=>({a,origIdx})).sort((x,y)=>new Date(y.a.date)-new Date(x.a.date)).map(({a,origIdx:i})=>{const sc={Confirmed:'var(--green)',Requested:'var(--orange)',Declined:'var(--red)',Scheduled:'var(--blue)'}[a.status]||'var(--text-dim)';const isRequested=a.status==='Requested';let actionBtns='';if(isRequested){actionBtns=`<div class="iv-56767a48"><button class="btn btn-sm iv-b16b3164" data-action="stop;;updateApptStatus:${mrn},${i},Confirmed">✓ Confirm</button><button class="btn btn-sm iv-8bf400b4" data-action="stop;;updateApptStatus:${mrn},${i},Declined">✕ Decline</button><button class="btn btn-sm iv-3b75ba1e" data-action="stop;;rescheduleAppt:${mrn},${i}">📅 Reschedule</button></div>`;}return `<div class="iv-37321352"><div class="iv-69be3752"><div><div class="iv-160b0675">${a.date} ${a.time||''}</div><div class="iv-865c33f0">${a.type}${a.notes?' · '+esc(a.notes):''}${a.rescheduledFrom?'<br><span class="iv-e760a309">📅 Rescheduled from '+a.rescheduledFrom+'</span>':''}</div></div><span class="badge ${a.status==='Confirmed'?'iv-334d79a8':a.status==='Requested'?'iv-0506a774':a.status==='Declined'?'iv-547f66e5':a.status==='Scheduled'?'iv-3812f375':'iv-020330ce'}">${a.status}</span></div>${actionBtns}</div>`;}).join('');}

// ── MDT Notes ──
function saveMDTNote(){const note={date:v('mdt-date'),type:v('mdt-type'),venue:v('mdt-venue'),chair:v('mdt-chair'),attendees:v('mdt-attendees'),presentation:v('mdt-presentation'),recommendation:v('mdt-recommendation'),actions:v('mdt-actions'),addedAt:Date.now()};const p=LS.get('pat_'+selectedMRN);if(!p)return;if(!p.mdtNotes)p.mdtNotes=[];p.mdtNotes.unshift(note);LS.set('pat_'+selectedMRN,p);pushToServer({['pat_'+selectedMRN]:p});document.getElementById('r-mdt-form').style.display='none';renderMDTNotes(selectedMRN);flash('MDT note saved');}
function renderMDTNotes(mrn){const p=LS.get('pat_'+mrn);const el=document.getElementById('r-mdt-list');if(!el||!p)return;const notes=p.mdtNotes||[];if(!notes.length){el.innerHTML='<div class="empty-card">No MDT notes yet.</div>';return;}el.innerHTML=notes.map((n,i)=>`<div class="info-card"><div class="iv-5c9f90eb"><span class="badge badge-blue">${esc(n.type)}</span><strong>${esc(n.date)}</strong><button data-action="deleteMDTNote:${i}" class="iv-0cf8c645">✕</button></div>${n.chair?`<div class="iv-865c33f0">Chair: ${esc(n.chair)}</div>`:''}${n.recommendation?`<div class="iv-fe7b4979"><div class="iv-e54040b4">Recommendation</div><div class="iv-21bf7af3">${esc(n.recommendation)}</div></div>`:''}${n.actions?`<div class="iv-96ad6099"><div class="iv-e54040b4">Actions</div><div class="iv-bb5246be">${esc(n.actions)}</div></div>`:''}</div>`).join('');}
function deleteMDTNote(idx){const p=LS.get('pat_'+selectedMRN);if(!p)return;p.mdtNotes.splice(idx,1);LS.set('pat_'+selectedMRN,p);pushToServer({['pat_'+selectedMRN]:p});renderMDTNotes(selectedMRN);}

// ── Imaging ──
function saveImagingReport(){const report={date:v('img-date'),modality:v('img-modality'),facility:v('img-facility'),t1:v('img-t1'),t2:v('img-t2'),dwi:v('img-dwi'),mass:v('img-mass'),compare:v('img-compare'),impression:v('img-impression'),addedAt:Date.now()};const p=LS.get('pat_'+selectedMRN);if(!p)return;if(!p.imaging)p.imaging=[];p.imaging.unshift(report);LS.set('pat_'+selectedMRN,p);pushToServer({['pat_'+selectedMRN]:p});document.getElementById('r-imaging-form').style.display='none';renderImagingReports(selectedMRN);flash('Imaging report saved');}
function renderImagingReports(mrn){const p=LS.get('pat_'+mrn);const el=document.getElementById('r-imaging-list');if(!el||!p)return;const reports=p.imaging||[];if(!reports.length){el.innerHTML='<div class="empty-card">No imaging reports.</div>';return;}el.innerHTML=reports.map((r,i)=>{const compColors={'Stable':'var(--green)','Decreased enhancement':'var(--green)','Increased enhancement':'var(--red)','New lesion':'var(--red)','Pseudo-progression likely':'var(--orange)','Radiation necrosis likely':'var(--orange)'};const compCol=compColors[r.compare]||'var(--text-muted)';return `<div class="info-card"><div class="iv-5c9f90eb"><strong>${esc(r.date)}</strong><span class="badge badge-blue">${esc(r.modality)}</span></div>${r.t1?`<div class="iv-c81ce4b2"><span class="iv-a98c9c70">T1+Gd:</span> <span class="iv-6cb285c6">${esc(r.t1)}</span></div>`:''}${r.t2?`<div class="iv-c81ce4b2"><span class="iv-a98c9c70">T2/FLAIR:</span> <span class="iv-6cb285c6">${esc(r.t2)}</span></div>`:''}${r.compare?`<div class="iv-70179e30"><span class="iv-73e7884c">Comparison:</span> <span class="${r.compare==='Stable'||r.compare==='Decreased enhancement'?'iv-2aa48ae5':r.compare==='Increased enhancement'||r.compare==='New lesion'?'iv-2cf51c55':r.compare==='Pseudo-progression likely'||r.compare==='Radiation necrosis likely'?'iv-5cfeb328':'iv-df0b7ed9'}">${esc(r.compare)}</span></div>`:''}${r.impression?`<div class="iv-81a558ca">${esc(r.impression)}</div>`:''}</div>`;}).join('');}

// ── Health Logs ──
async function renderRecordLogs(mrn){const el=document.getElementById('r-logs-list');if(!el)return;
  let logEntries=[];
  try{const r=await api('/sync/get-logs/'+mrn);if(r&&r.ok&&r.logs){logEntries=Object.entries(r.logs).map(([date,log])=>({date,...log}));}}catch(e){}
  // Also merge localStorage logs
  const localKeys=LS.keys('log_'+mrn+'_');localKeys.forEach(k=>{const log=LS.get(k);if(log&&logEntries.every(l=>l.date!==log.date))logEntries.push(log);});
  logEntries.sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,30);
  if(!logEntries.length){el.innerHTML='<div class="empty-card">No health logs recorded by patient.</div>';return;}
  el.innerHTML=logEntries.map(log=>{const syms=[{l:'🧠 Cognitive',s:log.cognitive},{l:'⚡ Seizure',s:log.seizure},{l:'👁️ Vision',s:log.vision},{l:'🤕 Headache',s:log.headache},{l:'😴 Fatigue',s:log.fatigue},{l:'🤢 Nausea',s:log.nausea},{l:'🍽️ Appetite',s:log.appetite},{l:'🌙 Sleep',s:log.sleep},{l:'😊 Mood',s:log.mood}];let vitalsH='';if(log.temp||log.bp||log.weight)vitalsH=`<div class="iv-7d65781b">${log.temp?'🌡️ '+log.temp+'°C ':''}${log.bp?'💓 '+log.bp+' ':''}${log.weight?'⚖️ '+log.weight+'kg ':''}${log.meds?'💊 '+esc(log.meds):''}</div>`;let alertsH='';if((log.headache||0)>7)alertsH+='<div class="iv-62299443">⚠ High pain score (>7)</div>';if((log.cognitive||0)<4)alertsH+='<div class="iv-2cf51c55">⚠ Low cognition (<4)</div>';return `<div class="${(log.headache||0)>7||((log.cognitive||0)<4)?'iv-eef0a3d2':'iv-e7a0ba16'}"><div class="iv-02617c92"><strong>${log.date}</strong><span class="iv-78d033dd">${new Date(log.savedAt||log.date).toLocaleTimeString()}</span></div><div class="iv-8d52858e">${syms.map(s=>{const v=s.s||0;const c=v<=3?'var(--green)':v<=6?'var(--orange)':'var(--red)';return `<div class="iv-11a50812"><span class="iv-73e7884c">${s.l}</span> <span class="${v<=3?'iv-2aa48ae5':v<=6?'iv-5cfeb328':'iv-2cf51c55'}">${v}/10</span></div>`;}).join('')}</div>${vitalsH}${alertsH}${log.notes?'<div class="iv-cb615c8a">'+esc(log.notes)+'</div>':''}</div>`;}).join('');}
function renderLogsTrend(mrn,days){/* Placeholder for trend rendering */}
function renderQuickSummary(){/* Quick summary already rendered in identity tab */}

// ── ICD Browser ──
const ICD_DB=[
{code:'C71',label:'Malignant neoplasm of brain',version:'icd10',group:'malignant'},{code:'C71.0',label:'Cerebrum',version:'icd10',group:'malignant'},
{code:'C71.1',label:'Frontal lobe',version:'icd10',group:'malignant'},{code:'C71.2',label:'Temporal lobe',version:'icd10',group:'malignant'},
{code:'C71.3',label:'Parietal lobe',version:'icd10',group:'malignant'},{code:'C71.4',label:'Occipital lobe',version:'icd10',group:'malignant'},
{code:'C71.5',label:'Ventricle',version:'icd10',group:'malignant'},{code:'C71.6',label:'Cerebellum',version:'icd10',group:'malignant'},
{code:'C71.7',label:'Brain stem',version:'icd10',group:'malignant'},{code:'C71.9',label:'Brain NOS',version:'icd10',group:'malignant'},
{code:'C70.0',label:'Cerebral meninges',version:'icd10',group:'malignant'},{code:'C72.0',label:'Spinal cord',version:'icd10',group:'malignant'},
{code:'C79.31',label:'Brain metastasis',version:'icd10',group:'secondary'},
{code:'D32.0',label:'Benign meningioma',version:'icd10',group:'benign'},{code:'D33.0',label:'Benign brain supratentorial',version:'icd10',group:'benign'},
{code:'D43.0',label:'Uncertain behaviour brain',version:'icd10',group:'benign'},
{code:'2A00',label:'Primary brain neoplasms',version:'icd11',group:'malignant'},{code:'2A00.0',label:'Gliomas',version:'icd11',group:'malignant'},
{code:'2A00.1',label:'Embryonal tumours',version:'icd11',group:'malignant'},{code:'2A01',label:'Meningeal neoplasms',version:'icd11',group:'malignant'},
{code:'2D50',label:'Brain metastasis',version:'icd11',group:'secondary'}
];
let icdActiveFilter='all',icdSelectedCode=null;
function openICDLookup(){icdSelectedCode=null;document.getElementById('icd-search').value='';document.getElementById('icd-selected-preview').style.display='none';icdActiveFilter='all';document.querySelectorAll('.icd-filter-btn').forEach(b=>b.classList.remove('active'));document.querySelector('.icd-filter-btn').classList.add('active');renderICDResults();openOverlay('icd-lookup-modal');}
function setICDFilter(f,btn){icdActiveFilter=f;document.querySelectorAll('.icd-filter-btn').forEach(b=>b.classList.remove('active'));btn.classList.add('active');filterICD();}
function filterICD(){renderICDResults(document.getElementById('icd-search')?.value||'');}
function renderICDResults(q=''){const container=document.getElementById('icd-results');let items=ICD_DB;if(icdActiveFilter!=='all')items=items.filter(i=>i.group===icdActiveFilter||i.version===icdActiveFilter);if(q)items=items.filter(i=>i.code.toLowerCase().includes(q.toLowerCase())||i.label.toLowerCase().includes(q.toLowerCase()));container.innerHTML=items.map(i=>`<div class="icd-row" data-action="selectICDVal:${i.code}"><span class="icd-code">${i.code}</span><span class="icd-label">${i.label}</span><span class="icd-badge icd-badge-${i.version==='icd10'?'10':'11'}">${i.version.toUpperCase()}</span></div>`).join('')||'<div class="iv-211381af">No codes found</div>';}
function selectICD(code,label){document.getElementById('r-icd').value=code;closeOverlay('icd-lookup-modal');}

// ── Save Record ──
async function saveRecord(){
  const p=LS.get('pat_'+selectedMRN);if(!p)return;
  const fields={name:'r-name',email:'r-email',dob:'r-dob',gender:'r-gender',blood:'r-blood',phone:'r-phone',phase:'r-phase',occupation:'r-occupation',ethnicity:'r-ethnicity',religion:'r-religion',language:'r-language',literacy:'r-literacy',socio:'r-socio','emergencyName':'r-emergency-name','emergencyPhone':'r-emergency-phone','emergencyRel':'r-emergency-rel',insurance:'r-insurance','insuranceId':'r-insurance-id',referral:'r-referral',diag:'r-diag','icd10':'r-icd','whoGrade':'r-who','primarySite':'r-site',laterality:'r-lat',histology:'r-hist','histVariant':'r-histvariant','dateDiag':'r-ddiag','tnmT':'r-tnmt','tnmN':'r-tnmn','tnmM':'r-tnmm','tnmStage':'r-tnms',recist:'r-recist','lastAssess':'r-lass','targetLesions':'r-target','newLesions':'r-newlesions','diseaseStatus':'r-ds',height:'r-h',weight:'r-w',bp_sys:'r-sys',bp_dia:'r-dia',hr:'r-hr',rhythm:'r-rhythm',spo2:'r-spo2',temp:'r-temp',rr:'r-rr',ecog:'r-ecog',kps:'r-kps',gcs:'r-gcs','gcsE':'r-gcs-e','gcsV':'r-gcs-v','gcsM':'r-gcs-m',mrs:'r-mrs',barthel:'r-barthel','motorR':'r-motor-r','motorL':'r-motor-l',speech:'r-speech',visual:'r-visual',mmse:'r-mmse',cranial:'r-cranial',creat:'r-creat','clinNotes':'r-clin-notes',idh1:'r-idh1',mgmt:'r-mgmt','codeletion':'r-cod',tert:'r-tert',atrx:'r-atrx','egfrmol':'r-egfrmol',braf:'r-braf','h3k27m':'r-h3k27m',ki67:'r-ki67',p53:'r-p53',pten:'r-pten','cdkn2ab':'r-cdkn',cdk4:'r-cdk4',pdgfra:'r-pdgfra',nf1:'r-nf1',fgfr1:'r-fgfr1',ntrk:'r-ntrk',tmb:'r-tmb',msi:'r-msi',pdl1:'r-pdl1','txTechnique':'r-tx-tech','txDevice':'r-tx-dev','txDose':'r-tx-dose','txFractions':'r-tx-frac','txConcChemo':'r-tx-chemo','txTargeted':'r-tx-targeted','txImmuno':'r-tx-immuno','txStart':'r-tx-start','txEnd':'r-tx-end','txRegimenStatus':'r-tx-regimen-status','txCycleCurrent':'r-tx-cycle-current','txCycleTotal':'r-tx-cycle-total','txCTCAE':'r-tx-ctcae','txToxicity':'r-tx-toxicity','txAlphaBeta':'r-eqd2-ab'};
  for(const[field,inputId]of Object.entries(fields)){const val=v(inputId);if(val!==undefined)p[field]=val;}
  p.allergies=rAllergies;p.meds=rMeds;
  const cbs=document.querySelectorAll('.comor-cb:checked');p.comorbidities=Array.from(cbs).map(cb=>cb.value);
  // Longitudinal series that decision support and alerting read back.
  // RECIST baseline stays a deliberate one-time action (rDssSetBaseline).
  const dNow=new Date().toISOString().slice(0,10);
  const mmseNow=parseFloat(v('r-mmse'));
  if(Number.isFinite(mmseNow)){p.mmseHistory=p.mmseHistory||[];const lastM=p.mmseHistory[p.mmseHistory.length-1];if(!lastM||lastM.score!==mmseNow||lastM.date!==dNow)p.mmseHistory.push({date:dNow,score:mmseNow});}
  const wtNow=parseFloat(v('r-w'));
  if(Number.isFinite(wtNow)){p.weightHistory=p.weightHistory||[];const lastW=p.weightHistory[p.weightHistory.length-1];if(!lastW||lastW.value!==wtNow||lastW.date!==dNow)p.weightHistory.push({date:dNow,value:wtNow});}
  const tgtNow=rDssNum('r-target');
  if(tgtNow!=null&&tgtNow>0&&p.recistBaseline==null)p.recistBaseline=tgtNow;
  p.updatedAt=Date.now();LS.set('pat_'+selectedMRN,p);pushToServer({['pat_'+selectedMRN]:p});flash('Record saved ✓');
  refreshOverview();rDssCompute();rAlertEvaluate(selectedMRN);
}

// ── Export ──
function generatePDFDownload(){printPatientSummary();}

// ── Credentials ──
async function generateNewPassword(mrn){const pass=genPass();const hash=await makePasswordHash(pass);const p=LS.get('pat_'+mrn);if(!p)return;p.pass=hash;delete p.passPlain;p.updatedAt=Date.now();LS.set('pat_'+mrn,p);const pushed=await pushToServer({['pat_'+mrn]:p});let storeOk=false;try{const sr=await api('/sync/save-patient',{method:'POST',body:JSON.stringify({mrn,patient:p})});storeOk=!!(sr&&sr.ok);}catch(e){console.warn('[store] save-patient failed:',e.message)}const el=document.getElementById('cred-reset-msg');if(el){el.style.display='block';el.className=(pushed&&storeOk)?'msg ok':'msg err';el.textContent=((pushed&&storeOk)?'New password: ':'⚠️ Changed on this computer only — sign in online and reset again. ')+pass+' — Copy and share with patient.';}flash((pushed&&storeOk)?'Password reset':'⚠️ Password reset not synced');}

// ── OTP Password Change Request ──
async function requestPasswordChange(mrn){
  const msg=document.getElementById('cred-otp-msg');
  if(msg){msg.style.display='block';msg.style.color='var(--text-muted)';msg.textContent='Requesting...';}
  try{
    const r=await api('/sync/password-change-request',{method:'POST',body:JSON.stringify({mrn})});
    if(r.ok){
      const isRemote=r.delivery==='email'||r.delivery==='sms';
      const deliveryLabel=r.delivery==='email'?'📧 Email':r.delivery==='sms'?'📱 SMS':'🧑‍⚕️ In person';
      if(msg){msg.style.color='var(--green)';
        let html='<div class="iv-d30b9d7c">';
        if(isRemote){
          html+='<div class="iv-866cd5be">'+
            '<span class="iv-b9199e22">'+(r.delivery==='email'?'📧':'📱')+'</span>'+
            '<div><div class="iv-e3ec02ac">OTP sent to patient via '+deliveryLabel+'</div>'+
            '<div class="iv-7491483f">'+esc(r.deliveryTo||'')+'</div></div></div>';
        }else{
          html+='<div class="iv-d3e5189a">🔑 Share OTP with patient in person:</div>'+
            '<div class="iv-b8bbaca2">'+
            '<div class="iv-1ab2a78b">OTP Code</div>'+
            '<div class="iv-c7481d86">'+r.otp+'</div></div>';
        }
        html+='<div class="iv-7491483f">'+r.message+'</div></div>';
        msg.innerHTML=html;}
      flash(isRemote?'OTP sent to patient — new password ready':'OTP + new password generated — share with patient');
      loadPendingPasswordRequests(mrn);
    }
  }catch(e){if(msg){msg.style.color='var(--red)';msg.textContent='Error: '+e.message;}}
}

async function cancelPasswordChangeRequest(requestId,mrn){
  try{
    await api('/sync/password-change-cancel',{method:'POST',body:JSON.stringify({requestId})});
    flash('Request cancelled');
    loadPendingPasswordRequests(mrn);
  }catch(e){AppDialog.alert('Error: '+e.message);}
}

async function loadPendingPasswordRequests(mrn){
  const el=document.getElementById('cred-pending-reqs');
  if(!el)return;
  try{
    const r=await api('/sync/password-change-pending');
    const pending=(r.requests||[]).filter(rq=>rq.mrn===mrn&&rq.status==='pending');
    if(!pending.length){el.style.display='none';return;}
    el.style.display='block';
    el.innerHTML='<div class="iv-3e453330">⏳ Pending Requests</div>'+
      pending.map(rq=>{
        const mins=Math.max(0,Math.round((new Date(rq.expires_at)-new Date())/60000));
        return '<div class="iv-e18dfdaa">'+
          '<div><div class="iv-eb5cb583">Request pending</div>'+
          '<div class="iv-7491483f">Expires in '+mins+' min</div></div>'+
          '<button class="btn btn-ghost btn-sm iv-811aae30" data-action="cancelPasswordChangeRequest:@js:rq.id,@js:mrn">Cancel</button>'+
        '</div>';
      }).join('');
  }catch(e){el.style.display='none';}
}

async function deletePatient(){if(!await AppDialog.confirm('DELETE this patient record? This cannot be undone.',{danger:true}))return;const mrn=selectedMRN;LS.del('pat_'+mrn);const pushed=await pushToServer({['pat_'+mrn]:null});let serverDeleted=false;try{await api('/sync/delete-patient',{method:'POST',body:JSON.stringify({mrn})});serverDeleted=true}catch(e){}closeRecord();refreshAll();flash(pushed&&serverDeleted?'Patient deleted everywhere':'⚠️ Deleted locally — server unreachable, the cloud copy remains and will update on next sync');}

// ── AI Analysis ──
// ── FHIR ──
function renderFHIRPatSel(){const sel=document.getElementById('fhir-pat-sel');if(!sel)return;sel.innerHTML='<option value="">— Choose —</option>'+getMyPatients().map(p=>`<option value="${p.mrn}">${esc(p.name)} (${p.mrn})</option>`).join('');}
function exportFHIR(){const mrn=v('fhir-pat-sel');const p=LS.get('pat_'+mrn);if(!p){AppDialog.alert('Select a patient.');return;}const bundle={resourceType:'Bundle',type:'collection',entry:[{resource:{resourceType:'Patient',identifier:[{system:'urn:oid:veltruvia',value:p.mrn}],name:[{family:p.name?.split(' ').pop(),given:p.name?.split(' ').slice(0,-1)}],gender:(p.gender||'unknown').toLowerCase(),birthDate:p.dob||undefined}}]};if(p.diag){bundle.entry.push({resource:{resourceType:'Condition',code:{coding:[{system:'http://hl7.org/fhir/sid/icd-10',code:p.icd10||'C71.9'}],text:p.diag}}});}(p.meds||[]).forEach(m=>{bundle.entry.push({resource:{resourceType:'MedicationRequest',medicationCodeableConcept:{text:m.name},dosageInstruction:[{text:m.dose+' '+m.route+' '+m.freq}]}});});const blob=new Blob([JSON.stringify(bundle,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='FHIR_'+p.mrn+'.json';a.click();flash('FHIR bundle downloaded');}
function sendFHIRToServer(){AppDialog.alert('FHIR server POST — configure server URL first.');}

// ── Lab Management ──
function openAddLabModal(){openOverlay('add-lab-modal');}
async function createLab(){const name=v('lab-name').trim();if(!name){AppDialog.alert('Enter lab name.');return;}const username=genLabUser(name);const pass=genPass();const labId='LAB-'+Date.now().toString(36);const passHash=await makePasswordHash(pass);const docId=currentDoc.docId;const lab={labId,name,contact:v('lab-contact'),phone:v('lab-phone'),email:v('lab-email'),address:v('lab-address'),specialty:v('lab-specialty'),username,docId,password:passHash,created:Date.now()};LS.set('lab_'+docId+'_'+labId,lab);const labPushOk=await pushToServer({['lab_'+docId+'_'+labId]:lab});let storeOk=true;try{const sr=await api('/sync/save-lab',{method:'POST',body:JSON.stringify({labId,username,name,password:pass})});storeOk=!!(sr&&sr.ok);}catch(e){storeOk=false;}const display=document.getElementById('lab-creds-display');display.style.display='block';display.innerHTML=`<div class="iv-91a87015"><div class="iv-4b668646">${(labPushOk&&storeOk)?'✅':'⚠️'}</div><div class="iv-d4933d3a">Lab Created Successfully</div>${(labPushOk&&storeOk)?'':'<div class="iv-a2fafca6">'+(!storeOk?'Lab credentials could not be saved to the login store — the lab cannot log in yet. Check the connection and create the account again.':'Lab record is not on the server yet — the lab cannot log in until the connection returns.')+'</div>'}<div class="iv-57a63a8c">${esc(name)}</div><div class="iv-a024d7b6"><div class="iv-fd290817">🔑 Login Credentials</div><div class="iv-b67298b2"><span class="iv-2bb5163f">Username</span><span class="iv-ad1caa75">${username}</span></div><div class="iv-6e26fd83"><span class="iv-2bb5163f">Password</span><span class="iv-ad1caa75">${pass}</span></div></div><div style=\"font-size:11px;color:var(--orange);margin-bottom:12px;\">⚠ Copy these credentials now — password cannot be viewed again.</div><button class=\"btn btn-primary\" id=\"lab-creds-copy-btn\" style=\"margin-bottom:8px;\">📋 Copy credentials</button><button class=\"btn btn-primary\" data-action=\"hide:lab-creds-display\">Done</button></div>`;closeOverlay('add-lab-modal');refreshLabList();setTimeout(()=>{const cb=document.getElementById('lab-creds-copy-btn');if(cb)cb.addEventListener('click',async()=>{const txt='VELTRUVIA Lab login\\nLab: '+name+'\\nUsername: '+username+'\\nPassword: '+pass;try{await navigator.clipboard.writeText(txt);cb.textContent='✅ Copied to clipboard';}catch(e){const ta=document.createElement('textarea');ta.value=txt;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');cb.textContent='✅ Copied to clipboard';}catch(e2){cb.textContent='Select and copy manually';}document.body.removeChild(ta);}});},50);}
function refreshLabList(){const docId=currentDoc?.docId;if(!docId)return;const labs=LS.keys('lab_'+docId+'_').map(k=>LS.get(k)).filter(Boolean);const container=document.getElementById('labs-list-container');if(!labs.length){container.innerHTML='<div class="empty-card">No laboratories added.</div>';return;}container.innerHTML=labs.map(l=>`<div class="info-card"><div class="iv-13313b1a"><strong>${esc(l.name)}</strong><span class="iv-c276d650">${l.username}</span></div><div class="iv-bd72d77b">${esc(l.contact||'')} · ${esc(l.phone||'')} · ${esc(l.email||'')}</div></div>`).join('');}
function switchLabMainTab(tab,btn){document.querySelectorAll('.lab-main-tab').forEach(b=>b.classList.remove('active'));btn.classList.add('active');['labs','pending','assign'].forEach(t=>{const el=document.getElementById('lv-'+t);if(el)el.style.display=t===tab?'block':'none';});}
function updateAutoprioFromDate(d){if(!d)return;const diff=Math.ceil((new Date(d)-new Date())/(1000*60*60*24));const hint=document.getElementById('pqr-due-hint');if(diff<=0){hint.textContent='⚠ Overdue → STAT';hint.style.color='var(--red)';document.querySelector('input[value="STAT"]').checked=true;}else if(diff<=3){hint.textContent='⚠ Due in '+diff+' day(s) → Urgent';hint.style.color='var(--orange)';document.querySelector('input[value="Urgent"]').checked=true;}else{hint.textContent='📅 Due in '+diff+' days → Routine';hint.style.color='var(--green)';document.querySelector('input[value="Routine"]').checked=true;}}
async function sendLabTask(){const sendBtn=document.querySelector('[data-action="sendLabTask"]');const run=async()=>{const patient=v('pqr-patient'),labId=v('pqr-lab'),desc=v('pqr-desc'),dueDate=v('pqr-due-date');const priority=document.querySelector('input[name="pqr-prio"]:checked')?.value||'Routine';if(!patient||!labId||!dueDate){AppDialog.alert('Fill all required fields.');return;}const p=LS.get('pat_'+patient);const labs=LS.keys('lab_'+currentDoc.docId+'_').map(k=>LS.get(k)).filter(Boolean);const lab=labs.find(l=>l.labId===labId);const tokens=LS.get('pat_tokens_'+currentDoc.docId)||[];tokens.push({taskId:'TK-'+Date.now().toString(36),mrn:patient,patName:p?.name||'',labId,labName:lab?.name||'',desc,priority,dueDate,docId:currentDoc.docId,docName:currentDoc.name,createdAt:Date.now(),status:'Pending Upload',used:false});LS.set('pat_tokens_'+currentDoc.docId,tokens);const ok=await pushToServer({['pat_tokens_'+currentDoc.docId]:tokens});flash(ok?'Task sent to lab ✓':'⚠️ Task saved locally — the lab will receive it when the server connection returns');renderLabTaskQueue();};if(window.Busy)Busy.btn(sendBtn,run);else run();}
function renderLabTaskQueue(){const tokens=(LS.get('pat_tokens_'+currentDoc.docId)||[]).filter(t=>!t.used&&t.status!=='Cancelled');const el=document.getElementById('lab-task-queue');if(!el)return;if(!tokens.length){el.innerHTML='<div class="empty-card">No active tasks.</div>';return;}tokens.sort((a,b)=>new Date(a.dueDate)-new Date(b.dueDate));el.innerHTML=tokens.map(t=>{const now=new Date();const due=new Date(t.dueDate);const diff=Math.ceil((due-now)/(1000*60*60*24));let urgency='',borderCol='';if(diff<0){urgency='🔴 Overdue!';borderCol='var(--red)';}else if(diff===0){urgency='🔴 Due today';borderCol='var(--red)';}else if(diff===1){urgency='⚠ Due tomorrow';borderCol='var(--orange)';}else if(diff<=3){urgency='⚠ Due in '+diff+' days';borderCol='var(--orange)';}else{urgency='📅 Due '+t.dueDate;borderCol='';}const prioCol={STAT:'var(--red)',Urgent:'var(--orange)',Routine:'var(--green)'}[t.priority]||'var(--text-dim)';return `<div class="${t.priority==='STAT'?'iv-4572e64f':t.priority==='Urgent'?'iv-fa60bdcd':t.priority==='Routine'?'iv-d5a4f7ab':'iv-72d875fd'}"><div class="iv-b17039df"><span class="${borderCol===''?'iv-eed0f8fb':borderCol==='var(--red)'?'iv-2cf51c55':'iv-5cfeb328'}">${urgency}</span><span class="badge ${t.priority==='STAT'?'iv-547f66e5':t.priority==='Urgent'?'iv-0506a774':t.priority==='Routine'?'iv-334d79a8':'iv-020330ce'}">${t.priority}</span></div><div class="iv-de9eb4b1">${esc(t.desc)}</div><div class="iv-7491483f">Patient: ${esc(t.patName)} · Lab: ${esc(t.labName)}</div></div>`;}).join('');}

// ── Data & Backup ──
async function exportAllData(){const data=await SecureStore.exportAll();const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='VELTRUVIA_Backup_'+new Date().toISOString().slice(0,10)+'.json';a.click();flash('Backup downloaded');}
function importBackup(input){const file=input.files[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(reader.result);let count=0;Object.entries(data).forEach(([k,v])=>{if(k.startsWith('cc_')){localStorage.setItem(k,v);count++;}});const ok=document.getElementById('import-ok');ok.className='msg ok';ok.textContent='Imported '+count+' keys.';ok.style.display='block';refreshAll();}catch(e){const err=document.getElementById('import-err');err.className='msg err';err.textContent='Invalid file: '+e.message;err.style.display='block';}};reader.readAsText(file);}
async function clearAllData(){if(!await AppDialog.confirm('DELETE ALL VELTRUVIA data? This cannot be undone.',{danger:true}))return;for(const k of SecureStore.names())SecureStore.del(k);try{localStorage.removeItem('cc__wrap');}catch{}refreshAll();flash('All data cleared');}
function saveEmailJSConfig(){const cfg={publicKey:v('ejs-pubkey'),serviceId:v('ejs-service'),verifyTemplate:v('ejs-tmpl-verify'),apptTemplate:v('ejs-tmpl-appt')};LS.set('email_config',cfg);flash('Email config saved');}
function testEmailJS(){AppDialog.alert('Test email — configure EmailJS keys first.');}

// ── Broadcast Email (free via Resend / Gmail) ──
async function checkBroadcastEmailStatus(){
  const el=document.getElementById('bc-email-status');if(!el)return;
  try{
    const r=await api('/email/status?verify=1');
    if(r.configured&&r.ok){
      el.innerHTML=`<div class="iv-b87ca324"><span class="iv-b9199e22">✅</span><div><div class="iv-2d137fc8">Server email is live (${r.provider})</div><div class="iv-7491483f">You can send free emails — Resend free tier: 100/day, 3,000/month</div></div></div>`;
    }else{
      el.innerHTML=`<div class="iv-b87ca324"><span class="iv-b9199e22">⚠️</span><div><div class="iv-76d8a805">Email not fully configured</div><div class="iv-7491483f">${r.error||'Set RESEND_API_KEY or GMAIL_USER + GMAIL_APP_PASSWORD on your server.'}</div></div></div>`;
    }
  }catch(e){
    el.innerHTML=`<div class="iv-b87ca324"><span class="iv-b9199e22">❌</span><div><div class="iv-720fb54e">Cannot check email status</div><div class="iv-7491483f">${e.message}</div></div></div>`;
  }
}
async function loadBroadcastContacts(){
  const filter=document.getElementById('bc-to').value;
  const listEl=document.getElementById('bc-contacts-list');
  const countEl=document.getElementById('bc-contacts-count');
  listEl.innerHTML='<div class="iv-3d044166">Loading contacts...</div>';
  countEl.textContent='';
  try{
    const r=await api('/email/contacts?filter='+filter);
    if(!r.contacts||r.contacts.length===0){
      listEl.innerHTML='<div class="iv-3d044166">No contacts with email addresses found.</div>';
      return;
    }
    const doctors=r.contacts.filter(c=>c.type==='doctor');
    const patients=r.contacts.filter(c=>c.type==='patient');
    let html='';
    if(doctors.length){
      html+=`<div class="iv-92d93d68">👨‍⚕️ Doctors (${doctors.length})</div>`;
      html+=doctors.map(c=>`<div class="iv-b5fb023e"><span class="iv-47d1ede4">DOC</span><span class="iv-02a2d333">${esc(c.name)}</span><span class="iv-20e571db">${esc(c.email)}</span></div>`).join('');
    }
    if(patients.length){
      html+=`<div class="iv-b1d7a99c">🤒 Patients (${patients.length})</div>`;
      html+=patients.map(c=>`<div class="iv-b5fb023e"><span class="iv-790b818d">PAT</span><span class="iv-02a2d333">${esc(c.name)}</span><span class="iv-f5fefab0">${esc(c.mrn||'')}</span><span class="iv-20e571db">${esc(c.email)}</span></div>`).join('');
    }
    listEl.innerHTML=html;
    countEl.textContent=`Total: ${r.count} recipient(s) with email addresses`;
  }catch(e){
    listEl.innerHTML=`<div class="iv-6d7ec3ce">Error: ${esc(e.message)}</div>`;
  }
}
async function sendBroadcastEmail(){
  const to=document.getElementById('bc-to').value;
  const subject=v('bc-subject');
  const body=v('bc-body');
  const msgEl=document.getElementById('bc-msg');
  const resultEl=document.getElementById('bc-result');
  if(!subject){msgEl.className='msg err';msgEl.textContent='Enter a subject line.';msgEl.style.display='block';return;}
  if(!body){msgEl.className='msg err';msgEl.textContent='Enter a message body.';msgEl.style.display='block';return;}
  const btn=document.getElementById('bc-send-btn');
  btn.disabled=true;btn.textContent='⏳ Sending...';
  msgEl.style.display='none';resultEl.innerHTML='';
  try{
    const r=await api('/email/broadcast',{method:'POST',body:JSON.stringify({to,subject,text:body})});
    msgEl.className='msg ok';msgEl.textContent=r.message;msgEl.style.display='block';
    let resultHtml=`<div class="card"><div class="card-title iv-da12f285">📊 Send Results</div>`;
    resultHtml+=`<div class="iv-fc63ae72">`;
    resultHtml+=`<div class="iv-4e5f69f6"><div class="iv-d00e8ca3">${r.sent||0}</div><div class="iv-7491483f">Sent</div></div>`;
    resultHtml+=`<div class="iv-5e027f15"><div class="iv-8967fe5e">${r.failed||0}</div><div class="iv-7491483f">Failed</div></div>`;
    resultHtml+=`<div class="iv-fbca0971"><div class="iv-f9f0b028">${r.total||0}</div><div class="iv-7491483f">Total</div></div>`;
    resultHtml+=`</div>`;
    if(r.errors&&r.errors.length){
      resultHtml+=`<div class="iv-2c62d20d">Failed recipients:</div>`;
      r.errors.forEach(e=>{resultHtml+=`<div class="iv-0fa1d200">${esc(e.email)}: ${esc(e.error)}</div>`;});
    }
    resultHtml+=`</div>`;
    resultEl.innerHTML=resultHtml;
  }catch(e){
    msgEl.className='msg err';msgEl.textContent='Error: '+e.message;msgEl.style.display='block';
  }finally{
    btn.disabled=false;btn.textContent='📧 Send Email to All';
  }
}
function previewBroadcast(){
  const body=v('bc-body');
  if(!body){AppDialog.alert('Write a message first.');return;}
  const preview=body.replace(/\{name\}/gi,'John Doe');
  const win=window.open('','_blank','width=600,height=500');
  win.document.write(`<html><head><title>Email Preview</title><style>body{font-family:system-ui,sans-serif;max-width:520px;margin:40px auto;padding:24px;}</style></head><body><h2 class="iv-1c295027">VELTRUVIA</h2><p>Hello John Doe,</p><div class="iv-ce6cbd5b">${preview}</div><hr class="iv-1a09903d"><p class="iv-9815e6df">This message was sent via VELTRUVIA Neuro-Oncology EMR.</p></body></html>`);
}
function refreshStorageInfo(){let total=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('cc_'))total+=localStorage.getItem(k).length;}const pct=Math.min(100,Math.round(total/5242880*100));document.getElementById('storage-pct').textContent=pct+'%';document.getElementById('storage-bar').style.width=pct+'%';if(pct>80)document.getElementById('storage-bar').style.background='var(--orange)';}
async function openPatientSearch(){
  const pal=document.getElementById('search-palette');
  const q=document.getElementById('palette-q');
  q.value='';renderPaletteResults();
  pal.classList.add('open');
  setTimeout(()=>q.focus(),50);
}
function closePatientSearch(){document.getElementById('search-palette').classList.remove('open');}
function renderPaletteResults(){
  const q=(document.getElementById('palette-q').value||'').toLowerCase().trim();
  const box=document.getElementById('palette-results');
  const pats=getMyPatients()
    .filter(p=>!q||p.name?.toLowerCase().includes(q)||p.mrn?.toLowerCase().includes(q))
    .slice(0,12);
  if(!pats.length){box.innerHTML='<div class="empty-card">No matching patients. Type a name or MRN.</div>';return}
  box.innerHTML=pats.map(p=>`
    <div class="patient-row iv-fdf20b9a" role="option" tabindex="0" data-mrn="${escAttr(p.mrn)}">
      <div class="avatar" aria-hidden="true">${esc((p.name||'?').charAt(0).toUpperCase())}</div>
      <div class="iv-97445a8d"><div class="pat-name">${esc(p.name||'Unnamed')}</div><div class="pat-mrn">${esc(p.mrn||'')}</div></div>
      ${p.diag?`<span class="badge badge-blue">${esc(p.diag)}</span>`:''}
    </div>`).join('');
  box.querySelectorAll('.patient-row').forEach(row=>{
    row.addEventListener('click',()=>{closePatientSearch();openRecord(row.dataset.mrn);});
    row.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();closePatientSearch();openRecord(row.dataset.mrn);}});
  });
}
document.addEventListener('keydown',e=>{
  const pal=document.getElementById('search-palette');
  if(pal&&pal.classList.contains('open')){
    if(e.key==='Escape'){e.preventDefault();closePatientSearch();}
    if(e.key==='Enter'){const first=pal.querySelector('.patient-row');if(first){e.preventDefault();closePatientSearch();openRecord(first.dataset.mrn);}}
  }
});
document.getElementById('search-palette').addEventListener('mousedown',e=>{if(e.target.id==='search-palette')closePatientSearch();});

// ── Key shortcut ──
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();openPatientSearch();}});

// ── Mobile nav ──
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('.nav-item'))document.body.classList.remove('nav-open');});

// ── v2.1 TRENDS TAB — sparklines from /api/x/trends ──
let _trendsData=null;
async function loadTrendsTab(mrn){
  const body=document.getElementById('r-trends-body');if(!body)return;
  body.textContent='Loading trends…';
  try{
    const [v,l]=await Promise.all([api('/x/trends/vitals/'+mrn),api('/x/trends/labs/'+mrn)]);
    _trendsData={v:v||{},l:l||{}};
    body.innerHTML=renderTrends(mrn);
  }catch(e){body.innerHTML='<div class="empty-card">Trends unavailable offline.</div>';}
}
function _sparkSVG(vals,w,h,color){
  if(!vals||vals.length<2)return '';
  const min=Math.min(...vals),max=Math.max(...vals),span=(max-min)||1;
  const pts=vals.map((v,i)=>[(i/(vals.length-1))*(w-6)+3,(h-4)-((v-min)/span)*(h-8)+2]);
  const line=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  const last=pts[pts.length-1];
  const first=pts[0];
  return `<svg width="${w}" height="${h}" class="iv-16956e84"><path d="${line}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="2.6" fill="${color}"/><circle cx="${first[0]}" cy="${first[1]}" r="2" fill="${color}" opacity=".45"/></svg>`;
}
function renderTrends(mrn){
  const P=(_trendsData&&_trendsData.v&&_trendsData.v.points)||[];
  const S=(_trendsData&&_trendsData.l&&_trendsData.l.series)||{};
  const series=[
    {key:'sys',label:'Systolic BP',unit:'mmHg',color:'#60a5fa',vals:P.map(p=>p.sys).filter(v=>v!=null)},
    {key:'dia',label:'Diastolic BP',unit:'mmHg',color:'#38bdf8',vals:P.map(p=>p.dia).filter(v=>v!=null)},
    {key:'pulse',label:'Pulse',unit:'bpm',color:'#f472b6',vals:P.map(p=>p.pulse).filter(v=>v!=null)},
    {key:'spo2',label:'SpO₂',unit:'%',color:'#34d399',vals:P.map(p=>p.spo2).filter(v=>v!=null)},
    {key:'temp',label:'Temperature',unit:'°C',color:'#fbbf24',vals:P.map(p=>p.temp).filter(v=>v!=null)},
    {key:'weight',label:'Weight',unit:'kg',color:'#a78bfa',vals:P.map(p=>p.weight).filter(v=>v!=null)},
    {key:'glucose',label:'Glucose',unit:'mg/dL',color:'#fb923c',vals:P.map(p=>p.glucose).filter(v=>v!=null)},
  ];
  const vCards=series.map(s=>{
    const vals=s.vals.slice(-30);
    const latest=vals[vals.length-1],prev=vals[vals.length-2];
    const arrow=latest>prev?'▲':latest<prev?'▼':'—';
    const ac=latest>prev?'var(--red)':latest<prev?'var(--green)':'var(--text-dim)';
    return `<div class="iv-1a86190b">
      <div class="iv-93d2cd8b">${s.label}</div>
      <div class="iv-4192e72c"><strong class="iv-80b2b8b5">${latest!=null?latest:'—'}</strong><span class="iv-aad60bd8">${s.unit}</span><span class="${latest>prev?'iv-adbd53f5':latest<prev?'iv-b05a1526':'iv-24cde714'}">${arrow}</span></div>
      ${_sparkSVG(vals,150,34,s.color)}
      <div class="iv-2917b4fb">${vals.length} reading${vals.length===1?'':'s'} · last: ${P.filter(p=>p[s.key]!=null).slice(-1)[0]?.date||''}</div>
    </div>`;}).join('');
  const labKeys=Object.keys(S).slice(0,8);
  const lCards=labKeys.map(k=>{
    const pts=(S[k]||[]).slice(-30);
    const vals=pts.map(p=>p.value);
    return `<div class="iv-1a86190b">
      <div class="iv-93d2cd8b">🧪 ${esc(k)}</div>
      <div class="iv-4192e72c"><strong class="iv-25fa8d5c">${vals[vals.length-1]??'—'}</strong></div>
      ${_sparkSVG(vals,150,34,'#2dd4bf')}
      <div class="iv-2917b4fb">${pts.length} result${pts.length===1?'':'s'}</div>
    </div>`;}).join('');
  if(!vCards.replace(/[\s\n]/g,'')&&!lCards)return '<div class="empty-card">No trend data yet — vitals come from daily logs, labs from results.</div>';
  const sec=(t,h)=>h?`<div class="iv-87c136df"><div class="iv-460c1dda">${t}</div><div class="iv-6002dd78">${h}</div></div>`:'';
  return sec('Vitals',vCards)+sec('Lab results',lCards);
}

// ── v2.1 PRINT / PDF — prescription, invoice, day-sheet ──
// Renders the document in the in-app viewer (iframe overlay) and opens the
// print / Save-as-PDF dialog from there. A window.open popup used to be
// denied by the Electron shells and forwarded to the system browser.
function _printDoc(title,innerCss,innerHtml){
  if(!window._vxReportOverlay){return;}
  _vxReportOverlay(title,`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    body{font-family:'Segoe UI',system-ui,sans-serif;color:#111;margin:32px;max-width:720px;}
    h1{font-size:20px;margin:0 0 2px;}h2{font-size:15px;margin:18px 0 6px;border-bottom:1.5px solid #222;padding-bottom:4px;}
    .hdr{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #0f4c81;padding-bottom:10px;margin-bottom:16px;}
    .brand{font-size:22px;font-weight:800;color:#0f4c81;letter-spacing:-.5px;}
    .muted{color:#666;font-size:11px;}
    table{width:100%;border-collapse:collapse;margin:8px 0;font-size:13px;}
    th{text-align:left;background:#f0f4f8;padding:6px 8px;border:1px solid #d8dee6;font-size:11px;text-transform:uppercase;letter-spacing:.5px;}
    td{padding:6px 8px;border:1px solid #d8dee6;} .tot{font-weight:700;}
    .sig{margin-top:48px;display:flex;justify-content:space-between;} .sig div{border-top:1px solid #333;padding-top:4px;font-size:12px;width:200px;text-align:center;}
    @media print{.noprint{display:none}} ${innerCss||''}
  </style></head><body>${innerHtml}</body></html>`,{autoPrint:true});
}
function printPrescription(rxId){
  api('/rx/'+rxId).then(rx=>{
    if(!rx||rx.error){AppDialog.alert('Could not load prescription.');return;}
    const r=rx.prescription||rx;
    const meds=(r.medications||r.drugs||[]);
    _printDoc('Prescription '+rxId,`
      <table>
    <thead><tr><th>Medication</th><th>Dose</th><th>Route</th><th>Frequency</th><th>Duration</th></tr></thead>
    <tbody>${meds.map(m=>`<tr><td><strong>${esc(m.name||'')}</strong></td><td>${esc(m.dose||'')}</td><td>${esc(m.route||'oral')}</td><td>${esc(m.frequency||m.schedule||'')}</td><td>${esc(m.duration||'')}</td></tr>`).join('')}</tbody></table>`,
    `<div class="hdr"><div><div class="brand">VELTRUVIA</div><div class="muted">Clinic Management System</div></div><div class="iv-c1e1fa4a"><strong>Rx #${esc(String(rxId).slice(0,10))}</strong><br>Date: ${new Date().toLocaleDateString()}</div></div>
     <h1>Prescription</h1>
     <p class="iv-433de30b"><strong>Patient:</strong> ${esc(r.patientName||'')} (MRN ${esc(r.patientMrn||'')}) &nbsp;·&nbsp; <strong>Prescriber:</strong> ${esc(r.doctorName||r.prescriber||'')}</p>
     <h2>Medications</h2>
     ${meds.length?'':'<p class="iv-b45c53c4">No medication rows in this record.</p>'}
     ${r.notes?`<h2>Notes</h2><p>${esc(r.notes)}</p>`:''}
     <div class="sig"><div>Prescriber signature</div><div>Date</div></div>`);
  }).catch(()=>AppDialog.alert('Could not load prescription.'));
}
function printInvoice(invId){
  api('/billing/invoices/'+invId).then(r=>{
    const inv=(r&&(r.invoice||r))||{};
    const lines=(inv.items||inv.lines||[]);
    const subtotal=(inv.subtotal??lines.reduce((s,l)=>s+(Number(l.total||l.amount||l.price)||0),0));
    const tax=(inv.tax||0);
    const discount=(inv.discount||0);
    const total=(inv.total??(subtotal+tax-discount));
    const paid=(inv.amount_paid||0);
    const balance=(inv.balance_due??(total-paid));
    const fmt=n=>Number(n||0).toFixed(2);
    _printDoc('Invoice '+invId,`
      .inv-box{border:1px solid #d8dee6;padding:12px;border-radius:8px;margin:12px 0;background:#f8fafc;}
      .inv-row{display:flex;justify-content:space-between;padding:4px 0;font-size:13px;}
      .inv-tot{font-weight:700;border-top:1.5px solid #222;padding-top:6px;margin-top:6px;font-size:14px;}
    `,
    `<div class="hdr"><div><div class="brand">VELTRUVIA CLINIC</div><div class="muted">Neuro-Oncology EMR · Billing Department</div></div><div class="iv-c1e1fa4a"><strong>INVOICE</strong><br>${esc(inv.invoice_number||String(invId).slice(0,10))}<br>Date: ${(inv.created_at||new Date().toISOString()).slice(0,10)}<br>${inv.due_date?'Due: '+esc(inv.due_date):''}</div></div>
     <div class="inv-box">
       <div class="inv-row"><span><strong>Patient MRN:</strong> ${esc(inv.patient_mrn||'—')}</span><span><strong>Status:</strong> ${esc((inv.status||'draft').toUpperCase())}</span></div>
       ${inv.notes?`<div class="inv-row"><span><strong>Notes:</strong> ${esc(inv.notes)}</span></div>`:''}
     </div>
     <h2>Line Items</h2>
     <table><thead><tr><th>Description</th><th>Code</th><th class="iv-91a87015">Qty</th><th class="iv-54c2afb7">Unit Price</th><th class="iv-54c2afb7">Total</th></tr></thead>
     <tbody>${lines.map(l=>`<tr>
       <td>${esc(l.description||'Item')}</td>
       <td class="iv-1852e8f8">${esc(l.cpt_code||l.icd10_code||l.hcpcs_code||'—')}</td>
       <td class="iv-91a87015">${esc(String(l.quantity||1))}</td>
       <td class="iv-54c2afb7">$${fmt(l.unit_price)}</td>
       <td class="iv-54c2afb7">$${fmt(l.total)}</td>
     </tr>`).join('')||'<tr><td colspan="5">No line items stored.</td></tr>'}</tbody></table>
     <div class="iv-e2256a6c">
       <div class="inv-row"><span>Subtotal</span><span>$${fmt(subtotal)}</span></div>
       ${tax?`<div class="inv-row"><span>Tax</span><span>$${fmt(tax)}</span></div>`:''}
       ${discount?`<div class="inv-row"><span>Discount</span><span>-$${fmt(discount)}</span></div>`:''}
       <div class="inv-row inv-tot"><span>Total</span><span>$${fmt(total)}</span></div>
       ${paid?`<div class="inv-row"><span>Amount paid</span><span>$${fmt(paid)}</span></div>`:''}
       <div class="inv-row inv-tot"><span>Balance due</span><span>$${fmt(balance)}</span></div>
     </div>
     <div class="sig"><div>Authorized signature</div><div>Date</div></div>
     <p class="muted iv-c6258f97">Thank you for your payment. Please remit within 30 days.</p>`);
  }).catch(()=>AppDialog.alert('Could not load invoice.'));
}
function printDaySheet(mrn){
  const P=(window._trendsData&&_trendsData.v&&_trendsData.v.points)||[];
  const name=(document.getElementById('r-name')||{}).value||'';
  const dx=(document.getElementById('r-dx')||{}).value||(document.getElementById('r-diagnosis')||{}).value||'';
  const meds=(LS.get('meds_'+mrn)||[]).slice(0,10);
  const appts=(LS.get('appts_'+mrn)||[]).slice(-5);
  _printDoc('Day sheet '+mrn,'',
  `<div class="hdr"><div><div class="brand">VELTRUVIA</div><div class="muted">Day Sheet — ${new Date().toLocaleDateString()}</div></div><div class="iv-c1e1fa4a">MRN: <strong>${esc(mrn)}</strong></div></div>
   <h1>Day Sheet</h1><p><strong>Patient:</strong> ${esc(name)}<br><strong>Diagnosis:</strong> ${esc(dx)}</p>
   <h2>Recent vitals</h2><table><thead><tr><th>Date</th><th>BP</th><th>Pulse</th><th>SpO₂</th><th>Temp</th><th>Weight</th></tr></thead>
   <tbody>${P.slice(-8).reverse().map(p=>`<tr><td>${esc(p.date||'')}</td><td>${p.bp?esc(p.bp):'—'}</td><td>${p.pulse??'—'}</td><td>${p.spo2??'—'}</td><td>${p.temp??'—'}</td><td>${p.weight??'—'}</td></tr>`).join('')||'<tr><td colspan="6">No vitals recorded.</td></tr>'}</tbody></table>
   ${meds.length?`<h2>Active medications</h2><ul class="iv-5e0faad2">${meds.map(m=>`<li>${esc(m.name||'')} ${esc(m.dose||'')}</li>`).join('')}</ul>`:''}
   ${appts.length?`<h2>Appointments</h2><ul class="iv-5e0faad2">${appts.map(a=>`<li>${esc(a.date)} ${esc(a.time||'')} — ${esc(a.type||'')}</li>`).join('')}</ul>`:''}
   <div class="sig"><div>Clinician signature</div><div>Date</div></div>`);
}

// v2.1: MRN-based print helpers (buttons pass the live selected MRN)
async function printLatestInvoice(mrn){
  mrn=String(mrn||'').toUpperCase();
  try{
    const r=await api('/billing/invoices');
    const list=((r&&(r.invoices||r))||[]).filter(i=>String(i.patientMrn||i.mrn||'').toUpperCase()===mrn);
    if(!list.length){AppDialog.alert('No invoices found for '+mrn);return;}
    const latest=list.sort((a,b)=>String(b.date||b.createdAt||'').localeCompare(String(a.date||a.createdAt||'')))[0];
    printInvoice(latest.id||latest.invoiceId);
  }catch(e){AppDialog.alert('Could not load invoices.');}
}
async function printLatestRx(mrn){
  mrn=String(mrn||'').toUpperCase();
  try{
    const r=await api('/rx/patient/'+mrn);
    const list=((r&&(r.prescriptions||r))||[]);
    if(!list.length){AppDialog.alert('No prescriptions found for '+mrn);return;}
    const latest=list.sort((a,b)=>String(b.createdAt||b.date||'').localeCompare(String(a.createdAt||a.date||'')))[0];
    printPrescription(latest.id);
  }catch(e){AppDialog.alert('Could not load prescriptions.');}
}

// ── v2.2 ATTACHMENTS UI — /api/x/attachments (streamed, integrity-checked) ──
async function rAttUpload(){
  if(!selectedMRN)return AppDialog.alert('Open a patient record first.');
  const inp=document.getElementById('r-att-file');
  const file=inp.files[0];if(!file)return;
  if(file.size>10*1024*1024)return AppDialog.alert('File too large (max 10 MB).');
  try{
    // api() sends JSON — attachments need the raw bytes, so use fetch directly.
    const res=await fetch('/api/x/attachments/'+encodeURIComponent(selectedMRN),{
      method:'POST',credentials:'include',
      headers:{'x-filename':file.name,'x-kind':'document','Content-Type':'application/octet-stream'},
      body:file,
    });
    const j=await res.json();
    if(!res.ok)throw new Error(j.error||('HTTP '+res.status));
    inp.value='';
    flash('Attachment uploaded ✓');
    rAttLoad();
  }catch(e){AppDialog.alert('Upload failed: '+e.message);}
}
async function rAttLoad(){
  const el=document.getElementById('r-att-list');if(!el)return;
  if(!selectedMRN){el.innerHTML='';return;}
  try{
    const r=await api('/x/attachments/'+selectedMRN);
    const list=(r&&r.attachments)||[];
    if(!list.length){el.innerHTML='<div class="empty-card iv-0466783d">No attachments yet. Upload X-rays, lab PDFs or photos.</div>';return;}
    el.innerHTML=list.map(a=>{
      const ext=(a.ext||'').toLowerCase();
      const icon={'.pdf':'📕','.png':'🖼','.jpg':'🖼','.jpeg':'🖼','.gif':'🖼','.webp':'🖼','.bmp':'🖼','.txt':'📄','.csv':'📄','.json':'📄','.xml':'📄','.hl7':'📄'}[ext]||'📎';
      const previewable=['.png','.jpg','.jpeg','.gif','.webp','.bmp'].includes(ext);
      const thumb=previewable
        ?`<img src="/api/x/attachments/${selectedMRN}/${a.id}" data-action="rAttOpen:${a.id}" class="iv-cf7ae74d">`
        :`<div data-action="rAttOpen:${a.id}" class="iv-0ca2e983">${icon}</div>`;
      return `<div class="iv-09b1b627">
        <div class="iv-5a5e368d">${thumb}
          <div class="iv-19fb48c1"><div title="${escAttr(a.filename)}" class="iv-0d97b467">${esc(a.filename)}</div>
          <div class="iv-7ca96e2d">${Math.round((a.bytes||0)/1024)} KB · ${(a.uploadedAt||'').slice(0,10)}</div></div>
        </div></div>`;
    }).join('');
  }catch(e){el.innerHTML='<div class="empty-card iv-0466783d">Attachments unavailable offline.</div>';}
}
function rAttOpen(id){
  window.open('/api/x/attachments/'+encodeURIComponent(selectedMRN)+'/'+id,'_blank');
}
// Patch record init to also load attachments.
// rDocsLoad is defined in index-3-reports.js which loads AFTER this file —
// defer the wrap to a timeout so the binding exists (a top-level const
// read here would throw ReferenceError and abort this script's tail).
setTimeout(function(){
  if(typeof window.rDocsLoad==='function'){
    const _rDocsLoad=window.rDocsLoad;
    window.rDocsLoad=function(){_rDocsLoad();rAttLoad();};
  }
},0);

// ═══════════════════════════════════════════════════════════════
// DECISION SUPPORT — computed RECIST / TNM / WHO CNS 2021 / MMSE
// ═══════════════════════════════════════════════════════════════
// These mirror the server module (src/clinical/scoring.js) so the panel
// works offline; the server endpoints stay authoritative for anything
// that leaves the record (co-signature, alert persistence).
// Rule: show the working, never invent a category.

function rDssNum(id){const el=document.getElementById(id);if(!el)return null;const n=parseFloat(el.value);return Number.isFinite(n)?n:null;}
function rDssGrade(raw){if(raw==null)return null;const s=String(raw).toLowerCase();const m=s.match(/\b(iv|iii|ii|i)\b/);if(m)return{i:1,ii:2,iii:3,iv:4}[m[1]];const n=parseFloat(raw);return Number.isFinite(n)?n:null;}

function rDssRecist(){
  const current=rDssNum('r-target');
  const p=LS.get('pat_'+selectedMRN)||{};
  const baseline=(p.recistBaseline!=null)?Number(p.recistBaseline):null;
  const prior=Array.isArray(p.recistHistory)?p.recistHistory.map(x=>Number(x.sum)).filter(Number.isFinite):[];
  const newLesions=(document.getElementById('r-newlesions')||{}).value==='Present';
  if(current==null||current<0)return{code:'NE',label:'Not evaluable',colour:'var(--text-dim)',reason:'Enter the current sum of target-lesion diameters.',mismatch:null};
  if(baseline==null||!(baseline>0))return{code:'NE',label:'No baseline',colour:'var(--text-dim)',reason:'No baseline sum recorded yet — set one from the current measurement to start RECIST tracking.',mismatch:null,needsBaseline:true};
  const nadir=Math.min(baseline,current,...(prior.length?prior:[baseline]));
  const pctB=((current-baseline)/baseline)*100;
  const pctN=((current-nadir)/nadir)*100;
  const r1=n=>Math.round(n*10)/10;
  const base={pctB:r1(pctB),pctN:r1(pctN),nadir};
  const formCat=((document.getElementById('r-recist')||{}).value||'').slice(0,2).trim();
  const check=(code,label,colour,reason)=>{
    const mismatch=(formCat&&formCat!==code)?formCat:null;
    return Object.assign(base,{code,label,colour,reason,mismatch});
  };
  if(newLesions)return check('PD','Progressive disease','var(--red)','A new lesion is progressive disease by definition.');
  if(current===0)return check('CR','Complete response','var(--green)','Sum of diameters 0 with no new lesions.');
  if(pctN>=20&&(current-nadir)>=5)return check('PD','Progressive disease','var(--red)','Sum rose '+r1(pctN)+'% from nadir ('+nadir+' → '+current+' mm).');
  if(pctB<=-30)return check('PR','Partial response','var(--blue)','Sum fell '+r1(Math.abs(pctB))+'% from baseline.');
  if(pctN>=20)return check('SD','Stable disease','var(--cyan)','Sum rose '+r1(pctN)+'% but by less than the 5 mm floor — not PD.');
  return check('SD','Stable disease','var(--cyan)','Sum is '+r1(Math.abs(pctB))+'% '+(pctB<=0?'below':'above')+' baseline.');
}

function rDssWho(){
  const val=id=>((document.getElementById(id)||{}).value||'').toLowerCase();
  const idh=val('r-idh1'),cod=val('r-cod'),atrx=val('r-atrx'),h3=val('r-h3k27m'),tert=val('r-tert'),egfr=val('r-egfrmol'),braf=val('r-braf'),cdkn=val('r-cdkn');
  const grade=rDssGrade((document.getElementById('r-who')||{}).value);
  const idhMut=/mutant/.test(idh)&&!/wild/.test(idh),idhWt=/wild/.test(idh);
  const coDel=/co-?del/.test(cod),coInt=/intact/.test(cod),atrxLost=/lost/.test(atrx);
  const note='Suggested only — confirmed by neuro-pathology and signed by the clinician.';
  if(/mutant/.test(h3))return{dx:'Diffuse midline glioma, H3 K27-altered',grade:4,conf:'high',missing:[],notes:[note,'H3 K27-altered diffuse midline glioma is grade 4 by definition.']};
  if(idhMut&&coDel)return{dx:'Oligodendroglioma, IDH-mutant and 1p/19q-codeleted',grade:(grade===2||grade===3)?grade:null,conf:'high',missing:[],notes:[note,(grade===2||grade===3)?'Grade '+grade+' taken from the entered WHO grade.':'Grade 2 vs 3 needs mitotic count / microvascular proliferation.']};
  if(idhMut&&(coInt||atrxLost))return{dx:'Astrocytoma, IDH-mutant',grade:(grade===4||/homozygous/.test(cdkn))?4:(grade===3?3:(grade===2?2:null)),conf:'high',missing:[],notes:[note,/homozygous/.test(cdkn)?'CDKN2A/B homozygous deletion upgrades to grade 4.':'Grade 4 needs necrosis, microvascular proliferation or CDKN2A/B homozygous deletion.']};
  if(idhWt&&(/mutant/.test(tert)||(/amplified/.test(egfr)&&!/not/.test(egfr))))return{dx:'Glioblastoma, IDH-wildtype',grade:4,conf:'high',missing:[],notes:[note,'IDH-wildtype with TERT promoter mutation or EGFR amplification is glioblastoma, grade 4, even without necrosis.']};
  if(idhWt&&/mutant/.test(braf))return{dx:'Diffuse glioma, IDH-wildtype with BRAF V600E — consider circumscribed astrocytic/glioneuronal tumour',grade:grade||null,conf:'medium',missing:['Histology review'],notes:[note,'BRAF V600E in an IDH-wildtype tumour should prompt review for PXA, ganglioglioma or pilocytic astrocytoma.']};
  if(idhWt)return{dx:null,grade:grade||null,conf:'low',missing:['TERT promoter','EGFR amplification','+7 / −10'],notes:[note,'IDH-wildtype glioma needs those markers before it can be called "astrocytoma, IDH-wildtype".']};
  return{dx:null,grade:grade||null,conf:'low',missing:['IDH1/2','1p/19q','H3 K27M'],notes:[note,'Not enough molecular results to suggest an integrated diagnosis.']};
}

function rDssMmse(){
  const p=LS.get('pat_'+selectedMRN)||{};
  const hist=(p.mmseHistory||[]).filter(x=>Number.isFinite(Number(x.score))).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const cur=rDssNum('r-mmse');
  if(cur!=null&&(!hist.length||hist[hist.length-1].score!==cur))hist.push({date:new Date().toISOString().slice(0,10),score:cur});
  if(hist.length<2)return{text:'One score — a trend needs at least two dated assessments.',flag:'none'};
  const prev=hist[hist.length-2],last=hist[hist.length-1],delta=last.score-prev.score;
  if(delta<=-3)return{text:'Fell '+Math.abs(delta)+' points since '+prev.date+' (28→'+last.score+') — meets the ≥3-point decline threshold.',flag:'decline'};
  if(delta>=3)return{text:'Rose '+delta+' points since '+prev.date+'.',flag:'improved'};
  return{text:'Change of '+delta+' points since '+prev.date+' — within the 3-point meaningful-change threshold.',flag:'stable'};
}

function rDssCompute(){
  const el=document.getElementById('r-dss');if(!el)return;
  const r=rDssRecist(),w=rDssWho(),m=rDssMmse();
  const row=(k,val,col,sub)=>'<div class="iv-ed176295"><div class="iv-83c30439">'+k+'</div><div><div class="iv-5113cf3d">'+esc(val)+'</div>'+(sub?'<div class="iv-bdefcb89">'+esc(sub)+'</div>':'')+'</div></div>';
  let h='';
  h+=row('RECIST 1.1',r.label,r.colour,r.reason+(r.pctB!=null?' (baseline '+r.pctB+'%, nadir '+r.pctN+'%)':''));
  if(r.mismatch)h+='<div class="iv-19a3cfd3">⚠ The form says '+esc(r.mismatch)+' but the measurements compute to '+esc(r.code)+'.</div>';
  if(r.needsBaseline)h+='<button class="btn btn-ghost btn-sm iv-fe7b4979" data-action="rDssSetBaseline">Set current as baseline</button>';
  h+=row('TNM',(w&&false)||'Not applicable','var(--text-muted)','AJCC TNM does not stage CNS tumours — use WHO grade plus the molecular diagnosis.');
  h+=row('WHO CNS 2021',w.dx||('Awaiting: '+w.missing.join(', ')),w.dx?(w.grade?'var(--green)':'var(--cyan)'):'var(--orange)',(w.grade?'Grade '+w.grade+'. ':'')+w.notes.join(' '));
  h+=row('MMSE trend',m.flag==='decline'?'Decline':m.flag==='improved'?'Improved':m.flag==='stable'?'Stable':'Not enough data',m.flag==='decline'?'var(--red)':m.flag==='improved'?'var(--green)':'var(--text-muted)',m.text);
  el.innerHTML=h;
}

function rDssSetBaseline(){
  const cur=rDssNum('r-target');if(cur==null||cur<=0){AppDialog.alert('Enter the current sum of target-lesion diameters first.');return;}
  const p=LS.get('pat_'+selectedMRN);if(!p)return;
  p.recistBaseline=cur;p.recistHistory=p.recistHistory||[];
  p.recistHistory.push({date:(v('r-lass')||new Date().toISOString().slice(0,10)),sum:cur});
  LS.set('pat_'+selectedMRN,p);pushToServer({['pat_'+selectedMRN]:p});rDssCompute();flash('RECIST baseline set at '+cur+' mm');
}

function rDssInit(){
  ['r-target','r-tnmt','r-tnmn','r-tnmm','r-newlesions','r-recist','r-mmse','r-idh1','r-cod','r-atrx','r-h3k27m','r-tert','r-egfrmol','r-braf','r-cdkn','r-who'].forEach(id=>{
    const el=document.getElementById(id);
    if(el&&!el._dssWired){el._dssWired=true;el.addEventListener('input',rDssCompute);el.addEventListener('change',rDssCompute);}
  });
  rDssCompute();
}

// ── Alerts shown in the record ─────────────────────────────────
function rDssMetricsFromRecord(p){
  const metrics={};
  const today=new Date().toISOString().slice(0,10);
  const put=(k,date,value)=>{const n=Number(value);if(!Number.isFinite(n))return;(metrics[k]=metrics[k]||[]).push({date:date||today,value:n});};
  put('temperature',today,p.temp);
  put('spo2',today,p.spo2);
  (p.weightHistory||[]).forEach(x=>put('weight',x.date,x.value));
  if(Number.isFinite(Number(p.weight)))put('weight',today,p.weight);
  (p.mmseHistory||[]).forEach(x=>put('mmse',x.date,x.score));
  (p.labs||[]).forEach(l=>{
    const name=String(l.name||'').toUpperCase();
    const val=parseFloat(String(l.value==null?'':l.value).replace(/[^0-9.\-]/g,''));
    if(!Number.isFinite(val))return;
    if(/^(ANC|ABSOLUTE NEUTROPHIL)/.test(name))put('anc',l.date,val);
    else if(/PLATELET/.test(name))put('platelets',l.date,val);
    else if(/^(HGB|HB|HEMOGLOBIN)/.test(name))put('hemoglobin',l.date,val);
    else if(/SEIZURE/.test(name))put('seizures',l.date,val);
  });
  return metrics;
}

async function rAlertEvaluate(mrn){
  const p=LS.get('pat_'+mrn);if(!p)return;
  const metrics=rDssMetricsFromRecord(p);
  if(!Object.keys(metrics).length){rAlertLoad(mrn);return;}
  try{await api('/clinical/alerts/evaluate',{method:'POST',body:JSON.stringify({mrn,metrics})});}catch(e){}
  rAlertLoad(mrn);
}

async function rAlertLoad(mrn){
  const el=document.getElementById('r-dss-alerts');if(!el)return;
  try{
    const r=await api('/clinical/alerts?mrn='+encodeURIComponent(mrn)+'&status=open');
    const list=(r&&r.alerts)||[];
    if(!list.length){el.innerHTML='';return;}
    el.innerHTML=list.map(a=>{
      const col=a.severity==='critical'?'var(--red)':a.severity==='warning'?'var(--orange)':'var(--blue)';
      return '<div class="iv-68b7a1a4"><div class="iv-efef693d">'+esc(a.message)+'<div class="iv-c9df0d4b">'+esc(a.created_at||'')+'</div></div><button class="btn btn-ghost btn-sm iv-11a50812" data-action="rAlertAck:'+a.id+'">Acknowledge</button></div>';
    }).join('');
  }catch(e){el.innerHTML='';}
}

async function rAlertAck(id){
  try{await api('/clinical/alerts/'+id+'/ack',{method:'POST',body:JSON.stringify({status:'acknowledged'})});rAlertLoad(selectedMRN);flash('Alert acknowledged');}catch(e){AppDialog.alert(e.message)}
}

// ═══════════════════════════════════════════════════════════════
// TUMOR BOARD — sessions, frozen case snapshots, consensus
// ═══════════════════════════════════════════════════════════════
async function renderTumorBoard(){
  const el=document.getElementById('r-tb');if(!el)return;
  el.innerHTML='<div class="iv-7491483f">Loading boards…</div>';
  try{
    const r=await api('/tb/sessions?limit=8');
    const sessions=(r&&r.sessions)||[];
    let h='<div class="iv-5c9f90eb"><div class="rt-title iv-6153157a">Scheduled Boards</div><button class="btn btn-primary btn-sm" data-action="tbNewSession">+ New Session</button></div>';
    if(!sessions.length){h+='<div class="empty-card">No tumor board sessions scheduled.</div>';}
    h+=sessions.map(s=>'<div class="info-card iv-6cadac47"><div class="iv-768a9905"><div><b>'+esc(s.title)+'</b><div class="iv-aad60bd8">'+esc(s.scheduledFor)+' · '+esc(s.location||'—')+' · '+Number(s.caseCount||0)+' case(s)'+(s.chair?' · '+esc(s.chair):'')+'</div></div><div class="iv-25b52886"><span class="badge iv-d6f00561">'+esc(s.status)+'</span>'+(s.status!=='closed'&&s.status!=='cancelled'?'<button class="btn btn-ghost btn-sm" data-action="tbAddCase:'+s.id+'">Add this patient</button>':'')+'<button class="btn btn-ghost btn-sm" data-action="tbOpen:'+s.id+'">Open</button></div></div><div id="tb-detail-'+s.id+'"></div></div>').join('');
    el.innerHTML=h;
  }catch(e){el.innerHTML='<div class="empty-card">Could not load tumor boards: '+esc(e.message)+'</div>';}
}
async function tbNewSession(){
  const date=await AppDialog.prompt('Session date (YYYY-MM-DD)',new Date().toISOString().slice(0,10));
  if(!date)return;
  const title=await AppDialog.prompt('Title','Neuro-Oncology Tumor Board');
  if(title===null)return;
  try{await api('/tb/sessions',{method:'POST',body:JSON.stringify({scheduledFor:date,title:title||'Tumor Board'})});flash('Session created');renderTumorBoard();}catch(e){AppDialog.alert(e.message)}
}
async function tbAddCase(id){
  const q=await AppDialog.prompt('Question for the board (optional)','Review plan and next imaging');
  try{await api('/tb/sessions/'+id+'/cases',{method:'POST',body:JSON.stringify({mrn:selectedMRN,question:q||undefined})});flash('Case added — record snapshot frozen');renderTumorBoard();}catch(e){AppDialog.alert(e.message)}
}
async function tbOpen(id){
  const box=document.getElementById('tb-detail-'+id);if(!box)return;
  box.innerHTML='<div class="iv-aad60bd8">Loading cases…</div>';
  try{
    const r=await api('/tb/sessions/'+id);
    const cases=(r&&r.cases)||[];
    if(!cases.length){box.innerHTML='<div class="iv-e7beaa55">No cases on this session yet.</div>';return;}
    box.innerHTML='<div class="iv-3d00ed77">'+cases.map(c=>{
      const s=c.snapshot||{};
      return '<div class="iv-43244ddc"><div class="iv-c7853059"><div class="iv-6cb285c6"><b>'+esc(s.name||c.mrn)+'</b> <span class="iv-73e7884c">MRN '+esc(c.mrn)+'</span><div class="iv-aad60bd8">'+esc(s.diag||'—')+(s.whoGrade?' · '+esc(s.whoGrade):'')+(s.recist?' · RECIST '+esc(s.recist):'')+'</div>'+(c.question?'<div class="iv-f82b50c9">Q: '+esc(c.question)+'</div>':'')+(c.decision?'<div class="iv-78216aa6">Decision: '+esc(c.decision)+'</div>':'')+'</div><div class="iv-813e5dc3"><span class="badge iv-d6f00561">'+esc(c.status)+'</span>'+(c.status!=='decided'?'<button class="btn btn-primary btn-sm" data-action="tbDecide:'+c.id+'">Record decision</button>':'')+'</div></div></div>';
    }).join('')+'</div>';
  }catch(e){box.innerHTML='<div class="iv-c086e5f3">'+esc(e.message)+'</div>';}
}
async function tbDecide(caseId){
  const decision=await AppDialog.prompt('Board consensus decision','');
  if(!decision)return;
  try{await api('/tb/cases/'+caseId,{method:'PATCH',body:JSON.stringify({status:'decided',decision})});flash('Decision recorded');renderTumorBoard();}catch(e){AppDialog.alert(e.message)}
}

// ═══════════════════════════════════════════════════════════════
// PER-PATIENT AUDIT TIMELINE
// ═══════════════════════════════════════════════════════════════
async function renderTimeline(){
  const el=document.getElementById('r-timeline');if(!el)return;
  try{
    const r=await api('/care/timeline/'+encodeURIComponent(selectedMRN)+'?limit=60');
    const ev=(r&&r.events)||[];
    const col={clinical_audit:'var(--blue)',co_signature:'var(--orange)',alert:'var(--red)',chemo:'var(--green)',tumor_board:'var(--cyan)',caregiver:'var(--text-muted)'};
    let h='<div class="iv-02617c92"><div class="iv-5159782d">Who did what, in order</div><span class="iv-aad60bd8">'+ev.length+' events</span></div>';
    if(!ev.length)h+='<div class="empty-card">No recorded events yet.</div>';
    h+=ev.map(e=>'<div class="iv-e6984323"><span class="iv-7cc2cce2">'+esc(String(e.at||'').replace('T',' ').slice(0,19))+'</span><span class="iv-39eae815">'+esc(e.source)+'</span><span><b>'+esc(e.action)+'</b>'+(e.detail?'<div class="iv-3e7681ac">'+esc(typeof e.detail==='string'?e.detail:JSON.stringify(e.detail)).slice(0,220)+'</div>':'')+'</span></div>').join('');
    el.innerHTML=h;
  }catch(e){el.innerHTML='<div class="empty-card">Timeline unavailable: '+esc(e.message)+'</div>';}
}

// ═══════════════════════════════════════════════════════════════
// CAREGIVER DELEGATED ACCESS
// ═══════════════════════════════════════════════════════════════
async function renderCaregiver(){
  const el=document.getElementById('r-caregiver');if(!el)return;
  try{
    const r=await api('/care/caregiver/'+encodeURIComponent(selectedMRN));
    const links=(r&&r.links)||[];
    let h='<div class="iv-02617c92"><span class="iv-a7296f9d">Scoped, revocable access to the care plan and results. Notes and imaging are never shared.</span><button class="btn btn-primary btn-sm" data-action="cgGrant">+ Grant access</button></div>';
    if(!links.length)h+='<div class="iv-038184cd">No caregiver has been granted access.</div>';
    h+=links.map(l=>'<div class="iv-667e40cd"><div><b>'+esc(l.name)+'</b>'+(l.relationship?' <span class="iv-73e7884c">('+esc(l.relationship)+')</span>':'')+'<div class="iv-08ee97c2">'+esc(l.scopes)+' · '+Number(l.accessCount||0)+' read(s)'+(l.lastAccessAt?' · last '+esc(String(l.lastAccessAt).slice(0,10)):'')+'</div></div><div class="iv-25b52886"><span class="badge iv-f2da6712">'+esc(l.status)+'</span>'+(l.status==='active'?'<button class="btn btn-ghost btn-sm" data-action="cgRevoke:'+l.id+'">Revoke</button>':'')+'</div></div>').join('');
    el.innerHTML=h;
  }catch(e){el.innerHTML='<div class="iv-038184cd">Caregiver access unavailable: '+esc(e.message)+'</div>';}
}
async function cgGrant(){
  const name=await AppDialog.prompt('Caregiver name','');
  if(!name)return;
  const rel=await AppDialog.prompt('Relationship (optional)','Daughter');
  const ok=await AppDialog.confirm('Record that the patient has consented to share their care plan and results with '+name+'?',{okLabel:'Consent recorded'});
  if(!ok)return;
  try{
    const r=await api('/care/caregiver',{method:'POST',body:JSON.stringify({mrn:selectedMRN,name,relationship:rel||undefined,scopes:'plan,results',consent:true})});
    await AppDialog.alert('Access token (shown once):\n\n'+r.token+'\n\nGive this to '+name+'. It cannot be viewed again.',{title:'Caregiver token'});
    renderCaregiver();
  }catch(e){AppDialog.alert(e.message)}
}
async function cgRevoke(id){
  if(!await AppDialog.confirm('Revoke this caregiver\'s access immediately?',{danger:true,okLabel:'Revoke'}))return;
  try{await api('/care/caregiver/'+id+'/revoke',{method:'POST',body:'{}'});flash('Access revoked');renderCaregiver();}catch(e){AppDialog.alert(e.message)}
}

// ═══════════════════════════════════════════════════════════════
// BILLING — X12 837P export
// ═══════════════════════════════════════════════════════════════
function renderBillingOps(){
  const el=document.getElementById('r-billing-ops');if(!el)return;
  el.innerHTML='<div class="info-card iv-260fb165"><div class="iv-93f7d3a8">Export unpaid claims as an X12 837P file (005010X222A1). Claims without service lines are skipped and named.</div><button class="btn btn-primary btn-sm" data-action="export837p">Export 837P</button></div>';
}
async function export837p(){
  try{
    const r=await fetch('/api/interop/claims/837p',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({})});
    if(!r.ok){const e=await r.json().catch(()=>({error:r.statusText}));throw new Error((e.problems||[]).join(' ')||e.error||'Export failed');}
    const skipped=r.headers.get('X-Skipped-Claims');
    const text=await r.text();
    const blob=new Blob([text],{type:'text/plain'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='veltruvia-837p-'+new Date().toISOString().slice(0,10)+'.edi';a.click();
    flash('837P exported'+(skipped?' — skipped: '+skipped:''));
  }catch(e){AppDialog.alert(e.message)}
}
