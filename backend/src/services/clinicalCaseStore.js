const crypto = require('crypto');
const axios = require('axios');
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

async function getTodayCase() {
  const cases = await listCases();
  const today = todayDateStr();
  const published = cases.filter((c) => c.status === 'published');
  const exactToday = published.find((c) => c.publishDate === today);
  if (exactToday) return exactToday;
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
  computeStreakAndAchievements,
  startScheduler,
};
