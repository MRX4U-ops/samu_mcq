import React, { useState, useEffect, useCallback } from 'react';
import {
  Stethoscope, Plus, Edit3, Trash2, Eye, Send, Clock,
  Copy, Archive, RefreshCw, BarChart3, X, CheckCircle2
} from 'lucide-react';
import axiosInstance from '../services/axiosInstance';

const STATUS_STYLE = {
  published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  scheduled: 'bg-amber-50 text-amber-700 border-amber-200',
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  archived: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

const EMPTY_STAGE = (num) => ({
  stageNumber: num,
  title: `Stage ${num}: ${num === 1 ? 'Initial Presentation' : num === 2 ? 'History & Examination' : num === 3 ? 'Investigations' : num === 4 ? 'Diagnosis' : num === 5 ? 'Management' : 'Final Discussion'}`,
  narrative: '',
  vitals: {},
  labs: [],
  images: [],
  questions: [],
});

const EMPTY_QUESTION = () => ({
  id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
  questionType: 'SBA',
  skillCategory: 'Diagnosis',
  question: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  clinicalReasoning: '',
  wrongOptionsAnalysis: '',
  clinicalClues: '',
  examPearls: '',
  learningPoint: '',
  marks: 100,
});

const ClinicalCases = () => {
  const [cases, setCases] = useState([]);
  const [specialties, setSpecialties] = useState([]);
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const [showEditor, setShowEditor] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [analyticsCase, setAnalyticsCase] = useState(null);

  const [form, setForm] = useState({
    title: '',
    specialty: 'Cardiology',
    courseId: '4th Course',
    difficulty: 'Moderate',
    estimatedMinutes: 10,
    clinicalScenario: '',
    publishDate: new Date().toISOString().slice(0, 10),
    scheduledAt: '',
    status: 'draft',
    references: '',
    patientInfo: { age: 45, sex: 'Male', chiefComplaint: '', duration: '', medicalHistory: '', medications: '', familyHistory: '', socialHistory: '' },
    stages: [EMPTY_STAGE(1)],
  });

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadCases = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axiosInstance.get('/admin/clinical-cases');
      setCases(data?.cases || []);
      setSpecialties(data?.specialties || []);
      setSkills(data?.skills || []);
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to load clinical cases', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  const openCreate = () => {
    setEditingId(null);
    setPreviewMode(false);
    setForm({
      title: '',
      specialty: specialties[0] || 'Cardiology',
      courseId: '4th Course',
      difficulty: 'Moderate',
      estimatedMinutes: 10,
      clinicalScenario: '',
      publishDate: new Date().toISOString().slice(0, 10),
      scheduledAt: '',
      status: 'draft',
      references: '',
      patientInfo: { age: 45, sex: 'Male', chiefComplaint: '', duration: '', medicalHistory: '', medications: '', familyHistory: '', socialHistory: '' },
      stages: [EMPTY_STAGE(1)],
    });
    setShowEditor(true);
  };

  const openEdit = (c) => {
    setEditingId(c.id);
    setPreviewMode(false);
    setForm({
      title: c.title || '',
      specialty: c.specialty || 'Cardiology',
      courseId: c.courseId || '4th Course',
      difficulty: c.difficulty || 'Moderate',
      estimatedMinutes: c.estimatedMinutes || 10,
      clinicalScenario: c.clinicalScenario || '',
      publishDate: c.publishDate || new Date().toISOString().slice(0, 10),
      scheduledAt: c.scheduledAt ? c.scheduledAt.slice(0, 16) : '',
      status: c.status || 'draft',
      references: c.references || '',
      patientInfo: c.patientInfo || {},
      stages: Array.isArray(c.stages) && c.stages.length > 0 ? JSON.parse(JSON.stringify(c.stages)) : [EMPTY_STAGE(1)],
    });
    setShowEditor(true);
  };

  const handleSave = async (targetStatus) => {
    if (!form.title.trim() || !form.clinicalScenario.trim()) {
      notify('Title and clinical scenario are required', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        status: targetStatus || form.status,
        scheduledAt: targetStatus === 'scheduled' && form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null,
      };
      if (editingId) {
        await axiosInstance.put(`/admin/clinical-cases/${editingId}`, payload);
        notify('Clinical case updated!');
      } else {
        await axiosInstance.post('/admin/clinical-cases', payload);
        notify('Clinical case created!');
      }
      setShowEditor(false);
      loadCases();
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to save clinical case', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (id, action) => {
    try {
      await axiosInstance.post(`/admin/clinical-cases/${id}/action`, { action });
      notify(`Case ${action} successful!`);
      loadCases();
    } catch (err) {
      notify(err.response?.data?.error || 'Action failed', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this clinical case permanently?')) return;
    try {
      await axiosInstance.delete(`/admin/clinical-cases/${id}`);
      notify('Case deleted');
      loadCases();
    } catch (err) {
      notify('Failed to delete case', 'error');
    }
  };

  const addStage = () => {
    if (form.stages.length >= 6) return;
    setForm({ ...form, stages: [...form.stages, EMPTY_STAGE(form.stages.length + 1)] });
  };

  const addQuestionToStage = (sIdx) => {
    const next = [...form.stages];
    next[sIdx].questions = [...(next[sIdx].questions || []), EMPTY_QUESTION()];
    setForm({ ...form, stages: next });
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-xl shadow-xl font-bold text-sm text-white ${toast.type === 'error' ? 'bg-rose-600' : 'bg-emerald-600'}`}>
          {toast.msg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <Stethoscope className="text-teal-600" size={26} />
            Case of the Day Management
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Build progressive multi-stage clinical reasoning cases, schedule daily releases, and track analytics.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={loadCases} className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-bold flex items-center gap-2">
            <RefreshCw size={15} /> Refresh
          </button>
          <button onClick={openCreate} className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold flex items-center gap-2">
            <Plus size={16} /> Create Clinical Case
          </button>
        </div>
      </div>

      {/* Cases Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-bold text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Case Title & Date</th>
                <th className="px-4 py-3.5">Specialty</th>
                <th className="px-4 py-3.5">Difficulty</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Analytics</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400 font-semibold">Loading clinical cases...</td></tr>
              ) : cases.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5">
                    <div className="font-bold text-slate-900">{c.title}</div>
                    <div className="text-xs text-slate-500">Publish Date: {c.publishDate || '—'} · {(c.stages || []).length} stages</div>
                  </td>
                  <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">{c.specialty}</td>
                  <td className="px-4 py-3.5 text-xs font-semibold text-slate-600">{c.difficulty}</td>
                  <td className="px-4 py-3.5">
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border uppercase ${STATUS_STYLE[c.status] || STATUS_STYLE.draft}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    <div className="font-bold">{c.analytics?.completions || 0}/{c.analytics?.opens || 0} completed</div>
                    <div className="text-slate-500">Avg Acc: {c.analytics?.avgAccuracy || 0}%</div>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="flex justify-end gap-1.5">
                      {c.status !== 'published' && (
                        <button onClick={() => handleAction(c.id, 'publish')} className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700" title="Publish">
                          <Send size={14} />
                        </button>
                      )}
                      {c.status === 'published' && (
                        <button onClick={() => handleAction(c.id, 'archive')} className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700" title="Archive">
                          <Archive size={14} />
                        </button>
                      )}
                      <button onClick={() => openEdit(c)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700" title="Edit">
                        <Edit3 size={14} />
                      </button>
                      <button onClick={() => handleAction(c.id, 'duplicate')} className="p-1.5 rounded-lg bg-sky-50 text-sky-700" title="Duplicate">
                        <Copy size={14} />
                      </button>
                      <button onClick={() => setAnalyticsCase(c)} className="p-1.5 rounded-lg bg-teal-50 text-teal-700" title="Analytics">
                        <BarChart3 size={14} />
                      </button>
                      <button onClick={() => handleDelete(c.id)} className="p-1.5 rounded-lg bg-rose-50 text-rose-700" title="Delete">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Case Editor Modal */}
      {showEditor && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-lg font-black text-slate-900">{editingId ? 'Edit Clinical Case' : 'Create Structured Clinical Case'}</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewMode(!previewMode)}
                  className="px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 text-xs font-bold flex items-center gap-1"
                >
                  <Eye size={14} /> {previewMode ? 'Back to Editor' : 'Student Preview'}
                </button>
                <button onClick={() => setShowEditor(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X size={18} /></button>
              </div>
            </div>

            {previewMode ? (
              <div className="space-y-4 bg-teal-50/40 p-5 rounded-2xl border border-teal-200">
                <div className="text-xs font-black text-teal-700 uppercase">{form.specialty} · {form.difficulty}</div>
                <h3 className="text-xl font-black">{form.title}</h3>
                <p className="text-sm text-slate-700">{form.clinicalScenario}</p>
                {form.stages.map((st) => (
                  <div key={st.stageNumber} className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                    <div className="font-black text-teal-700">{st.title}</div>
                    <p className="text-sm text-slate-600">{st.narrative}</p>
                    {(st.questions || []).map((q, qi) => (
                      <div key={q.id} className="p-3 bg-slate-50 rounded-lg text-sm">
                        <strong>Q{qi + 1}: {q.question}</strong>
                        <ul className="mt-1 space-y-1">
                          {(q.options || []).map((o, oi) => (
                            <li key={oi} className={oi === q.correctIndex ? 'text-emerald-700 font-bold' : ''}>
                              {String.fromCharCode(65 + oi)}. {o}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Case Title *"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <select
                    value={form.specialty}
                    onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {specialties.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <select
                    value={form.difficulty}
                    onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Difficult">Difficult</option>
                  </select>
                  <input
                    type="date"
                    value={form.publishDate}
                    onChange={(e) => setForm({ ...form, publishDate: e.target.value })}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <textarea
                  rows={2}
                  placeholder="Clinical Scenario Summary *"
                  value={form.clinicalScenario}
                  onChange={(e) => setForm({ ...form, clinicalScenario: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input type="number" placeholder="Age" value={form.patientInfo.age || ''} onChange={(e) => setForm({ ...form, patientInfo: { ...form.patientInfo, age: e.target.value } })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                  <input type="text" placeholder="Sex" value={form.patientInfo.sex || ''} onChange={(e) => setForm({ ...form, patientInfo: { ...form.patientInfo, sex: e.target.value } })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                  <input type="text" placeholder="Chief Complaint" value={form.patientInfo.chiefComplaint || ''} onChange={(e) => setForm({ ...form, patientInfo: { ...form.patientInfo, chiefComplaint: e.target.value } })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                  <input type="text" placeholder="Duration" value={form.patientInfo.duration || ''} onChange={(e) => setForm({ ...form, patientInfo: { ...form.patientInfo, duration: e.target.value } })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                </div>

                {/* Stages */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-sm text-slate-800">Progressive Case Stages ({form.stages.length}/6)</span>
                    {form.stages.length < 6 && (
                      <button type="button" onClick={addStage} className="px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 text-xs font-bold">+ Add Stage</button>
                    )}
                  </div>

                  {form.stages.map((st, sIdx) => (
                    <div key={sIdx} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={st.title}
                          onChange={(e) => {
                            const next = [...form.stages];
                            next[sIdx].title = e.target.value;
                            setForm({ ...form, stages: next });
                          }}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-bold bg-white"
                        />
                        <button type="button" onClick={() => addQuestionToStage(sIdx)} className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold">+ Add MCQ</button>
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Stage clinical narrative / findings..."
                        value={st.narrative}
                        onChange={(e) => {
                          const next = [...form.stages];
                          next[sIdx].narrative = e.target.value;
                          setForm({ ...form, stages: next });
                        }}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                      />

                      {(st.questions || []).map((q, qIdx) => (
                        <div key={q.id} className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              placeholder="Question text"
                              value={q.question}
                              onChange={(e) => {
                                const next = [...form.stages];
                                next[sIdx].questions[qIdx].question = e.target.value;
                                setForm({ ...form, stages: next });
                              }}
                              className="col-span-2 px-2.5 py-1.5 rounded border border-slate-200 text-xs font-semibold"
                            />
                            <select
                              value={q.skillCategory}
                              onChange={(e) => {
                                const next = [...form.stages];
                                next[sIdx].questions[qIdx].skillCategory = e.target.value;
                                setForm({ ...form, stages: next });
                              }}
                              className="px-2.5 py-1.5 rounded border border-slate-200 text-xs"
                            >
                              {skills.map((sk) => <option key={sk} value={sk}>{sk}</option>)}
                            </select>
                            <select
                              value={q.correctIndex}
                              onChange={(e) => {
                                const next = [...form.stages];
                                next[sIdx].questions[qIdx].correctIndex = Number(e.target.value);
                                setForm({ ...form, stages: next });
                              }}
                              className="px-2.5 py-1.5 rounded border border-slate-200 text-xs"
                            >
                              {[0, 1, 2, 3].map((oi) => <option key={oi} value={oi}>Correct: Option {String.fromCharCode(65 + oi)}</option>)}
                            </select>
                            {[0, 1, 2, 3].map((oi) => (
                              <input
                                key={oi}
                                type="text"
                                placeholder={`Option ${String.fromCharCode(65 + oi)}`}
                                value={q.options[oi] || ''}
                                onChange={(e) => {
                                  const next = [...form.stages];
                                  next[sIdx].questions[qIdx].options[oi] = e.target.value;
                                  setForm({ ...form, stages: next });
                                }}
                                className="px-2.5 py-1.5 rounded border border-slate-200 text-xs"
                              />
                            ))}
                            <input
                              type="text"
                              placeholder="Clinical Reasoning"
                              value={q.clinicalReasoning || ''}
                              onChange={(e) => {
                                const next = [...form.stages];
                                next[sIdx].questions[qIdx].clinicalReasoning = e.target.value;
                                setForm({ ...form, stages: next });
                              }}
                              className="col-span-2 px-2.5 py-1.5 rounded border border-slate-200 text-xs"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>

                <input
                  type="text"
                  placeholder="Medical References / Source Notes"
                  value={form.references}
                  onChange={(e) => setForm({ ...form, references: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
                />

                <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100">
                  <button type="button" disabled={saving} onClick={() => handleSave('draft')} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold">
                    Save Draft
                  </button>
                  <button type="button" disabled={saving} onClick={() => handleSave('published')} className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-bold">
                    {saving ? 'Saving...' : 'Publish Case'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Analytics Modal */}
      {analyticsCase && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-slate-900">Case Analytics</h3>
              <button onClick={() => setAnalyticsCase(null)} className="p-1 rounded-lg hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="text-sm font-bold">{analyticsCase.title}</div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 bg-slate-50 rounded-xl"><div className="text-xs text-slate-500">Opens</div><div className="text-lg font-black">{analyticsCase.analytics?.opens || 0}</div></div>
              <div className="p-3 bg-emerald-50 rounded-xl"><div className="text-xs text-emerald-700">Completions</div><div className="text-lg font-black">{analyticsCase.analytics?.completions || 0}</div></div>
              <div className="p-3 bg-teal-50 rounded-xl"><div className="text-xs text-teal-700">Completion Rate</div><div className="text-lg font-black">{analyticsCase.analytics?.completionRate || 0}%</div></div>
              <div className="p-3 bg-indigo-50 rounded-xl"><div className="text-xs text-indigo-700">Avg Accuracy</div><div className="text-lg font-black">{analyticsCase.analytics?.avgAccuracy || 0}%</div></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClinicalCases;
