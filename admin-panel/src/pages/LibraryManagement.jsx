import React, { useState, useEffect, useCallback } from 'react';
import {
  Film, FolderPlus, Plus, Edit3, Trash2, Eye, Search, X,
  ArrowUp, ArrowDown, Check, Lock, Globe, BookOpen, Sparkles, Stethoscope
} from 'lucide-react';
import axiosInstance from '../services/axiosInstance';

const RESOURCE_TYPES = ['video', 'pdf', 'book', 'ppt', 'document', 'note', 'image'];
const YEARS = ['All Years', '1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', '6th Year / CRMI'];

const EMPTY_FORM = {
  title: '',
  description: '',
  resourceType: 'video',
  categoryId: '',
  provider: 'Marrow',
  faculty: '',
  sourceUrl: '',
  subtitleUrl: '',
  thumbnail: '',
  duration: '',
  fileSize: '',
  year: 'All Years',
  courseId: '',
  subjectId: '',
  subjectName: '',
  topicIds: [],
  topicNames: [],
  relatedMcqIds: [],
  relatedResourceIds: [],
  relatedClinicalCaseIds: [],
  isPremium: false,
  isPublished: true,
};

export default function LibraryManagement() {
  const [tab, setTab] = useState('resources'); // 'resources' | 'categories'
  const [categories, setCategories] = useState([]);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [filterType, setFilterType] = useState('all');

  // Category Form
  const [catName, setCatName] = useState('');
  const [catProvider, setCatProvider] = useState('');
  const [editingCat, setEditingCat] = useState(null);

  // Resource Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [previewItem, setPreviewItem] = useState(null);

  // Relationship Picker State
  const [courses, setCourses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [pickerTab, setPickerTab] = useState('topics'); // 'topics' | 'mcqs' | 'resources' | 'cases'
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerResults, setPickerResults] = useState([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, rRes, crsRes] = await Promise.all([
        axiosInstance.get('/library/admin/categories'),
        axiosInstance.get('/library/admin/resources?limit=100'),
        axiosInstance.get('/library/admin/picker?type=courses'),
      ]);
      setCategories(cRes.data?.categories || []);
      setResources(rRes.data?.items || []);
      setCourses(crsRes.data?.items || []);
    } catch (err) {
      console.error('Library load error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Load subjects when courseId changes
  useEffect(() => {
    if (!modalOpen) return;
    axiosInstance
      .get(`/library/admin/picker?type=subjects&courseId=${encodeURIComponent(form.courseId || '')}`)
      .then((res) => setSubjects(res.data?.items || []))
      .catch(() => {});
  }, [modalOpen, form.courseId]);

  // Relationship picker live search
  useEffect(() => {
    if (!modalOpen) return;
    const t = setTimeout(() => {
      const params = new URLSearchParams({
        type: pickerTab,
        q: pickerQuery,
        subjectId: form.subjectId || '',
      });
      axiosInstance
        .get(`/library/admin/picker?${params.toString()}`)
        .then((res) => setPickerResults(res.data?.items || []))
        .catch(() => setPickerResults([]));
    }, 220);
    return () => clearTimeout(t);
  }, [modalOpen, pickerTab, pickerQuery, form.subjectId]);

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      if (editingCat) {
        await axiosInstance.patch(`/library/admin/categories/${editingCat.id}`, {
          name: catName.trim(),
          provider: catProvider.trim() || catName.trim(),
        });
      } else {
        await axiosInstance.post('/library/admin/categories', {
          name: catName.trim(),
          provider: catProvider.trim() || catName.trim(),
        });
      }
      setCatName('');
      setCatProvider('');
      setEditingCat(null);
      loadAll();
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  const handleMoveCategory = async (idx, dir) => {
    const next = [...categories];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setCategories(next);
    try {
      await axiosInstance.patch('/library/admin/categories/reorder', {
        orderedIds: next.map((c) => c.id),
      });
    } catch {
      loadAll();
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!window.confirm('Delete this library category?')) return;
    await axiosInstance.delete(`/library/admin/categories/${id}`);
    loadAll();
  };

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      categoryId: categories[0]?.id || '',
      provider: categories[0]?.provider || 'Marrow',
    });
    setModalOpen(true);
  };

  const openEditModal = (r) => {
    setEditingId(r.id);
    setForm({ ...EMPTY_FORM, ...r });
    setModalOpen(true);
  };

  const handleSaveResource = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await axiosInstance.patch(`/library/admin/resources/${editingId}`, form);
      } else {
        await axiosInstance.post('/library/admin/resources', form);
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteResource = async (id) => {
    if (!window.confirm('Delete this library resource?')) return;
    await axiosInstance.delete(`/library/admin/resources/${id}`);
    loadAll();
  };

  const toggleLinkItem = (item) => {
    if (pickerTab === 'topics') {
      const exists = form.topicIds.includes(item.id);
      setForm((prev) => ({
        ...prev,
        topicIds: exists ? prev.topicIds.filter((x) => x !== item.id) : [...prev.topicIds, item.id],
        topicNames: exists
          ? prev.topicNames.filter((n) => n !== item.title)
          : Array.from(new Set([...prev.topicNames, item.title])),
      }));
    } else if (pickerTab === 'mcqs') {
      const exists = form.relatedMcqIds.includes(item.id);
      setForm((prev) => ({
        ...prev,
        relatedMcqIds: exists ? prev.relatedMcqIds.filter((x) => x !== item.id) : [...prev.relatedMcqIds, item.id],
      }));
    } else if (pickerTab === 'resources') {
      const exists = form.relatedResourceIds.includes(item.id);
      setForm((prev) => ({
        ...prev,
        relatedResourceIds: exists ? prev.relatedResourceIds.filter((x) => x !== item.id) : [...prev.relatedResourceIds, item.id],
      }));
    } else if (pickerTab === 'cases') {
      const exists = form.relatedClinicalCaseIds.includes(item.id);
      setForm((prev) => ({
        ...prev,
        relatedClinicalCaseIds: exists
          ? prev.relatedClinicalCaseIds.filter((x) => x !== item.id)
          : [...prev.relatedClinicalCaseIds, item.id],
      }));
    }
  };

  const filteredResources = resources.filter((r) => {
    if (filterCat !== 'all' && r.categoryId !== filterCat) return false;
    if (filterType !== 'all' && r.resourceType !== filterType) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        r.title?.toLowerCase().includes(q) ||
        r.provider?.toLowerCase().includes(q) ||
        r.subjectName?.toLowerCase().includes(q) ||
        r.faculty?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <Film className="text-indigo-600" size={26} />
            Medical Library Management
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage lectures, books, PDFs, categories, and integrated Topic / MCQ / Clinical Case relationships.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab('resources')}
            className={`px-4 py-2 rounded-xl text-sm font-bold ${tab === 'resources' ? 'bg-indigo-600 text-white' : 'bg-white border text-slate-700'}`}
          >
            Resources ({resources.length})
          </button>
          <button
            onClick={() => setTab('categories')}
            className={`px-4 py-2 rounded-xl text-sm font-bold ${tab === 'categories' ? 'bg-indigo-600 text-white' : 'bg-white border text-slate-700'}`}
          >
            Categories ({categories.length})
          </button>
          <button
            onClick={openAddModal}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-1.5"
          >
            <Plus size={16} /> Add Resource
          </button>
        </div>
      </div>

      {tab === 'categories' ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
          <form onSubmit={handleSaveCategory} className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-bold text-slate-600 mb-1">Category Name</label>
              <input
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g., Marrow Lectures"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                required
              />
            </div>
            <div className="flex-1 min-w-[180px]">
              <label className="block text-xs font-bold text-slate-600 mb-1">Provider Label</label>
              <input
                type="text"
                value={catProvider}
                onChange={(e) => setCatProvider(e.target.value)}
                placeholder="e.g., Marrow"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold flex items-center gap-1.5">
              <FolderPlus size={15} /> {editingCat ? 'Update Category' : 'Add Category'}
            </button>
            {editingCat && (
              <button
                type="button"
                onClick={() => { setEditingCat(null); setCatName(''); setCatProvider(''); }}
                className="px-3 py-2 rounded-xl border text-sm font-semibold"
              >
                Cancel
              </button>
            )}
          </form>

          <div className="divide-y divide-slate-100">
            {categories.map((c, idx) => (
              <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-900">{c.name}</div>
                  <div className="text-xs text-slate-500">Provider: {c.provider} · Order: {c.sortOrder}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => handleMoveCategory(idx, -1)} className="p-1.5 rounded-lg border hover:bg-slate-50" title="Move Up">
                    <ArrowUp size={14} />
                  </button>
                  <button onClick={() => handleMoveCategory(idx, 1)} className="p-1.5 rounded-lg border hover:bg-slate-50" title="Move Down">
                    <ArrowDown size={14} />
                  </button>
                  <button
                    onClick={() => { setEditingCat(c); setCatName(c.name); setCatProvider(c.provider || ''); }}
                    className="p-1.5 rounded-lg border text-indigo-600 hover:bg-indigo-50"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button onClick={() => handleDeleteCategory(c.id)} className="p-1.5 rounded-lg border text-rose-600 hover:bg-rose-50">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={16} className="absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, provider, faculty, subject..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm">
              <option value="all">All Categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm">
              <option value="all">All Types</option>
              {RESOURCE_TYPES.map((t) => <option key={t} value={t}>{t.toUpperCase()}</option>)}
            </select>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500 py-8 text-center">Loading library resources...</p>
          ) : filteredResources.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No resources found. Click &quot;Add Resource&quot; to publish lectures, PDFs, or books.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredResources.map((r) => (
                <div key={r.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold uppercase">{r.resourceType}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">{r.provider}</span>
                      {r.isPremium ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold flex items-center gap-1"><Lock size={10} /> Pro</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold flex items-center gap-1"><Globe size={10} /> Free</span>
                      )}
                      {r.isPublished === false && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-bold">Draft</span>
                      )}
                    </div>
                    <div className="font-bold text-slate-900 mt-1">{r.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {[r.subjectName, r.year, `${r.topicIds?.length || 0} Topics`, `${r.relatedMcqIds?.length || 0} MCQs`, `${r.relatedResourceIds?.length || 0} Resources`, `${r.relatedClinicalCaseIds?.length || 0} Cases`].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => setPreviewItem(r)} className="p-2 rounded-lg border text-slate-600 hover:bg-slate-50" title="Preview">
                      <Eye size={15} />
                    </button>
                    <button onClick={() => openEditModal(r)} className="p-2 rounded-lg border text-indigo-600 hover:bg-indigo-50" title="Edit">
                      <Edit3 size={15} />
                    </button>
                    <button onClick={() => handleDeleteResource(r.id)} className="p-2 rounded-lg border text-rose-600 hover:bg-rose-50" title="Delete">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Resource Modal with Visual Relationship Picker */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-black text-slate-900">{editingId ? 'Edit Library Resource' : 'Add Library Resource'}</h2>
              <button onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X size={18} /></button>
            </div>

            <form onSubmit={handleSaveResource} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Title *</label>
                  <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" placeholder="e.g., Marrow Pathology — Inflammation" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Category *</label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => {
                      const cat = categories.find((c) => c.id === e.target.value);
                      setForm({ ...form, categoryId: e.target.value, provider: cat?.provider || form.provider });
                    }}
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                  >
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Resource Type</label>
                  <select value={form.resourceType} onChange={(e) => setForm({ ...form, resourceType: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm">
                    {RESOURCE_TYPES.map((t) => <option key={t} value={t}>{t.toUpperCase()}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Faculty / Source</label>
                  <input type="text" value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" placeholder="e.g., Dr. Ila Jain / Dr. Najeeb" />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">Source URL * (MP4, HLS .m3u8, PDF URL, or telegram://default/MESSAGE_ID)</label>
                  <input type="text" required value={form.sourceUrl} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" placeholder="https://.../lecture.m3u8 or telegram://default/1234" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Thumbnail URL</label>
                  <input type="text" value={form.thumbnail} onChange={(e) => setForm({ ...form, thumbnail: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Subtitle (.vtt) URL (Optional)</label>
                  <input type="text" value={form.subtitleUrl} onChange={(e) => setForm({ ...form, subtitleUrl: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Duration (Videos) or File Size (PDFs)</label>
                  <input
                    type="text"
                    value={form.resourceType === 'video' ? form.duration : form.fileSize}
                    onChange={(e) => setForm(form.resourceType === 'video' ? { ...form, duration: e.target.value } : { ...form, fileSize: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                    placeholder={form.resourceType === 'video' ? '45:20' : '12.4 MB'}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">MBBS Year</label>
                  <select value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm">
                    {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Course</label>
                  <select value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value, subjectId: '' })} className="w-full px-3 py-2 rounded-xl border text-sm">
                    <option value="">Select Course...</option>
                    {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Subject</label>
                  <select
                    value={form.subjectId}
                    onChange={(e) => {
                      const sub = subjects.find((s) => s.id === e.target.value);
                      setForm({ ...form, subjectId: e.target.value, subjectName: sub?.title || '' });
                    }}
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                  >
                    <option value="">Select Subject...</option>
                    {subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Description</label>
                <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-sm" />
              </div>

              {/* Visual Relationship Picker */}
              <div className="border border-indigo-200 bg-indigo-50/40 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-xs font-black text-indigo-900 uppercase tracking-wider">
                    Integrated Learning Relationships (Search &amp; Click to Link)
                  </div>
                  <div className="flex gap-1.5 flex-wrap">
                    {[
                      { k: 'topics', label: `Topics (${form.topicIds.length})`, icon: BookOpen },
                      { k: 'mcqs', label: `MCQs (${form.relatedMcqIds.length})`, icon: Sparkles },
                      { k: 'resources', label: `Books/Videos (${form.relatedResourceIds.length})`, icon: Film },
                      { k: 'cases', label: `Cases (${form.relatedClinicalCaseIds.length})`, icon: Stethoscope },
                    ].map((t) => (
                      <button
                        key={t.k}
                        type="button"
                        onClick={() => { setPickerTab(t.k); setPickerQuery(''); }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${pickerTab === t.k ? 'bg-indigo-600 text-white' : 'bg-white border text-slate-700'}`}
                      >
                        <t.icon size={12} /> {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  type="text"
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder={`Search existing ${pickerTab} by name or text...`}
                  className="w-full px-3 py-2 rounded-xl border bg-white text-sm"
                />

                <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 bg-white rounded-xl border">
                  {pickerResults.length === 0 ? (
                    <div className="p-3 text-xs text-slate-400 text-center">No matching {pickerTab} found.</div>
                  ) : pickerResults.map((item) => {
                    const isLinked =
                      (pickerTab === 'topics' && form.topicIds.includes(item.id)) ||
                      (pickerTab === 'mcqs' && form.relatedMcqIds.includes(item.id)) ||
                      (pickerTab === 'resources' && form.relatedResourceIds.includes(item.id)) ||
                      (pickerTab === 'cases' && form.relatedClinicalCaseIds.includes(item.id));
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleLinkItem(item)}
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 hover:bg-slate-50 ${isLinked ? 'bg-indigo-50 font-bold text-indigo-900' : 'text-slate-700'}`}
                      >
                        <span className="truncate">{item.title || item.question}</span>
                        {isLinked && <Check size={14} className="text-indigo-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} />
                  Published (Visible to students)
                </label>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={form.isPremium} onChange={(e) => setForm({ ...form, isPremium: e.target.checked })} />
                  Premium (Requires Pro Subscription)
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border text-sm font-semibold">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold">
                  {saving ? 'Saving...' : 'Save Resource'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-slate-900">{previewItem.title}</h3>
              <button onClick={() => setPreviewItem(null)} className="p-1 rounded-lg hover:bg-slate-100"><X size={18} /></button>
            </div>
            {previewItem.resourceType === 'video' ? (
              <video src={previewItem.sourceUrl} controls className="w-full rounded-xl bg-black max-h-80" />
            ) : (
              <iframe title="Preview" src={previewItem.sourceUrl} className="w-full h-96 rounded-xl border" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
