const crypto = require('crypto');
const axios = require('axios');
const env = require('../config/env');
const { supabaseAdmin } = require('../config/supabase');

const STATE_BUCKET = 'system-state';
const CASES_FILE = 'clinical-cases/cases.json';
const ANALYTICS_FILE = 'clinical-cases/analytics.json';

const SPECIALTIES = [
  'Internal Medicine',
  'Cardiology',
  'Respiratory Medicine',
  'Neurology',
  'Gastroenterology',
  'Nephrology',
  'Endocrinology',
  'Hematology',
  'Infectious Diseases',
  'Pediatrics',
  'General Surgery',
  'Orthopedics',
  'Obstetrics and Gynecology',
  'Dermatology',
  'Psychiatry',
  'Emergency Medicine',
  'Clinical Pharmacology',
];

const CLINICAL_SKILLS = [
  'History taking',
  'Clinical examination',
  'Investigation interpretation',
  'Diagnosis',
  'Management',
];

function todayDateStr() {
  return new Date().toISOString().slice(0, 10);
}

let bucketReady = null;
async function ensureBucket() {
  if (!bucketReady) {
    bucketReady = (async () => {
      try {
        const { data: existing } = await supabaseAdmin.storage.listBuckets();
        const names = new Set((existing || []).map((b) => b.name));
        if (!names.has(STATE_BUCKET)) {
          await supabaseAdmin.storage.createBucket(STATE_BUCKET, {
            public: false,
            fileSizeLimit: 5 * 1024 * 1024,
            allowedMimeTypes: ['application/json'],
          });
        }
      } catch (e) {
        console.warn('[clinicalCaseStore] ensureBucket:', e.message);
      }
    })();
  }
  return bucketReady;
}

async function readJson(filePath, fallback) {
  await ensureBucket();
  try {
    const { data: signed, error: signErr } = await supabaseAdmin.storage
      .from(STATE_BUCKET)
      .createSignedUrl(filePath, 30);
    if (!signErr && signed?.signedUrl) {
      const sep = signed.signedUrl.includes('?') ? '&' : '?';
      const resp = await axios.get(`${signed.signedUrl}${sep}_cb=${Date.now()}`, {
        timeout: 8000,
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (resp.data !== undefined && resp.data !== null) return resp.data;
    }
    const { data, error } = await supabaseAdmin.storage.from(STATE_BUCKET).download(filePath);
    if (error || !data) return fallback;
    return JSON.parse(await data.text());
  } catch {
    return fallback;
  }
}

async function writeJson(filePath, value) {
  await ensureBucket();
  const payload = Buffer.from(JSON.stringify(value, null, 2), 'utf8');
  const { error } = await supabaseAdmin.storage.from(STATE_BUCKET).upload(filePath, payload, {
    contentType: 'application/json',
    upsert: true,
  });
  if (error) throw error;
}

function buildSeedCases() {
  const today = todayDateStr();
  const yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const twoDays = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);

  return [
    {
      id: 'case-stemi-001',
      title: 'Acute Central Chest Pain in a 58-Year-Old Man',
      specialty: 'Cardiology',
      courseId: '4th Course',
      difficulty: 'Moderate',
      estimatedMinutes: 10,
      clinicalScenario: 'A 58-year-old man presents to the emergency department with crushing central chest discomfort radiating to his left arm, profuse sweating, and shortness of breath for 90 minutes.',
      patientInfo: {
        age: 58,
        sex: 'Male',
        chiefComplaint: 'Crushing central chest pain for 90 minutes',
        duration: '90 minutes',
        medicalHistory: 'Hypertension (10 years), Type 2 Diabetes Mellitus (7 years)',
        medications: 'Amlodipine 5 mg OD, Metformin 500 mg BD',
        familyHistory: 'Father had myocardial infarction at age 60',
        socialHistory: 'Smokes 15 cigarettes/day for 25 years; occasional alcohol',
      },
      references: 'ESC 2023 Acute Coronary Syndrome Guidelines; Harrison’s Principles of Internal Medicine, 21st Ed.',
      status: 'published',
      publishDate: today,
      scheduledAt: null,
      publishedAt: new Date().toISOString(),
      createdBy: 'system',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      stages: [
        {
          stageNumber: 1,
          title: 'Stage 1: Initial Presentation',
          narrative: 'A 58-year-old man arrives holding his chest. Pain began suddenly at rest 90 minutes ago, described as heavy pressure (8/10) radiating to the left jaw and inner arm, accompanied by diaphoresis and nausea.',
          vitals: {},
          labs: [],
          images: [],
          questions: [
            {
              id: 'q-stemi-1',
              questionType: 'Most likely diagnosis',
              skillCategory: 'History taking',
              question: 'Given the acute retrosternal crushing pain radiating to the left arm with diaphoresis in a smoker with hypertension and diabetes, which condition must be ruled out FIRST?',
              options: [
                'Acute Coronary Syndrome (STEMI/NSTEMI)',
                'Gastroesophageal reflux disease (GERD)',
                'Costochondritis',
                'Panic disorder',
              ],
              correctIndex: 0,
              clinicalReasoning: 'Acute retrosternal pressure radiating to the left arm/jaw with autonomic symptoms (diaphoresis, nausea) in a high-risk patient is classic for Acute Coronary Syndrome.',
              wrongOptionsAnalysis: 'GERD, costochondritis, and panic disorder are non-life-threatening and do not explain diaphoresis with classic ischemic radiation in a high-risk cardiac profile.',
              clinicalClues: 'Crushing chest pain >20 min, left arm/jaw radiation, diaphoresis, diabetes, hypertension, 25-pack-year smoking.',
              examPearls: 'Always prioritize life-threatening causes of chest pain first: ACS, Aortic Dissection, Pulmonary Embolism, Tension Pneumothorax.',
              learningPoint: 'Diaphoresis + radiating retrosternal pressure in a vascular-risk patient = treat as ACS until ECG/troponin proves otherwise.',
              marks: 100,
            },
          ],
        },
        {
          stageNumber: 2,
          title: 'Stage 2: Clinical Examination',
          narrative: 'General condition: Anxious, pale, diaphoretic. Systemic exam: S1, S2 heard; faint S4 gallop present; no murmurs. Bilateral lung bases have mild fine crackles. JVP is not elevated. Peripheral pulses equal bilaterally.',
          vitals: {
            BP: '104/68 mmHg',
            HR: '106 bpm',
            RR: '22/min',
            SpO2: '94% on room air',
            Temp: '36.8°C',
          },
          labs: [],
          images: [],
          questions: [
            {
              id: 'q-stemi-2',
              questionType: 'Clinical vignette',
              skillCategory: 'Clinical examination',
              question: 'Which physical examination finding in this patient specifically reflects reduced left ventricular compliance due to acute myocardial ischemia?',
              options: [
                'Presence of an S4 gallop',
                'Equal peripheral pulses bilaterally',
                'Normal jugular venous pressure',
                'Temperature of 36.8°C',
              ],
              correctIndex: 0,
              clinicalReasoning: 'An S4 gallop results from atrial contraction forcing blood into a stiff, non-compliant left ventricle, commonly seen in acute myocardial ischemia and LVH.',
              wrongOptionsAnalysis: 'Equal pulses help rule out aortic dissection; normal JVP and temperature do not reflect LV stiffness.',
              clinicalClues: 'Faint S4 gallop + bibasilar crackles indicating early LV dysfunction (Killip Class II).',
              examPearls: 'Killip Class II = S3/S4 gallop or mild bibasilar rales; carries higher mortality than Killip I.',
              learningPoint: 'An S4 gallop during chest pain points toward acute ischemic LV stiffness.',
              marks: 100,
            },
          ],
        },
        {
          stageNumber: 3,
          title: 'Stage 3: Investigations',
          narrative: 'A 12-lead ECG is obtained within 5 minutes of arrival. Initial laboratory panel and chest X-ray are ordered.',
          vitals: {},
          labs: [
            { test: '12-Lead ECG', result: '3 mm ST-segment elevation in V1–V4 with reciprocal ST depression in II, III, aVF' },
            { test: 'High-sensitivity Troponin I', result: '420 ng/L (Reference < 19 ng/L)' },
            { test: 'Serum Creatinine', result: '1.0 mg/dL' },
            { test: 'Random Blood Glucose', result: '214 mg/dL' },
          ],
          images: [],
          questions: [
            {
              id: 'q-stemi-3',
              questionType: 'Investigation interpretation',
              skillCategory: 'Investigation interpretation',
              question: 'Based on the 12-lead ECG showing ST elevation in leads V1–V4, which coronary artery is most likely occluded?',
              options: [
                'Left Anterior Descending (LAD) artery',
                'Right Coronary Artery (RCA)',
                'Left Circumflex (LCx) artery',
                'Posterior Descending Artery (PDA)',
              ],
              correctIndex: 0,
              clinicalReasoning: 'Leads V1–V4 represent the anteroseptal/anterior wall of the left ventricle, supplied by the Left Anterior Descending (LAD) coronary artery.',
              wrongOptionsAnalysis: 'RCA/PDA typically cause inferior STEMI (II, III, aVF); LCx causes lateral STEMI (I, aVL, V5–V6).',
              clinicalClues: 'ST elevation in V1–V4 with reciprocal inferior ST depression.',
              examPearls: 'Anterior wall MI (V1–V4) = LAD; Inferior MI (II, III, aVF) = RCA (80%); Lateral MI (I, aVL, V5–V6) = LCx.',
              learningPoint: 'V1–V4 ST elevation localizes infarction to the anterior wall (LAD territory).',
              marks: 100,
            },
          ],
        },
        {
          stageNumber: 4,
          title: 'Stage 4: Diagnosis',
          narrative: 'All clinical, examination, ECG, and cardiac biomarker findings are now available.',
          vitals: {},
          labs: [],
          images: [],
          questions: [
            {
              id: 'q-stemi-4',
              questionType: 'Most likely diagnosis',
              skillCategory: 'Diagnosis',
              question: 'What is the definitive diagnosis for this patient?',
              options: [
                'Anterior Wall ST-Elevation Myocardial Infarction (AW-STEMI)',
                'Unstable Angina',
                'Acute Pericarditis',
                'Stable Angina Pectoris',
              ],
              correctIndex: 0,
              clinicalReasoning: 'Ischemic symptoms + localized ST elevation in V1–V4 with reciprocal changes + elevated Troponin I confirms Anterior Wall STEMI.',
              wrongOptionsAnalysis: 'Unstable angina has normal troponin; pericarditis shows diffuse concave ST elevation without reciprocal depression; stable angina occurs only on exertion and resolves with rest.',
              clinicalClues: 'Localized V1–V4 STE + reciprocal II, III, aVF STD + Troponin 420 ng/L.',
              examPearls: 'Reciprocal ST depression strongly distinguishes STEMI from acute pericarditis.',
              learningPoint: 'Localized ST elevation + reciprocal depression + raised troponin = STEMI.',
              marks: 100,
            },
          ],
        },
        {
          stageNumber: 5,
          title: 'Stage 5: Management',
          narrative: 'The hospital has a 24/7 cardiac catheterization laboratory on-site (door-to-balloon time < 60 minutes).',
          vitals: {},
          labs: [],
          images: [],
          questions: [
            {
              id: 'q-stemi-5',
              questionType: 'First-line management',
              skillCategory: 'Management',
              question: 'What is the definitive reperfusion strategy of choice along with dual antiplatelet therapy (Aspirin + P2Y12 inhibitor)?',
              options: [
                'Primary Percutaneous Coronary Intervention (PCI)',
                'Oral Beta-blocker monotherapy only',
                'Watchful waiting and repeat troponin in 12 hours',
                'IV Furosemide alone',
              ],
              correctIndex: 0,
              clinicalReasoning: 'In a PCI-capable center where door-to-balloon time is < 90 minutes, Primary PCI is the gold-standard reperfusion therapy for STEMI, superior to fibrinolysis.',
              wrongOptionsAnalysis: 'Delaying reperfusion or using beta-blockers/diuretics alone results in ongoing myocardial necrosis.',
              clinicalClues: 'Symptom onset 90 minutes ago + on-site 24/7 cath lab.',
              examPearls: 'Primary PCI target: < 90 min (PCI-capable center); Fibrinolysis target: < 30 min if PCI transfer > 120 min.',
              learningPoint: 'Time is myocardium — immediate Primary PCI + DAPT + anticoagulation saves LV function in STEMI.',
              marks: 100,
            },
          ],
        },
      ],
    },
    {
      id: 'case-copd-002',
      title: 'Progressive Dyspnea & Chronic Productive Cough',
      specialty: 'Respiratory Medicine',
      courseId: '4th Course',
      difficulty: 'Easy',
      estimatedMinutes: 8,
      clinicalScenario: 'A 62-year-old retired textile worker presents with worsening exertional dyspnea over 1 year and a chronic winter cough with white sputum.',
      patientInfo: {
        age: 62,
        sex: 'Male',
        chiefComplaint: 'Progressive shortness of breath and chronic cough',
        duration: '1 year (cough for 4 years)',
        medicalHistory: 'No childhood asthma; no TB contact',
        medications: 'Salbutamol PRN',
        familyHistory: 'Non-contributory',
        socialHistory: '35-pack-year smoking history',
      },
      references: 'GOLD 2024 Global Strategy for Diagnosis, Management, and Prevention of COPD.',
      status: 'published',
      publishDate: yest,
      scheduledAt: null,
      publishedAt: new Date(Date.now() - 86400000).toISOString(),
      createdBy: 'system',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 86400000).toISOString(),
      stages: [
        {
          stageNumber: 1,
          title: 'Stage 1: Initial Presentation & Exam',
          narrative: 'Patient uses pursed-lip breathing. Chest inspection shows barrel-shaped chest with hyperresonance on percussion and diminished breath sounds.',
          vitals: { BP: '128/78 mmHg', HR: '86 bpm', RR: '22/min', SpO2: '90% on room air', Temp: '36.7°C' },
          labs: [
            { test: 'Post-bronchodilator Spirometry', result: 'FEV1/FVC = 0.56; FEV1 = 48% predicted' },
            { test: 'ABG', result: 'pH 7.37, PaCO2 49 mmHg, PaO2 59 mmHg, HCO3- 29 mEq/L' },
          ],
          images: [],
          questions: [
            {
              id: 'q-copd-1',
              questionType: 'Most likely diagnosis',
              skillCategory: 'Diagnosis',
              question: 'Which post-bronchodilator spirometry threshold confirms the diagnosis of COPD?',
              options: [
                'FEV1/FVC < 0.70',
                'FEV1/FVC > 0.85',
                'TLC < 60% predicted',
                'DLCO > 120% predicted',
              ],
              correctIndex: 0,
              clinicalReasoning: 'GOLD guidelines define persistent airflow limitation in COPD by a post-bronchodilator FEV1/FVC ratio < 0.70.',
              wrongOptionsAnalysis: 'FEV1/FVC > 0.85 or reduced TLC indicates restrictive lung disease rather than obstruction.',
              clinicalClues: 'Barrel chest, 35-pack-year smoker, post-BD FEV1/FVC 0.56.',
              examPearls: 'Smoking cessation is the single most effective intervention to slow FEV1 decline in COPD.',
              learningPoint: 'Post-bronchodilator FEV1/FVC < 0.70 is diagnostic of COPD.',
              marks: 100,
            },
            {
              id: 'q-copd-2',
              questionType: 'First-line management',
              skillCategory: 'Management',
              question: 'Which intervention has the greatest proven impact on reducing mortality and slowing disease progression in this patient?',
              options: [
                'Complete smoking cessation',
                'Short-acting beta-agonist (SABA) alone',
                'Oral corticosteroids daily',
                'High-flow 100% oxygen therapy',
              ],
              correctIndex: 0,
              clinicalReasoning: 'Smoking cessation is the primary intervention proven to alter the natural decline in lung function and reduce mortality.',
              wrongOptionsAnalysis: 'SABA only relieves symptoms; chronic oral steroids cause severe side effects; high-flow O2 risks worsening hypercapnia.',
              clinicalClues: 'Active 35-pack-year smoker with chronic hypoxia/hypercapnia.',
              examPearls: 'Only smoking cessation and long-term oxygen therapy (in severe resting hypoxemia) improve survival in COPD.',
              learningPoint: 'Smoking cessation + LAMA/LABA bronchodilators form the cornerstone of COPD care.',
              marks: 100,
            },
          ],
        },
      ],
    },
    {
      id: 'case-meningitis-003',
      title: 'Fever, Neck Stiffness & Photophobia in a Young Adult',
      specialty: 'Neurology',
      courseId: '5th Course',
      difficulty: 'Difficult',
      estimatedMinutes: 10,
      clinicalScenario: 'A 21-year-old university student is brought in with high fever, severe headache, photophobia, and neck stiffness for 14 hours.',
      patientInfo: {
        age: 21,
        sex: 'Female',
        chiefComplaint: 'Severe headache, fever, and neck stiffness',
        duration: '14 hours',
        medicalHistory: 'Previously healthy',
        medications: 'None',
        familyHistory: 'Unremarkable',
        socialHistory: 'Lives in a university dormitory',
      },
      references: 'IDSA Bacterial Meningitis Guidelines.',
      status: 'published',
      publishDate: twoDays,
      scheduledAt: null,
      publishedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      createdBy: 'system',
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      stages: [
        {
          stageNumber: 1,
          title: 'Stage 1: Clinical Exam & CSF Analysis',
          narrative: 'Kernig and Brudzinski signs are positive. No focal neurological deficits or papilledema. Lumbar puncture is performed after blood cultures.',
          vitals: { BP: '108/70 mmHg', HR: '114 bpm', RR: '20/min', SpO2: '98%', Temp: '39.4°C' },
          labs: [
            { test: 'CSF Opening Pressure', result: '280 mm H2O (Elevated)' },
            { test: 'CSF WBC', result: '1,800 cells/µL (92% Neutrophils)' },
            { test: 'CSF Glucose', result: '22 mg/dL (Serum glucose 105 mg/dL)' },
            { test: 'CSF Protein', result: '210 mg/dL' },
          ],
          images: [],
          questions: [
            {
              id: 'q-men-1',
              questionType: 'Investigation interpretation',
              skillCategory: 'Investigation interpretation',
              question: 'How do you interpret this CSF profile (1,800 WBCs with 92% neutrophils, glucose 22 mg/dL, protein 210 mg/dL)?',
              options: [
                'Acute Bacterial Meningitis',
                'Viral (Aseptic) Meningitis',
                'Tuberculous Meningitis',
                'Subarachnoid Hemorrhage',
              ],
              correctIndex: 0,
              clinicalReasoning: 'Marked neutrophilic pleocytosis, very low CSF glucose (< 40% of serum), and high protein (> 150 mg/dL) are classic for acute bacterial meningitis.',
              wrongOptionsAnalysis: 'Viral meningitis shows lymphocytic predominance with normal glucose; TB shows lymphocytic predominance with cobweb coagulum.',
              clinicalClues: 'Dormitory resident, 92% neutrophils, low glucose, high protein.',
              examPearls: 'Never delay empiric IV antibiotics (Ceftriaxone + Vancomycin + Dexamethasone) while waiting for CT/LP in suspected bacterial meningitis.',
              learningPoint: 'Neutrophils + low glucose + high protein in CSF = Acute Bacterial Meningitis.',
              marks: 100,
            },
          ],
        },
      ],
    },
  ];
}

async function listCases() {
  let cases = await readJson(CASES_FILE, null);
  if (!Array.isArray(cases) || cases.length === 0) {
    cases = buildSeedCases();
    await writeJson(CASES_FILE, cases);
  }
  return cases;
}

async function saveCases(cases) {
  await writeJson(CASES_FILE, cases);
}

async function getAnalyticsMap() {
  const map = await readJson(ANALYTICS_FILE, {});
  return map && typeof map === 'object' ? map : {};
}

async function saveAnalyticsMap(map) {
  await writeJson(ANALYTICS_FILE, map);
}

async function getUserProgress(userId) {
  const data = await readJson(`clinical-cases/users/${userId}.json`, null);
  return data || {
    userId,
    attempts: {},
    dailyHistory: [],
    achievements: [],
    reminderEnabled: true,
    currentStreak: 0,
    longestStreak: 0,
    lastCompletedDate: null,
  };
}

async function saveUserProgress(userId, progress) {
  await writeJson(`clinical-cases/users/${userId}.json`, progress);
}

function sanitizeCaseForStudent(caseObj, attempt = null) {
  const isCompleted = attempt?.status === 'completed';
  return {
    id: caseObj.id,
    title: caseObj.title,
    specialty: caseObj.specialty,
    courseId: caseObj.courseId,
    difficulty: caseObj.difficulty,
    estimatedMinutes: caseObj.estimatedMinutes,
    clinicalScenario: caseObj.clinicalScenario,
    patientInfo: caseObj.patientInfo || {},
    references: isCompleted ? caseObj.references : '',
    status: caseObj.status,
    publishDate: caseObj.publishDate,
    totalQuestions: (caseObj.stages || []).reduce((s, st) => s + (st.questions?.length || 0), 0),
    stages: (caseObj.stages || []).map((st) => ({
      stageNumber: st.stageNumber,
      title: st.title,
      narrative: st.narrative,
      vitals: st.vitals || {},
      labs: st.labs || [],
      images: st.images || [],
      questions: (st.questions || []).map((q) => {
        const userAns = attempt?.answers?.[q.id];
        const reveal = isCompleted || userAns !== undefined;
        return {
          id: q.id,
          questionType: q.questionType,
          skillCategory: q.skillCategory,
          question: q.question,
          options: q.options,
          marks: q.marks || 100,
          ...(reveal
            ? {
                correctIndex: q.correctIndex,
                clinicalReasoning: q.clinicalReasoning,
                wrongOptionsAnalysis: q.wrongOptionsAnalysis,
                clinicalClues: q.clinicalClues,
                examPearls: q.examPearls,
                learningPoint: q.learningPoint,
              }
            : {}),
        };
      }),
    })),
  };
}

const CURATED_DAILY_BANK = [
  {
    title: 'Acute Right Lower Quadrant Pain in a 22-Year-Old Student',
    specialty: 'General Surgery',
    courseId: '4th Course',
    difficulty: 'Easy',
    estimatedMinutes: 8,
    clinicalScenario: 'A 22-year-old university student presents with periumbilical dull ache that migrated over 10 hours to the right iliac fossa, accompanied by anorexia, nausea, and low-grade fever.',
    patientInfo: {
      age: 22,
      sex: 'Male',
      chiefComplaint: 'Migratory RLQ abdominal pain and anorexia for 10 hours',
      duration: '10 hours',
      medicalHistory: 'Previously healthy',
      medications: 'None',
      familyHistory: 'Non-contributory',
      socialHistory: 'Non-smoker, university dorm resident',
    },
    references: 'Sabiston Textbook of Surgery, 21st Ed.; WSES Jerusalem Guidelines for Acute Appendicitis.',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Initial Presentation',
        narrative: 'Pain started poorly localized around the umbilicus and shifted cleanly to McBurney’s point over the last 6 hours. He refuses dinner and feels nauseous.',
        vitals: {},
        labs: [],
        images: [],
        questions: [
          {
            questionType: 'Clinical reasoning',
            skillCategory: 'History taking',
            question: 'What physiological mechanism explains why the pain initially felt periumbilical before shifting to the right lower quadrant?',
            options: [
              'Visceral T10 midline referral followed by parietal peritoneal somatic irritation',
              'Retroperitoneal ureteric peristalsis',
              'Referred diaphragmatic phrenic irritation',
              'Sigmoid diverticular perforation',
            ],
            correctIndex: 0,
            clinicalReasoning: 'Appendiceal distension stimulates visceral afferents entering T10 (periumbilical), later transitioning to localized sharp pain once inflamed serosa irritates the parietal peritoneum.',
            wrongOptionsAnalysis: 'Ureteric, diaphragmatic, and sigmoid pathways do not follow the classic T10 visceral-to-RLQ somatic migration.',
            clinicalClues: 'Periumbilical onset + migration to RIF + anorexia.',
            examPearls: 'Migratory RLQ pain is one of the strongest historical predictors in the Alvarado score.',
            learningPoint: 'Visceral midline pain -> somatic RLQ localization = classic acute appendicitis progression.',
          },
        ],
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Physical Examination',
        narrative: 'Patient lies still on the stretcher. Palpation elicits localized guarding and rebound tenderness at McBurney’s point; pain in RLQ worsens when palpating the LLQ.',
        vitals: { BP: '118/74 mmHg', HR: '98 bpm', RR: '18/min', SpO2: '99% on room air', Temp: '38.1°C' },
        labs: [],
        images: [],
        questions: [
          {
            questionType: 'Physical sign',
            skillCategory: 'Clinical examination',
            question: 'Elicitation of RLQ pain upon deep palpation of the left lower quadrant is classically named:',
            options: [
              'Rovsing sign',
              'Murphy sign',
              'Cullen sign',
              'Psoas sign',
            ],
            correctIndex: 0,
            clinicalReasoning: 'Rovsing sign occurs when compression of the LLQ displaces colonic gas/contents, stretching the inflamed appendix and peritoneum in the RLQ.',
            wrongOptionsAnalysis: 'Murphy sign indicates acute cholecystitis; Cullen sign indicates retroperitoneal/hemorrhagic pancreatitis; Psoas sign tests retrocecal appendicitis via hip extension.',
            clinicalClues: 'RLQ pain triggered by LLQ compression.',
            examPearls: 'Retrocecal appendix -> positive Psoas sign; Pelvic appendix -> positive Obturator sign.',
            learningPoint: 'Rovsing sign = LLQ pressure causing RLQ peritoneal pain.',
          },
        ],
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Investigations',
        narrative: 'CBC and abdominal ultrasonography are obtained rapidly.',
        vitals: {},
        labs: [
          { test: 'WBC Count', result: '14,800 /µL (82% neutrophils)' },
          { test: 'CRP', result: '46 mg/L (Reference < 5 mg/L)' },
          { test: 'Urine Dipstick', result: 'Negative for blood, nitrites, leukocyte esterase' },
          { test: 'USG Abdomen', result: 'Non-compressible blind-ending tubular structure 9 mm diameter with periappendiceal fat stranding' },
        ],
        images: [],
        questions: [
          {
            questionType: 'Investigation interpretation',
            skillCategory: 'Investigation interpretation',
            question: 'Which ultrasound finding is diagnostic of acute appendicitis?',
            options: [
              'Non-compressible appendix > 6 mm in outer diameter with fat stranding',
              'Target sign in left iliac fossa < 4 mm',
              'Pneumobilia with dilated CBD > 12 mm',
              'Free air confined to lesser sac only',
            ],
            correctIndex: 0,
            clinicalReasoning: 'A dilated (> 6 mm), non-compressible tubular structure arising from the cecum with periappendiceal fat stranding is diagnostic on ultrasound.',
            wrongOptionsAnalysis: 'Target sign <4 mm is normal; pneumobilia/CBD dilation points to biliary obstruction or gallstone ileus.',
            clinicalClues: '9 mm non-compressible appendix + leukocytosis with left shift.',
            examPearls: 'Normal appendix compresses easily and measures <= 6 mm.',
            learningPoint: 'USG threshold for acute appendicitis is outer diameter > 6 mm with non-compressibility.',
          },
        ],
      },
      {
        stageNumber: 4,
        title: 'Stage 4: Diagnosis & Scoring',
        narrative: 'Alvarado score is calculated at 9/10 with confirmed imaging.',
        vitals: {},
        labs: [],
        images: [],
        questions: [
          {
            questionType: 'Most likely diagnosis',
            skillCategory: 'Diagnosis',
            question: 'How should this uncomplicated case be classified on the Alvarado scoring system?',
            options: [
              'High probability acute appendicitis (score 7–10) warranting surgical intervention',
              'Unlikely appendicitis — discharge on oral antacids',
              'Equivocal — observe 7 days before imaging',
              'Confirmed perforated generalized peritonitis',
            ],
            correctIndex: 0,
            clinicalReasoning: 'Alvarado scores of 7–10 correlate strongly with acute appendicitis requiring surgical appendectomy after initial stabilization.',
            wrongOptionsAnalysis: 'No signs of perforation or diffuse rigidity exist; discharge or prolonged delay risks gangrene and rupture.',
            clinicalClues: 'Alvarado 9/10 + USG 9 mm.',
            examPearls: 'MANTRELS mnemonic: Migration, Anorexia, Nausea, Tenderness RLQ (2), Rebound, Elevation of temp, Leukocytosis (2), Shift to left.',
            learningPoint: 'Tenderness in RLQ and Leukocytosis each carry 2 points in MANTRELS.',
          },
        ],
      },
      {
        stageNumber: 5,
        title: 'Stage 5: Management',
        narrative: 'The patient is kept NPO and IV crystalloids plus preoperative prophylaxis are started.',
        vitals: {},
        labs: [],
        images: [],
        questions: [
          {
            questionType: 'First-line management',
            skillCategory: 'Management',
            question: 'What is the definitive gold-standard treatment for uncomplicated acute appendicitis?',
            options: [
              'IV broad-spectrum antibiotics followed by laparoscopic appendectomy',
              'Urgent ERCP sphincterotomy',
              'High-dose oral corticosteroids for 14 days',
              'Exploratory thoracotomy',
            ],
            correctIndex: 0,
            clinicalReasoning: 'Laparoscopic appendectomy with preoperative anaerobic/gram-negative antibiotic prophylaxis is definitive, offering faster recovery and lower wound infection rates.',
            wrongOptionsAnalysis: 'Steroids worsen infection; ERCP targets biliary stones.',
            clinicalClues: 'Young adult, confirmed acute appendicitis, no contraindications to laparoscopy.',
            examPearls: 'Cover enteric gram-negatives and anaerobes pre-op (e.g., Cefoxitin or Ceftriaxone + Metronidazole).',
            learningPoint: 'Laparoscopic appendectomy + peri-op IV antibiotics is gold-standard definitive care.',
          },
        ],
      },
    ],
  },
  {
    title: 'Severe Polyuria, Vomiting & Deep Rapid Breathing in a 21-Year-Old Woman',
    specialty: 'Endocrinology',
    courseId: '4th Course',
    difficulty: 'Moderate',
    estimatedMinutes: 10,
    clinicalScenario: 'A 21-year-old woman with Type 1 Diabetes missed her insulin doses for 2 days during viral gastroenteritis and presents drowsy with fruity breath odor.',
    patientInfo: {
      age: 21,
      sex: 'Female',
      chiefComplaint: 'Abdominal pain, vomiting, and rapid deep breathing',
      duration: '18 hours',
      medicalHistory: 'Type 1 Diabetes Mellitus diagnosed at age 13',
      medications: 'Basal-bolus insulin (missed past 48 hours)',
      familyHistory: 'Mother has Hashimoto thyroiditis',
      socialHistory: 'Non-smoker, college athlete',
    },
    references: 'ADA Standards of Care in Diabetes 2024; Joint British Diabetes Societies DKA Guidelines.',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Initial Presentation',
        narrative: 'She appears dehydrated with dry mucous membranes and slow deep sighs (Kussmaul respirations). Capillary glucose reads 490 mg/dL.',
        vitals: {},
        labs: [],
        images: [],
        questions: [
          {
            questionType: 'Pathophysiology',
            skillCategory: 'History taking',
            question: 'What directly triggered hepatic ketogenesis and metabolic acidosis in this patient?',
            options: [
              'Absolute insulin deficiency with unopposed glucagon-driven lipolysis',
              'Excessive endogenous insulin hypersecretion',
              'Primary pulmonary hyperventilation alkalosis',
              'Renal tubular bicarbonate retention',
            ],
            correctIndex: 0,
            clinicalReasoning: 'Lack of insulin plus stress counter-regulatory hormones (glucagon, catecholamines) accelerates hormone-sensitive lipase activity, releasing free fatty acids converted into beta-hydroxybutyrate and acetoacetate.',
            wrongOptionsAnalysis: 'Hyperinsulinemia prevents lipolysis; respiratory alkalosis lowers CO2 as a secondary response, not the trigger.',
            clinicalClues: 'Missed insulin + viral stress + glucose 490 mg/dL + Kussmaul breathing.',
            examPearls: 'Infection and insulin non-adherence are the top two precipitants of Diabetic Ketoacidosis.',
            learningPoint: 'Insulin omission -> unopposed glucagon -> lipolysis -> ketoacidosis.',
          },
        ],
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Physical Exam & Vitals',
        narrative: 'Sunken eyes, reduced skin turgor, generalized mild abdominal tenderness without guarding, rapid deep respirations, and acetone odor.',
        vitals: { BP: '92/58 mmHg', HR: '122 bpm', RR: '30/min', SpO2: '98% on room air', Temp: '37.4°C' },
        labs: [],
        images: [],
        questions: [
          {
            questionType: 'Clinical examination',
            skillCategory: 'Clinical examination',
            question: 'What does Kussmaul respiration clinically represent in this setting?',
            options: [
              'Compensatory hyperventilation to blow off CO2 and buffer metabolic acidosis',
              'Impending medullary apnea from hypoglycemia',
              'Bronchospasm due to beta-agonist overdose',
              'Pleural effusion compression',
            ],
            correctIndex: 0,
            clinicalReasoning: 'Deep, rapid Kussmaul breathing is driven by acidemia stimulating medullary chemoreceptors to produce compensatory respiratory alkalosis (Winter’s formula).',
            wrongOptionsAnalysis: 'Patient is hyperglycemic, not hypoglycemic, and lungs are clear.',
            clinicalClues: 'RR 30/min deep hyperpnea with fruity breath.',
            examPearls: 'Expected PaCO2 = (1.5 × HCO3-) + 8 ± 2 (Winter’s formula).',
            learningPoint: 'Kussmaul breathing = physiological respiratory compensation for severe metabolic acidosis.',
          },
        ],
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Arterial Blood Gas & Electrolytes',
        narrative: 'Stat labs return showing pH 7.12, HCO3- 9 mEq/L, Na+ 131 mEq/L, Cl- 96 mEq/L, K+ 3.1 mEq/L, and strongly positive serum ketones.',
        vitals: {},
        labs: [
          { test: 'ABG', result: 'pH 7.12, PaCO2 22 mmHg, HCO3- 9 mEq/L' },
          { test: 'Electrolytes', result: 'Na+ 131, Cl- 96, K+ 3.1 mEq/L (Anion Gap = 26)' },
          { test: 'Serum Beta-Hydroxybutyrate', result: '6.4 mmol/L (Reference < 0.6)' },
        ],
        images: [],
        questions: [
          {
            questionType: 'Investigation interpretation',
            skillCategory: 'Investigation interpretation',
            question: 'Notice her serum potassium is 3.1 mEq/L before starting insulin. What is the critical implication before giving IV Regular Insulin?',
            options: [
              'Hold insulin briefly and replete IV Potassium first to prevent fatal hypokalemia/arrhythmia',
              'Administer a large IV insulin bolus immediately without potassium',
              'Give IV Calcium Gluconate to lower potassium further',
              'Start oral Spironolactone',
            ],
            correctIndex: 0,
            clinicalReasoning: 'Insulin drives K+ intracellularly rapidly. If initial serum K+ is < 3.3 mEq/L, giving insulin immediately precipitates life-threatening hypokalemia and cardiac arrest.',
            wrongOptionsAnalysis: 'Bicarbonate or insulin alone drops K+ even more dangerously.',
            clinicalClues: 'Serum K+ = 3.1 mEq/L (< 3.3 threshold).',
            examPearls: 'K+ < 3.3 -> hold insulin & give KCl; K+ 3.3–5.2 -> give insulin + KCl; K+ > 5.2 -> give insulin, hold KCl.',
            learningPoint: 'Never start insulin in DKA until serum K+ is >= 3.3 mEq/L.',
          },
        ],
      },
      {
        stageNumber: 4,
        title: 'Stage 4: Diagnosis & Severity',
        narrative: 'Anion gap is 26 mEq/L with beta-hydroxybutyrate 6.4 mmol/L and pH 7.12.',
        vitals: {},
        labs: [],
        images: [],
        questions: [
          {
            questionType: 'Most likely diagnosis',
            skillCategory: 'Diagnosis',
            question: 'Which severity classification fits Diabetic Ketoacidosis with pH 7.12 and HCO3- 9 mEq/L?',
            options: [
              'Moderate DKA (pH 7.00–7.24, HCO3- 10 or borderline <10)',
              'Hyperosmolar Hyperglycemic State (HHS)',
              'Starvation Ketosis with normal anion gap',
              'Renal Tubular Acidosis Type 1',
            ],
            correctIndex: 0,
            clinicalReasoning: 'DKA is classified by pH/bicarbonate/mental status: Mild (pH 7.25–7.30), Moderate (pH 7.00–7.24), Severe (pH < 7.00). Elevated anion gap + ketones rule out HHS/RTA.',
            wrongOptionsAnalysis: 'HHS lacks significant ketonemia and acidosis (pH > 7.30); RTA is non-anion gap acidosis.',
            clinicalClues: 'T1DM + Glucose 490 + pH 7.12 + AG 26 + Beta-hydroxybutyrate 6.4.',
            examPearls: 'Corrected Na+ = measured Na+ + 1.6 × ((Glucose - 100) / 100).',
            learningPoint: 'DKA triad: Hyperglycemia + High Anion Gap Metabolic Acidosis + Ketonemia.',
          },
        ],
      },
      {
        stageNumber: 5,
        title: 'Stage 5: Fluid Resuscitation & Transition',
        narrative: 'After initial 0.9% NaCl boluses and potassium correction to 3.8 mEq/L, IV regular insulin infusion is running.',
        vitals: {},
        labs: [],
        images: [],
        questions: [
          {
            questionType: 'Management',
            skillCategory: 'Management',
            question: 'When blood glucose falls below 200 mg/dL during treatment while anion gap acidosis persists (HCO3- 14), what is the next step?',
            options: [
              'Switch IV fluids to include 5% Dextrose (D5 0.45% NaCl) and continue IV insulin until anion gap closes',
              'Stop IV insulin immediately',
              'Discharge home on metformin alone',
              'Double the normal saline rate without dextrose',
            ],
            correctIndex: 0,
            clinicalReasoning: 'Anion gap closure lags behind glucose normalization. Stopping insulin prematurely lets ketogenesis rebound; adding dextrose allows continued insulin until acidosis resolves.',
            wrongOptionsAnalysis: 'Stopping insulin prematurely causes recurrent DKA.',
            clinicalClues: 'Glucose < 200 mg/dL with persistent ketoacidosis.',
            examPearls: 'Resolution criteria for DKA: Glucose < 200, HCO3- >= 15 (or 18), venous pH > 7.30, AND closed anion gap.',
            learningPoint: 'Add Dextrose when glucose < 200 mg/dL — NEVER stop IV insulin until the anion gap closes!',
          },
        ],
      },
    ],
  },
  {
    title: 'Persistent Fever, Strawberry Tongue & Conjunctivitis in a 4-Year-Old Boy',
    specialty: 'Pediatrics',
    courseId: '5th Course',
    difficulty: 'Moderate',
    estimatedMinutes: 9,
    clinicalScenario: 'A 4-year-old boy presents with 6 days of high-grade unremitting fever unresponsive to amoxicillin, accompanied by bilateral non-purulent conjunctival injection and fissured red lips.',
    patientInfo: {
      age: 4,
      sex: 'Male',
      chiefComplaint: 'High fever for 6 days, red eyes, swollen hands and feet',
      duration: '6 days',
      medicalHistory: 'Up-to-date immunizations; recently prescribed amoxicillin without improvement',
      medications: 'Paracetamol, Amoxicillin (day 3)',
      familyHistory: 'No chronic illnesses',
      socialHistory: 'Attends preschool',
    },
    references: 'AHA 2017 Scientific Statement on Kawasaki Disease; Nelson Textbook of Pediatrics, 22nd Ed.',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Clinical Recognition',
        narrative: 'Exam shows bright erythema of the oral mucosa ("strawberry tongue"), cracked red lips, polymorphic truncal rash, edema of dorsum of hands/feet, and a single 2 cm right anterior cervical lymph node.',
        vitals: { BP: '96/60 mmHg', HR: '132 bpm', RR: '24/min', SpO2: '99% on room air', Temp: '39.4°C' },
        labs: [],
        images: [],
        questions: [
          {
            questionType: 'Diagnostic criteria',
            skillCategory: 'History taking',
            question: 'Which clinical cluster best meets classic diagnostic criteria for Complete Kawasaki Disease?',
            options: [
              'Fever >= 5 days plus >= 4 principal mucocutaneous features (CRASH & Burn)',
              'Fever 2 days plus vesicles on soft palate',
              'Afebrile purpuric rash restricted to buttocks',
              'Fever with Koplik spots opposite lower molars',
            ],
            correctIndex: 0,
            clinicalReasoning: 'Classic Kawasaki requires >= 5 days of fever plus >= 4 of 5 criteria: Conjunctivitis (bilateral non-exudative), Rash, Adenopathy (>=1.5 cm cervical), Strawberry tongue/lip erythema, Hand/foot swelling/desquamation.',
            wrongOptionsAnalysis: 'Koplik spots suggest measles; herpangina has soft palate vesicles; Henoch-Schonlein purpura presents afebrile palpable purpura.',
            clinicalClues: 'Fever 6 days + CRASH criteria positive.',
            examPearls: 'Remember Kawasaki conjunctivitis is bilateral, painless, non-purulent, and spares the limbus.',
            learningPoint: 'Fever >= 5 days + 4 of 5 CRASH criteria = Complete Kawasaki Disease.',
          },
        ],
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Investigations',
        narrative: 'Labs reveal ESR 78 mm/hr, CRP 92 mg/L, WBC 18,200/µL, normocytic anemia, sterile pyuria, and Platelets 640,000/µL.',
        vitals: {},
        labs: [
          { test: 'Platelets', result: '640,000 /µL (reactive thrombocytosis)' },
          { test: 'ESR / CRP', result: 'Markedly elevated (ESR 78, CRP 92)' },
          { test: 'Urinalysis', result: 'Sterile pyuria (WBCs present, culture negative)' },
        ],
        images: [],
        questions: [
          {
            questionType: 'Complication',
            skillCategory: 'Investigation interpretation',
            question: 'Which cardiac imaging study MUST be obtained at baseline and 6–8 weeks in every child diagnosed with Kawasaki Disease?',
            options: [
              'Transthoracic Echocardiogram to evaluate coronary artery aneurysms',
              'Right heart catheterization',
              'Resting 24-hour Holter only',
              'Cardiac MRI with adenosine stress first-line',
            ],
            correctIndex: 0,
            clinicalReasoning: 'Medium-vessel vasculitis in Kawasaki disease selectively targets the coronary arteries, risking dilation and coronary artery aneurysms (leading cause of acquired pediatric heart disease).',
            wrongOptionsAnalysis: 'Transthoracic echocardiography is non-invasive and gold standard for proximal coronary Z-score assessment.',
            clinicalClues: 'Thrombocytosis + elevated inflammatory markers in Kawasaki Disease.',
            examPearls: 'Kawasaki Disease is the #1 cause of acquired heart disease in children in developed nations.',
            learningPoint: 'Baseline and follow-up echocardiography screens for life-threatening coronary artery aneurysms.',
          },
        ],
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Definitive Therapy',
        narrative: 'Child has no known drug allergies and echocardiography shows mild LAD ectasia.',
        vitals: {},
        labs: [],
        images: [],
        questions: [
          {
            questionType: 'First-line management',
            skillCategory: 'Management',
            question: 'What is the urgent first-line treatment within the first 10 days of illness to prevent coronary artery aneurysms?',
            options: [
              'Single high-dose IV Immunoglobulin (IVIG 2 g/kg) plus Aspirin',
              'IV Vancomycin monotherapy',
              'Oral Ibuprofen alone without IVIG',
              'Digoxin plus Furosemide',
            ],
            correctIndex: 0,
            clinicalReasoning: 'High-dose IVIG (2 g/kg over 10–12 hours) combined with Aspirin reduces coronary aneurysm incidence from ~25% down to < 4%.',
            wrongOptionsAnalysis: 'Antibiotics or NSAIDs alone do not prevent coronary vasculitis.',
            clinicalClues: 'Day 6 fever + coronary ectasia on echo.',
            examPearls: 'Kawasaki Disease is the classic EXCEPTION where Aspirin IS given in children (Reye risk exists only during flu/varicella co-infection — give flu vaccine!).',
            learningPoint: 'IVIG 2 g/kg + Aspirin within 10 days prevents coronary aneurysms.',
          },
        ],
      },
    ],
  },
];

let dailyGenPromise = null;

function normalizeGeneratedCase(rawCase, today) {
  const safeId = `case-auto-${today}-${crypto.randomBytes(3).toString('hex')}`;
  const stages = (rawCase.stages || []).slice(0, 5).map((st, idx) => ({
    stageNumber: idx + 1,
    title: st.title || `Stage ${idx + 1}`,
    narrative: st.narrative || rawCase.clinicalScenario || 'Clinical assessment stage.',
    vitals: st.vitals && typeof st.vitals === 'object' ? st.vitals : {},
    labs: Array.isArray(st.labs) ? st.labs : [],
    images: [],
    questions: (st.questions || []).slice(0, 2).map((q, qIdx) => ({
      id: `q-${safeId}-${idx + 1}-${qIdx + 1}`,
      questionType: q.questionType || 'Clinical reasoning',
      skillCategory: CLINICAL_SKILLS[idx % CLINICAL_SKILLS.length],
      question: q.question,
      options: Array.isArray(q.options) && q.options.length >= 2 ? q.options.slice(0, 4) : ['Option A', 'Option B', 'Option C', 'Option D'],
      correctIndex: Math.max(0, Math.min(3, Number(q.correctIndex) || 0)),
      clinicalReasoning: q.clinicalReasoning || 'Based on progressive clinical assessment.',
      wrongOptionsAnalysis: q.wrongOptionsAnalysis || '',
      clinicalClues: q.clinicalClues || '',
      examPearls: q.examPearls || '',
      learningPoint: q.learningPoint || '',
      marks: 100,
    })),
  })).filter((st) => st.questions.length > 0);

  if (stages.length === 0) return null;

  return {
    id: safeId,
    title: rawCase.title,
    specialty: SPECIALTIES.includes(rawCase.specialty) ? rawCase.specialty : 'Internal Medicine',
    courseId: rawCase.courseId || '4th Course',
    difficulty: ['Easy', 'Moderate', 'Hard'].includes(rawCase.difficulty) ? rawCase.difficulty : 'Moderate',
    estimatedMinutes: Number(rawCase.estimatedMinutes) || 10,
    clinicalScenario: rawCase.clinicalScenario,
    patientInfo: rawCase.patientInfo || {},
    references: rawCase.references || 'Standard MBBS Clinical Practice Guidelines.',
    status: 'published',
    publishDate: today,
    scheduledAt: null,
    publishedAt: new Date().toISOString(),
    createdBy: 'auto-daily-ai',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    stages,
  };
}

async function generateDailyCaseWithAI(existingCases, today) {
  const recentSpecs = new Set(existingCases.slice(0, 4).map((c) => c.specialty));
  const candidateSpecs = SPECIALTIES.filter((s) => !recentSpecs.has(s));
  const targetSpecialty = candidateSpecs.length > 0
    ? candidateSpecs[Math.floor(Math.random() * candidateSpecs.length)]
    : SPECIALTIES[new Date().getDate() % SPECIALTIES.length];

  const existingTitles = new Set(existingCases.map((c) => String(c.title || '').toLowerCase().trim()));

  if (env.GROQ_API_KEY) {
    try {
      const prompt = `Generate 1 brand-new high-yield MBBS clinical "Case of the Day" for specialty "${targetSpecialty}" (avoiding titles: ${Array.from(existingTitles).slice(0, 8).join('; ')}).
Return ONLY valid JSON matching this schema:
{
  "title": "Descriptive clinical title with patient age & sex",
  "specialty": "${targetSpecialty}",
  "difficulty": "Moderate",
  "estimatedMinutes": 10,
  "clinicalScenario": "2-sentence ED/OPD presentation vignette",
  "patientInfo": { "age": 45, "sex": "Female", "chiefComplaint": "...", "duration": "...", "medicalHistory": "...", "medications": "...", "familyHistory": "...", "socialHistory": "..." },
  "references": "Textbook / Guideline",
  "stages": [
    {
      "stageNumber": 1,
      "title": "Stage 1: Initial Presentation",
      "narrative": "...",
      "vitals": {},
      "labs": [],
      "questions": [
        {
          "questionType": "Clinical reasoning",
          "skillCategory": "History taking",
          "question": "...",
          "options": ["Correct option first or at correctIndex", "Distractor 2", "Distractor 3", "Distractor 4"],
          "correctIndex": 0,
          "clinicalReasoning": "...",
          "wrongOptionsAnalysis": "...",
          "clinicalClues": "...",
          "examPearls": "...",
          "learningPoint": "..."
        }
      ]
    },
    { "stageNumber": 2, "title": "Stage 2: Physical Examination", "narrative": "...", "vitals": { "BP": "...", "HR": "...", "RR": "...", "SpO2": "...", "Temp": "..." }, "labs": [], "questions": [ ... ] },
    { "stageNumber": 3, "title": "Stage 3: Investigations", "narrative": "...", "vitals": {}, "labs": [ { "test": "...", "result": "..." } ], "questions": [ ... ] },
    { "stageNumber": 4, "title": "Stage 4: Diagnosis", "narrative": "...", "vitals": {}, "labs": [], "questions": [ ... ] },
    { "stageNumber": 5, "title": "Stage 5: Management", "narrative": "...", "vitals": {}, "labs": [], "questions": [ ... ] }
  ]
}`;

      const resp = await axios.post(
        'https://api.groq.com/openai/v1/chat/completions',
        {
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: 'You are an expert MBBS clinical examiner generating structured medical simulation cases in pure JSON.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.65,
          max_tokens: 3200,
          response_format: { type: 'json_object' },
        },
        {
          headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
          timeout: 22000,
        }
      );

      const content = resp.data?.choices?.[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content);
        const normalized = normalizeGeneratedCase(parsed, today);
        if (normalized && !existingTitles.has(normalized.title.toLowerCase().trim())) {
          console.log(`🩺 [AutoDailyCase] Generated AI case for ${today}: ${normalized.title} (${normalized.specialty})`);
          return normalized;
        }
      }
    } catch (err) {
      console.warn('[AutoDailyCase] Groq generation fallback triggered:', err.message);
    }
  }

  // Fallback to curated multi-specialty clinical bank cleanly rotating away from used titles
  const unusedCurated = CURATED_DAILY_BANK.find((c) => !existingTitles.has(c.title.toLowerCase().trim()));
  const chosenTemplate = unusedCurated || CURATED_DAILY_BANK[existingCases.length % CURATED_DAILY_BANK.length];
  const fallbackCase = normalizeGeneratedCase(chosenTemplate, today);
  console.log(`🩺 [AutoDailyCase] Published curated daily case for ${today}: ${fallbackCase?.title}`);
  return fallbackCase;
}

let dailyGenInFlight = null;

async function ensureTodayCase() {
  const today = todayDateStr();
  let cases = await listCases();
  const existingToday = cases.find((c) => c.status === 'published' && c.publishDate === today);
  if (existingToday) return { cases, todayCase: existingToday };

  if (dailyGenInFlight) {
    return dailyGenInFlight;
  }

  dailyGenInFlight = (async () => {
    try {
      cases = await listCases();
      const recheck = cases.find((c) => c.status === 'published' && c.publishDate === today);
      if (recheck) return { cases, todayCase: recheck };

      const newCase = await generateDailyCaseWithAI(cases, today);
      if (!newCase) return { cases, todayCase: cases[0] || null };

      const updated = [newCase, ...cases];
      await saveCases(updated);

      try {
        const notificationService = require('./notificationService');
        await notificationService.notifySystemEvent({
          targetAll: true,
          title: `Case of the Day: ${newCase.specialty}`,
          message: `New auto-generated clinical case — "${newCase.title}". Test your diagnostic reasoning!`,
          type: 'content_updates',
          actionText: 'Solve Case',
          actionUrl: '/clinical-case',
          eventKey: `case_published_${newCase.id}`,
        });
      } catch {}

      return { cases: updated, todayCase: newCase };
    } finally {
      dailyGenInFlight = null;
    }
  })();

  return dailyGenInFlight;
}

async function getTodayCase() {
  const { todayCase, cases } = await ensureTodayCase();
  if (todayCase) return todayCase;
  const published = cases.filter((c) => c.status === 'published');
  const sorted = [...published].sort((a, b) => new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt));
  return sorted[0] || null;
}

function computeStreakAndAchievements(progress, latestCase, attempt) {
  const today = todayDateStr();
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  let currentStreak = progress.currentStreak || 0;
  let longestStreak = progress.longestStreak || 0;

  if (progress.lastCompletedDate === today) {
    // Already counted today
  } else if (progress.lastCompletedDate === yesterday) {
    currentStreak += 1;
  } else {
    currentStreak = 1;
  }
  if (currentStreak > longestStreak) longestStreak = currentStreak;

  const existingKeys = new Set((progress.achievements || []).map((a) => a.badgeKey));
  const newlyUnlocked = [];
  const allAttempts = Object.values(progress.attempts || {}).filter((a) => a.status === 'completed');

  const tryUnlock = (badgeKey, badgeTitle, badgeDescription) => {
    if (existingKeys.has(badgeKey)) return;
    const badge = { badgeKey, badgeTitle, badgeDescription, unlockedAt: new Date().toISOString() };
    progress.achievements = [badge, ...(progress.achievements || [])];
    existingKeys.add(badgeKey);
    newlyUnlocked.push(badge);
  };

  if (allAttempts.length >= 1) {
    tryUnlock('first_case', 'First Case Completed', 'Completed your first Case of the Day clinical scenario.');
  }
  if (currentStreak >= 7) {
    tryUnlock('streak_7', '7-Day Clinical Streak', 'Completed clinical cases for 7 consecutive days.');
  }
  if (currentStreak >= 30) {
    tryUnlock('streak_30', '30-Day Clinical Streak', 'Completed clinical cases for 30 consecutive days.');
  }
  if (attempt.accuracy === 100) {
    tryUnlock('champion', 'Clinical Reasoning Champion', `Scored 100% accuracy on "${latestCase.title}".`);
  }
  const avgAcc = allAttempts.length
    ? allAttempts.reduce((s, a) => s + (a.accuracy || 0), 0) / allAttempts.length
    : 0;
  if (allAttempts.length >= 3 && avgAcc >= 80) {
    tryUnlock('diagnostic_expert', 'Diagnostic Expert', 'Maintained ≥80% average accuracy across 3+ clinical cases.');
  }

  progress.currentStreak = currentStreak;
  progress.longestStreak = longestStreak;
  progress.lastCompletedDate = today;
  return newlyUnlocked;
}

async function runClinicalCaseSchedulerTick() {
  try {
    await ensureTodayCase();
    const cases = await listCases();
    const now = new Date();
    let changed = false;
    for (let i = 0; i < cases.length; i++) {
      const c = cases[i];
      if (c.status === 'scheduled' && c.scheduledAt && new Date(c.scheduledAt) <= now) {
        cases[i] = {
          ...c,
          status: 'published',
          publishDate: c.publishDate || todayDateStr(),
          publishedAt: now.toISOString(),
          updatedAt: now.toISOString(),
        };
        changed = true;
        try {
          const notificationService = require('./notificationService');
          await notificationService.notifySystemEvent({
            targetAll: true,
            title: `Case of the Day: ${c.specialty}`,
            message: `New clinical case published — "${c.title}". Test your clinical reasoning now!`,
            type: 'content_updates',
            actionText: 'Solve Case',
            actionUrl: '/clinical-case',
            eventKey: `case_published_${c.id}`,
          });
        } catch {}
      }
    }
    if (changed) await saveCases(cases);
  } catch (err) {
    console.warn('[clinicalCaseScheduler] tick warning:', err.message);
  }
}

let schedulerStarted = false;
function startScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;
  setTimeout(runClinicalCaseSchedulerTick, 20000);
  setInterval(runClinicalCaseSchedulerTick, 60000);
}

module.exports = {
  SPECIALTIES,
  CLINICAL_SKILLS,
  todayDateStr,
  listCases,
  saveCases,
  getAnalyticsMap,
  saveAnalyticsMap,
  getUserProgress,
  saveUserProgress,
  sanitizeCaseForStudent,
  getTodayCase,
  ensureTodayCase,
  computeStreakAndAchievements,
  startScheduler,
};
