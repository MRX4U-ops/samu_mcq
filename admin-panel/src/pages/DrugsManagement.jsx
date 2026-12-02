import React, { useState, useEffect, useCallback } from 'react';
import {
  Pill, Plus, Edit3, Archive, CheckCircle2, Send, UploadCloud,
  Download, History, Search, X, RefreshCw, AlertTriangle
} from 'lucide-react';
import axiosInstance from '../services/axiosInstance';

const STATUS_BADGE = {
  published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  verified: 'bg-sky-50 text-sky-700 border-sky-200',
  under_review: 'bg-amber-50 text-amber-700 border-amber-200',
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  archived: 'bg-rose-50 text-rose-700 border-rose-200',
};

const EMPTY_FORM = {
  genericName: '',
  brandNames: '',
  pharmacologicalClass: '',
  therapeuticClass: '',
  category: 'Cardiovascular System',
  system: 'Cardiovascular',
  routes: 'Oral',
  strengths: '',
  rxStatus: 'Prescription Only',
  moa: '',
  indicationsApproved: '',
  adultDosage: '',
  pediatricDosage: '',
  contraindicationsAbsolute: '',
  adverseCommon: '',
  interactionsDrug: '',
  overdoseAntidote: '',
  highYield: '',
  simpleExplanation: '',
  sourceName: 'WHO EML / DailyMed',
  verificationStatus: 'draft',
};

export default function DrugsManagement() {
  const [drugs, setDrugs] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [showImport, setShowImport] = useState(false);
  const [importJson, setImportJson] = useState('');

  const [showRevisions, setShowRevisions] = useState(false);
  const [revisions, setRevisions] = useState([]);

  const loadDrugs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ status: statusFilter, limit: '100' });
      if (search.trim()) params.set('q', search.trim());
      const { data } = await axiosInstance.get(`/admin/drugs?${params.toString()}`);
      setDrugs(data.items || []);
      setCounts(data.countsByStatus || {});
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load drug database');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadDrugs();
  }, [loadDrugs]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (d) => {
    setEditingId(d.id);
    setForm({
      genericName: d.genericName || '',
      brandNames: (d.brandNames || []).join(', '),
      pharmacologicalClass: d.pharmacologicalClass || '',
      therapeuticClass: d.therapeuticClass || '',
      category: d.category || 'Cardiovascular System',
      system: d.system || '',
      routes: (d.routes || []).join(', '),
      strengths: (d.strengths || []).join(', '),
      rxStatus: d.rxStatus || 'Prescription Only',
      moa: d.moa || '',
      indicationsApproved: (d.indications?.approved || []).join('; '),
      adultDosage: d.dosage?.adult || '',
      pediatricDosage: d.dosage?.pediatric || '',
      contraindicationsAbsolute: (d.contraindications?.absolute || []).join('; '),
      adverseCommon: (d.adverseEffects?.common || []).join('; '),
      interactionsDrug: (d.interactions?.drugDrug || []).join('; '),
      overdoseAntidote: d.overdose?.antidote || '',
      highYield: d.mbbsCorner?.highYield || '',
      simpleExplanation: d.simpleExplanation || '',
      sourceName: d.references?.[0]?.sourceName || 'WHO EML / DailyMed',
      verificationStatus: d.verificationStatus || 'draft',
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    const splitComma = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
    const splitSemi = (s) => String(s || '').split(';').map((x) => x.trim()).filter(Boolean);

    const payload = {
      genericName: form.genericName.trim(),
      brandNames: splitComma(form.brandNames),
      pharmacologicalClass: form.pharmacologicalClass.trim(),
      therapeuticClass: form.therapeuticClass.trim(),
      category: form.category,
      system: form.system.trim(),
      routes: splitComma(form.routes),
      strengths: splitComma(form.strengths),
      rxStatus: form.rxStatus,
      moa: form.moa.trim(),
      indications: { approved: splitSemi(form.indicationsApproved), offLabel: [], conditions: splitSemi(form.indicationsApproved).slice(0, 4) },
      dosage: { adult: form.adultDosage.trim() || 'Dosage information not verified', pediatric: form.pediatricDosage.trim() || 'Dosage information not verified' },
      contraindications: { absolute: splitSemi(form.contraindicationsAbsolute), relative: [] },
      adverseEffects: { common: splitSemi(form.adverseCommon), lessCommon: [], serious: [], lifeThreatening: [] },
      interactions: { drugDrug: splitSemi(form.interactionsDrug) },
      overdose: { antidote: form.overdoseAntidote.trim() || 'None specific' },
      mbbsCorner: { highYield: form.highYield.trim(), examPoints: [], docFor: [] },
      simpleExplanation: form.simpleExplanation.trim(),
      references: [{ sourceName: form.sourceName.trim() || 'Verified Reference', verifiedDate: new Date().toISOString().slice(0, 10) }],
      verificationStatus: form.verificationStatus,
    };

    try {
      if (editingId) {
        await axiosInstance.put(`/admin/drugs/${editingId}`, payload);
        setMessage(`Updated "${payload.genericName}"`);
      } else {
        await axiosInstance.post('/admin/drugs', payload);
        setMessage(`Created "${payload.genericName}" (${payload.verificationStatus})`);
      }
      setShowModal(false);
      await loadDrugs();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save drug');
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await axiosInstance.patch(`/admin/drugs/${id}/status`, { status });
      setMessage(`Updated status to ${status}`);
      await loadDrugs();
    } catch (err) {
      setError(err.response?.data?.error || 'Status update failed');
    }
  };

  const handleArchive = async (id) => {
    try {
      await axiosInstance.delete(`/admin/drugs/${id}`);
      setMessage('Drug archived');
      await loadDrugs();
    } catch (err) {
      setError(err.response?.data?.error || 'Archive failed');
    }
  };

  const handleBulkImport = async () => {
    setError('');
    try {
      const parsed = JSON.parse(importJson);
      const { data } = await axiosInstance.post('/admin/drugs/import', parsed);
      setMessage(`Imported ${data.importedCount} drugs as DRAFT (${data.rejectedCount} rejected).`);
      setShowImport(false);
      setImportJson('');
      await loadDrugs();
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Invalid JSON import');
    }
  };

  const handleExport = async () => {
    try {
      const { data } = await axiosInstance.get('/admin/drugs/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `samu-drugs-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError('Export failed');
    }
  };

  const openRevisions = async () => {
    try {
      const { data } = await axiosInstance.get('/admin/drugs/revisions?limit=50');
      setRevisions(data.revisions || []);
      setShowRevisions(true);
    } catch {
      setError('Failed to load revision history');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <Pill className="text-blue-600" /> Drug Database Manager
          </h1>
          <p className="text-sm text-slate-500">
            Manage MBBS pharmacology monographs, verification workflow, and bulk imports
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={openRevisions} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 flex items-center gap-1.5 hover:bg-slate-50">
            <History size={15} /> Revisions
          </button>
          <button onClick={handleExport} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 flex items-center gap-1.5 hover:bg-slate-50">
            <Download size={15} /> Export JSON
          </button>
          <button onClick={() => setShowImport(true)} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 flex items-center gap-1.5 hover:bg-slate-50">
            <UploadCloud size={15} /> Bulk Import
          </button>
          <button onClick={openCreate} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold flex items-center gap-1.5 hover:bg-blue-700">
            <Plus size={16} /> Add Drug
          </button>
        </div>
      </div>

      {message && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">{message}</div>}
      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">{error}</div>}

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2 items-center justify-between bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex flex-wrap gap-2">
          {['all', 'published', 'verified', 'under_review', 'draft', 'archived'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide border ${
                statusFilter === st ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              {st.replace('_', ' ')} ({counts[st] ?? 0})
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search generic, brand, class..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
            <tr>
              <th className="p-3">Generic Name</th>
              <th className="p-3">Class &amp; Category</th>
              <th className="p-3">Status</th>
              <th className="p-3">Verified</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="p-6 text-center text-slate-500"><RefreshCw className="inline animate-spin mr-2" size={16} />Loading...</td></tr>
            ) : drugs.length === 0 ? (
              <tr><td colSpan={5} className="p-6 text-center text-slate-500">No drugs found</td></tr>
            ) : (
              drugs.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/70">
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{d.genericName}</div>
                    <div className="text-xs text-slate-500">{(d.brandNames || []).join(', ')}</div>
                  </td>
                  <td className="p-3">
                    <div className="text-slate-800 font-medium">{d.pharmacologicalClass}</div>
                    <div className="text-xs text-slate-500">{d.category}</div>
                  </td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold border ${STATUS_BADGE[d.verificationStatus] || STATUS_BADGE.draft}`}>
                      {d.verificationStatus}
                    </span>
                  </td>
                  <td className="p-3 text-xs text-slate-500">{d.lastVerifiedAt || '—'}</td>
                  <td className="p-3 text-right space-x-1 whitespace-nowrap">
                    {d.verificationStatus !== 'published' && (
                      <button onClick={() => handleStatusChange(d.id, 'published')} className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100" title="Publish">
                        <Send size={13} className="inline mr-1" />Publish
                      </button>
                    )}
                    {d.verificationStatus === 'draft' && (
                      <button onClick={() => handleStatusChange(d.id, 'verified')} className="px-2 py-1 rounded bg-sky-50 text-sky-700 text-xs font-bold hover:bg-sky-100" title="Verify">
                        <CheckCircle2 size={13} className="inline mr-1" />Verify
                      </button>
                    )}
                    <button onClick={() => openEdit(d)} className="px-2 py-1 rounded bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200">
                      <Edit3 size={13} className="inline mr-1" />Edit
                    </button>
                    {d.verificationStatus !== 'archived' && (
                      <button onClick={() => handleArchive(d.id)} className="px-2 py-1 rounded bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100">
                        <Archive size={13} className="inline" />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-black">{editingId ? 'Edit Drug Monograph' : 'Add New Drug'}</h2>
              <button type="button" onClick={() => setShowModal(false)}><X size={20} /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Generic Name *" value={form.genericName} onChange={(e) => setForm({ ...form, genericName: e.target.value })} className="border rounded-lg p-2" />
              <input placeholder="Brand Names (comma separated)" value={form.brandNames} onChange={(e) => setForm({ ...form, brandNames: e.target.value })} className="border rounded-lg p-2" />
              <input required placeholder="Pharmacological Class *" value={form.pharmacologicalClass} onChange={(e) => setForm({ ...form, pharmacologicalClass: e.target.value })} className="border rounded-lg p-2" />
              <input placeholder="Therapeutic Class" value={form.therapeuticClass} onChange={(e) => setForm({ ...form, therapeuticClass: e.target.value })} className="border rounded-lg p-2" />
              <input placeholder="Category (e.g. Cardiovascular System)" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="border rounded-lg p-2" />
              <input placeholder="Routes (comma separated, e.g. Oral, IV)" value={form.routes} onChange={(e) => setForm({ ...form, routes: e.target.value })} className="border rounded-lg p-2" />
              <input placeholder="Strengths (comma separated)" value={form.strengths} onChange={(e) => setForm({ ...form, strengths: e.target.value })} className="border rounded-lg p-2" />
              <select value={form.verificationStatus} onChange={(e) => setForm({ ...form, verificationStatus: e.target.value })} className="border rounded-lg p-2 font-semibold">
                <option value="draft">Draft</option>
                <option value="under_review">Under Review</option>
                <option value="verified">Verified</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <textarea required rows={3} placeholder="Mechanism of Action (MOA) *" value={form.moa} onChange={(e) => setForm({ ...form, moa: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
            <textarea rows={2} placeholder="Approved Indications (semicolon separated)" value={form.indicationsApproved} onChange={(e) => setForm({ ...form, indicationsApproved: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <textarea rows={2} placeholder="Adult Dosage (reference)" value={form.adultDosage} onChange={(e) => setForm({ ...form, adultDosage: e.target.value })} className="border rounded-lg p-2" />
              <textarea rows={2} placeholder="Pediatric Dosage" value={form.pediatricDosage} onChange={(e) => setForm({ ...form, pediatricDosage: e.target.value })} className="border rounded-lg p-2" />
              <textarea rows={2} placeholder="Absolute Contraindications (semicolon separated)" value={form.contraindicationsAbsolute} onChange={(e) => setForm({ ...form, contraindicationsAbsolute: e.target.value })} className="border rounded-lg p-2" />
              <textarea rows={2} placeholder="Common Adverse Effects (semicolon separated)" value={form.adverseCommon} onChange={(e) => setForm({ ...form, adverseCommon: e.target.value })} className="border rounded-lg p-2" />
            </div>
            <input placeholder="Specific Antidote (if any)" value={form.overdoseAntidote} onChange={(e) => setForm({ ...form, overdoseAntidote: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
            <input placeholder="MBBS High-Yield Summary" value={form.highYield} onChange={(e) => setForm({ ...form, highYield: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
            <textarea rows={2} placeholder="Explain Like I'm an MBBS Student" value={form.simpleExplanation} onChange={(e) => setForm({ ...form, simpleExplanation: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
            <input placeholder="Verified Reference Source (e.g. WHO EML / DailyMed)" value={form.sourceName} onChange={(e) => setForm({ ...form, sourceName: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-lg border text-sm font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold">Save Monograph</button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Import Modal */}
      {showImport && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black">Bulk Import Drugs (JSON)</h2>
              <button onClick={() => setShowImport(false)}><X size={20} /></button>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs flex gap-2">
              <AlertTriangle size={16} className="shrink-0" />
              <span>Safety policy: Bulk-imported records are strictly saved as <strong>Draft</strong> and cannot auto-publish until verified by an admin.</span>
            </div>
            <textarea
              rows={8}
              placeholder='[{"genericName":"Losartan","pharmacologicalClass":"ARB","moa":"Blocks AT1 receptor..."}]'
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              className="w-full border rounded-lg p-3 font-mono text-xs"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowImport(false)} className="px-4 py-2 rounded-lg border text-sm font-semibold">Cancel</button>
              <button onClick={handleBulkImport} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold">Import as Draft</button>
            </div>
          </div>
        </div>
      )}

      {/* Revisions Modal */}
      {showRevisions && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto p-6 space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="text-lg font-black">Drug Database Revision History</h2>
              <button onClick={() => setShowRevisions(false)}><X size={20} /></button>
            </div>
            {revisions.length === 0 ? (
              <p className="text-sm text-slate-500">No revisions logged yet.</p>
            ) : (
              revisions.map((r) => (
                <div key={r.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50 text-xs flex justify-between">
                  <div>
                    <span className="font-bold text-slate-900">{r.drugName}</span> — <span className="font-semibold text-blue-700">{r.action}</span>
                    {r.nextStatus && <span className="ml-1 text-slate-500">({r.prevStatus || '—'} → {r.nextStatus})</span>}
                    <div className="text-slate-500 mt-0.5">By: {r.adminEmail}</div>
                  </div>
                  <div className="text-slate-400">{new Date(r.timestamp).toLocaleString()}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
