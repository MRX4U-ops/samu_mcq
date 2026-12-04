import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles, FileText, CheckCircle2, XCircle, Trash2, Edit3,
  RefreshCw, Loader2, Upload, Play, ShieldCheck, AlertTriangle, Plus
} from 'lucide-react';
import axiosInstance from '../services/axiosInstance';

const LectureMcqManagement = () => {
  const [videos, setVideos] = useState([]);
  const [topics, setTopics] = useState([]);
  const [selectedTopicId, setSelectedTopicId] = useState('all');
  const [searchVideo, setSearchVideo] = useState('');
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [record, setRecord] = useState(null);
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [loadingRecord, setLoadingRecord] = useState(false);
  const [toast, setToast] = useState(null);

  // Transcript & Generation state
  const [transcriptText, setTranscriptText] = useState('');
  const [savingTranscript, setSavingTranscript] = useState(false);
  const [transcribing, setTranscribing] = useState(false);

  const [genCount, setGenCount] = useState(10);
  const [genDifficulty, setGenDifficulty] = useState('mixed');
  const [genFormat, setGenFormat] = useState('mixed');
  const [genAutoPublish, setGenAutoPublish] = useState(false);
  const [generating, setGenerating] = useState(false);

  // PYQ Import modal
  const [showPyqModal, setShowPyqModal] = useState(false);
  const [pyqJson, setPyqJson] = useState('');
  const [importingPyq, setImportingPyq] = useState(false);

  // Edit MCQ modal
  const [editingMcq, setEditingMcq] = useState(null);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  };

  const loadVideos = async (topicId = selectedTopicId) => {
    setLoadingVideos(true);
    try {
      const qs = topicId && topicId !== 'all' ? `?topicId=${encodeURIComponent(topicId)}` : '';
      const { data } = await axiosInstance.get(`/lecture-mcqs/admin/videos${qs}`);
      setVideos(data.videos || []);
      if (Array.isArray(data.topics) && data.topics.length > 0) {
        setTopics(data.topics);
      }
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to load lecture videos', 'error');
    } finally {
      setLoadingVideos(false);
    }
  };

  useEffect(() => {
    loadVideos('all');
  }, []);

  // Auto-poll processingStatus while transcribing/analyzing/generating in background
  useEffect(() => {
    const st = record?.processingStatus?.state;
    if (!selectedVideo || !['transcribing', 'analyzing', 'generating'].includes(st)) return;
    const t = setInterval(async () => {
      try {
        const qs = new URLSearchParams({
          title: selectedVideo.title || '',
          subjectName: selectedVideo.subjectName || '',
        });
        const { data } = await axiosInstance.get(
          `/lecture-mcqs/admin/video/${encodeURIComponent(selectedVideo.videoId)}?${qs.toString()}`
        );
        setRecord(data);
        if (data.transcript?.text) setTranscriptText(data.transcript.text);
        if (data.processingStatus?.state === 'ready') {
          notify('Lecture transcription & topic map ready!');
        } else if (data.processingStatus?.state === 'error') {
          notify(data.processingStatus?.error || 'Lecture processing failed', 'error');
        }
      } catch {}
    }, 4000);
    return () => clearInterval(t);
  }, [record?.processingStatus?.state, selectedVideo?.videoId]);

  const loadVideoRecord = async (vidObj) => {
    if (!vidObj) return;
    setSelectedVideo(vidObj);
    setLoadingRecord(true);
    try {
      const qs = new URLSearchParams({
        title: vidObj.title || '',
        subjectName: vidObj.subjectName || '',
      });
      const { data } = await axiosInstance.get(
        `/lecture-mcqs/admin/video/${encodeURIComponent(vidObj.videoId)}?${qs.toString()}`
      );
      setRecord(data);
      setTranscriptText(data.transcript?.text || '');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to load lecture record', 'error');
    } finally {
      setLoadingRecord(false);
    }
  };

  const filteredVideos = useMemo(() => {
    const q = searchVideo.trim().toLowerCase();
    return videos.filter((v) => {
      if (!q) return true;
      return (
        (v.title || '').toLowerCase().includes(q) ||
        (v.subjectName || '').toLowerCase().includes(q) ||
        (v.videoId || '').toLowerCase().includes(q)
      );
    });
  }, [videos, searchVideo]);

  const handleSaveTranscript = async () => {
    if (!selectedVideo || !transcriptText.trim()) return;
    setSavingTranscript(true);
    try {
      const { data } = await axiosInstance.put(
        `/lecture-mcqs/admin/video/${encodeURIComponent(selectedVideo.videoId)}/transcript`,
        {
          transcriptText,
          title: selectedVideo.title,
          subjectName: selectedVideo.subjectName,
          analyze: true,
        }
      );
      setRecord(data);
      notify('Transcript saved & topic map extracted!');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to analyze transcript', 'error');
    } finally {
      setSavingTranscript(false);
    }
  };

  const handleAutoTranscribe = async () => {
    if (!selectedVideo) return;
    setTranscribing(true);
    try {
      const { data } = await axiosInstance.post(
        `/lecture-mcqs/admin/video/${encodeURIComponent(selectedVideo.videoId)}/analyze`,
        {
          title: selectedVideo.title,
          subjectName: selectedVideo.subjectName,
        }
      );
      if (data.record) {
        setRecord(data.record);
        setTranscriptText(data.record.transcript?.text || '');
        notify('Lecture analyzed successfully!');
      } else {
        setRecord((prev) => ({
          ...(prev || {}),
          processingStatus: { state: 'transcribing', step: 'Extracting lecture audio & running Whisper STT...', error: '' },
        }));
        notify('Audio transcription started in background — status will auto-update.');
      }
    } catch (err) {
      notify(err.response?.data?.message || 'Transcription failed', 'error');
    } finally {
      setTranscribing(false);
    }
  };

  const handleGenerate = async () => {
    if (!selectedVideo) return;
    setGenerating(true);
    try {
      const { data } = await axiosInstance.post(
        `/lecture-mcqs/admin/video/${encodeURIComponent(selectedVideo.videoId)}/generate`,
        {
          count: Number(genCount) || 10,
          difficulty: genDifficulty,
          format: genFormat,
          autoPublish: genAutoPublish,
          meta: {
            title: selectedVideo.title,
            subjectName: selectedVideo.subjectName,
          },
        }
      );
      notify(`Generated ${data.addedCount} topic-verified MCQs (${data.rejectedCount} filtered out).`);
      await loadVideoRecord(selectedVideo);
    } catch (err) {
      notify(err.response?.data?.message || 'Generation failed', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handlePyqImport = async () => {
    if (!selectedVideo || !pyqJson.trim()) return;
    setImportingPyq(true);
    try {
      const parsed = JSON.parse(pyqJson);
      const items = Array.isArray(parsed) ? parsed : (parsed.items || []);
      const { data } = await axiosInstance.post(
        `/lecture-mcqs/admin/video/${encodeURIComponent(selectedVideo.videoId)}/pyq-import`,
        {
          items,
          autoPublish: true,
          meta: {
            title: selectedVideo.title,
            subjectName: selectedVideo.subjectName,
          },
        }
      );
      notify(`Imported ${data.addedCount} PYQs (${data.rejectedCount} rejected by Strict Topic Matcher).`);
      setShowPyqModal(false);
      setPyqJson('');
      await loadVideoRecord(selectedVideo);
    } catch (err) {
      notify(err.response?.data?.message || err.message || 'Invalid JSON or import failed', 'error');
    } finally {
      setImportingPyq(false);
    }
  };

  const handleBulkAction = async (action, ids = null) => {
    if (!selectedVideo) return;
    try {
      await axiosInstance.post(
        `/lecture-mcqs/admin/video/${encodeURIComponent(selectedVideo.videoId)}/mcqs/bulk-action`,
        { action, ids }
      );
      notify(`Bulk action "${action}" applied.`);
      await loadVideoRecord(selectedVideo);
    } catch (err) {
      notify(err.response?.data?.message || 'Action failed', 'error');
    }
  };

  const handleSaveEditMcq = async (e) => {
    e.preventDefault();
    if (!selectedVideo || !editingMcq) return;
    try {
      await axiosInstance.put(
        `/lecture-mcqs/admin/video/${encodeURIComponent(selectedVideo.videoId)}/mcqs/${editingMcq.id}`,
        editingMcq
      );
      setEditingMcq(null);
      notify('MCQ updated!');
      await loadVideoRecord(selectedVideo);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to update MCQ', 'error');
    }
  };

  const handleDeleteMcq = async (mcqId) => {
    if (!selectedVideo || !window.confirm('Delete this MCQ permanently?')) return;
    try {
      await axiosInstance.delete(
        `/lecture-mcqs/admin/video/${encodeURIComponent(selectedVideo.videoId)}/mcqs/${mcqId}`
      );
      notify('MCQ deleted.');
      await loadVideoRecord(selectedVideo);
    } catch (err) {
      notify('Delete failed', 'error');
    }
  };

  const mcqs = record?.mcqs || [];
  const publishedCount = mcqs.filter((m) => m.reviewStatus === 'published').length;
  const pyqCount = mcqs.filter((m) => m.questionType === 'verified_pyq').length;

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg font-bold text-sm text-white ${
            toast.type === 'error' ? 'bg-rose-600' : 'bg-emerald-600'
          }`}
        >
          {toast.msg}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900">Lecture MCQ Management</h2>
          <p className="text-sm text-slate-500">
            Transcribe lectures, extract strict topic maps, generate FMGE MCQs, and import verified PYQs per video.
          </p>
        </div>
        <button
          onClick={() => loadVideos(selectedTopicId)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="w-4 h-4" /> Refresh Videos
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Lecture Video Picker */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 h-fit">
          <h3 className="font-extrabold text-slate-900 text-sm">1. Select Lecture Video</h3>
          <select
            value={selectedTopicId}
            onChange={(e) => {
              setSelectedTopicId(e.target.value);
              loadVideos(e.target.value);
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
          >
            <option value="all">All Subject Folders</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>{t.title}</option>
            ))}
          </select>

          <input
            type="text"
            value={searchVideo}
            onChange={(e) => setSearchVideo(e.target.value)}
            placeholder="Filter video title (e.g. Absorption)..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />

          <div className="max-h-[480px] overflow-y-auto space-y-1.5 pr-1">
            {loadingVideos ? (
              <div className="text-sm text-slate-500 py-6 text-center">Loading lectures...</div>
            ) : filteredVideos.length === 0 ? (
              <div className="text-sm text-slate-400 py-6 text-center">No matching videos found.</div>
            ) : (
              filteredVideos.map((v) => {
                const active = selectedVideo?.videoId === v.videoId;
                return (
                  <button
                    key={v.videoId}
                    type="button"
                    onClick={() => loadVideoRecord(v)}
                    className={`w-full text-left p-2.5 rounded-xl border transition ${
                      active
                        ? 'bg-indigo-50 border-indigo-400 text-indigo-950'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    <div className="text-xs font-extrabold line-clamp-2">{v.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex justify-between">
                      <span>{v.subjectName || v.sourceType}</span>
                      <span>{v.videoId}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Transcript, Topic Map, Generator & Question Bank */}
        <div className="lg:col-span-8 space-y-5">
          {!selectedVideo ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 font-semibold">
              Select a lecture video on the left to manage its transcript, topic map, and FMGE MCQs.
            </div>
          ) : loadingRecord ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 font-semibold flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin" /> Loading lecture data...
            </div>
          ) : (
            <>
              {/* Transcript & Topic Map Card */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-slate-900">{record?.title || selectedVideo.title}</h3>
                    <div className="text-xs text-slate-500">
                      Status: <strong className="text-indigo-700">{record?.processingStatus?.state || 'idle'}</strong>
                      {record?.processingStatus?.step ? ` — ${record.processingStatus.step}` : ''}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => loadVideoRecord(selectedVideo)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700"
                    >
                      Refresh Status
                    </button>
                    <button
                      type="button"
                      disabled={transcribing}
                      onClick={handleAutoTranscribe}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold disabled:opacity-50"
                    >
                      {transcribing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                      Auto-Transcribe &amp; Analyze
                    </button>
                  </div>
                </div>

                <textarea
                  rows={5}
                  value={transcriptText}
                  onChange={(e) => setTranscriptText(e.target.value)}
                  placeholder="Paste or edit lecture transcript here, then click Save & Extract Topic Map..."
                  className="w-full p-3 rounded-xl border border-slate-200 text-xs font-mono"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={savingTranscript || !transcriptText.trim()}
                    onClick={handleSaveTranscript}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {savingTranscript ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                    Save Transcript &amp; Extract Topic Map
                  </button>

                  {record?.topicMap?.subtopics?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {record.topicMap.subtopics.slice(0, 8).map((s, i) => (
                        <span key={i} className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[11px] font-bold">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Batch Generate & PYQ Import Card */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-600" /> Generate Topic-Specific FMGE MCQs
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowPyqModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-800 text-xs font-bold"
                  >
                    <Upload className="w-3.5 h-3.5" /> Import Verified FMGE PYQs
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Batch Count</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={genCount}
                      onChange={(e) => setGenCount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Difficulty</label>
                    <select
                      value={genDifficulty}
                      onChange={(e) => setGenDifficulty(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                    >
                      <option value="mixed">Mixed</option>
                      <option value="easy">Easy</option>
                      <option value="moderate">Moderate</option>
                      <option value="difficult">Difficult</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Format</label>
                    <select
                      value={genFormat}
                      onChange={(e) => setGenFormat(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                    >
                      <option value="mixed">Mixed</option>
                      <option value="single_best">Single Best Answer</option>
                      <option value="clinical_vignette">Clinical Vignette</option>
                      <option value="conceptual">Conceptual</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer pb-2">
                      <input
                        type="checkbox"
                        checked={genAutoPublish}
                        onChange={(e) => setGenAutoPublish(e.target.checked)}
                      />
                      Auto-Publish
                    </label>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={generating}
                  onClick={handleGenerate}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white text-sm font-extrabold disabled:opacity-50"
                >
                  {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {generating ? 'Generating & Verifying Topic Relevance...' : `Generate ${genCount} Lecture MCQs`}
                </button>
              </div>

              {/* Question Bank List */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-extrabold text-slate-900">
                    Questions ({mcqs.length}) · Published: {publishedCount} · Verified PYQs: {pyqCount}
                  </div>
                  {mcqs.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleBulkAction('publish')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                      >
                        Publish All Approved/Pending
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkAction('unpublish')}
                        className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-800 text-xs font-bold"
                      >
                        Unpublish All
                      </button>
                    </div>
                  )}
                </div>

                {mcqs.length === 0 ? (
                  <div className="text-sm text-slate-400 py-4">No questions yet for this video.</div>
                ) : (
                  <div className="space-y-3">
                    {mcqs.map((q, idx) => (
                      <div key={q.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-black text-slate-700">#{idx + 1}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                q.reviewStatus === 'published'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : q.reviewStatus === 'rejected'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {q.reviewStatus}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">
                              {q.questionType === 'verified_pyq' ? `PYQ ${q.fmgeYear || ''}` : 'Original FMGE'}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-bold">
                              Relevance: {q.relevanceScore}%
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {q.reviewStatus !== 'published' && (
                              <button
                                type="button"
                                onClick={() => handleBulkAction('publish', [q.id])}
                                className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                title="Publish"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingMcq({ ...q })}
                              className="p-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100"
                              title="Edit"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMcq(q.id)}
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="text-sm font-bold text-slate-900">{q.question}</div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                          {(q.options || []).map((opt, oi) => (
                            <div
                              key={oi}
                              className={`px-2.5 py-1.5 rounded-lg border ${
                                oi === q.correctIndex
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-bold'
                                  : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              {['A', 'B', 'C', 'D'][oi]}. {opt}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* PYQ Import Modal */}
      {showPyqModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-5 space-y-4">
            <h3 className="font-black text-slate-900 text-lg">Import Verified FMGE PYQs</h3>
            <p className="text-xs text-slate-500">
              Paste a JSON array of verified PYQs (`question`, `options`, `correctIndex`, `fmgeYear`, `source`, `explanation`, `questionType: "verified_pyq"`). Each question is checked by the Strict Topic Matching Engine before attaching.
            </p>
            <textarea
              rows={8}
              value={pyqJson}
              onChange={(e) => setPyqJson(e.target.value)}
              placeholder='[{"question":"...","options":["A","B","C","D"],"correctIndex":0,"fmgeYear":2023,"source":"Authorised FMGE Recall","questionType":"verified_pyq","explanation":"..."}]'
              className="w-full p-3 rounded-xl border border-slate-200 text-xs font-mono"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPyqModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={importingPyq}
                onClick={handlePyqImport}
                className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold"
              >
                {importingPyq ? 'Importing...' : 'Verify & Import'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit MCQ Modal */}
      {editingMcq && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveEditMcq} className="bg-white rounded-2xl max-w-xl w-full p-5 space-y-3 max-h-[90vh] overflow-y-auto">
            <h3 className="font-black text-slate-900 text-lg">Edit Lecture MCQ</h3>
            <input
              type="text"
              value={editingMcq.subtopic || ''}
              onChange={(e) => setEditingMcq({ ...editingMcq, subtopic: e.target.value })}
              placeholder="Subtopic"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <textarea
              rows={3}
              value={editingMcq.question || ''}
              onChange={(e) => setEditingMcq({ ...editingMcq, question: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            {(editingMcq.options || []).map((opt, oi) => (
              <div key={oi} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="correctIdx"
                  checked={Number(editingMcq.correctIndex) === oi}
                  onChange={() => setEditingMcq({ ...editingMcq, correctIndex: oi })}
                />
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => {
                    const next = [...editingMcq.options];
                    next[oi] = e.target.value;
                    setEditingMcq({ ...editingMcq, options: next });
                  }}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-sm"
                />
              </div>
            ))}
            <textarea
              rows={3}
              value={editingMcq.explanation?.coreConcept || editingMcq.explanation?.summary || ''}
              onChange={(e) =>
                setEditingMcq({
                  ...editingMcq,
                  explanation: { ...(editingMcq.explanation || {}), coreConcept: e.target.value, summary: e.target.value },
                })
              }
              placeholder="Explanation"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingMcq(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default LectureMcqManagement;
