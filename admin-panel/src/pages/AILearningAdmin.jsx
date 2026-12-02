import React, { useState, useEffect, useCallback } from 'react';
import { BrainCircuit, Save, Activity, Users, Bell, Sparkles } from 'lucide-react';
import axiosInstance from '../services/axiosInstance';

export default function AILearningAdmin() {
  const [config, setConfig] = useState({
    aiEnabled: true,
    explanationsEnabled: true,
    learningPathEnabled: true,
    studyPlannerEnabled: true,
    providerPriority: 'groq_then_hf',
    dailyLimitPerUser: 40,
  });
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, aRes] = await Promise.all([
        axiosInstance.get('/learning/admin/config'),
        axiosInstance.get('/learning/admin/analytics'),
      ]);
      if (cRes.data?.config) setConfig(cRes.data.config);
      if (aRes.data) setAnalytics(aRes.data);
    } catch (err) {
      console.error('AI Learning Admin load error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await axiosInstance.put('/learning/admin/config', config);
      if (data?.config) setConfig(data.config);
      alert('AI & Learning configuration saved.');
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-slate-500 text-sm font-bold">Loading AI &amp; Learning Ecosystem controls...</div>;
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2.5">
          <BrainCircuit className="text-indigo-600" size={26} />
          AI &amp; Personalised Learning Controls
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage AI feature flags, usage limits, cache efficiency, study planner engagement, and reminder adoption.
        </p>
      </div>

      {/* Analytics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border p-4">
          <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5"><Sparkles size={14} className="text-indigo-600" /> AI Calls Logged</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{analytics?.aiStats?.totalCalls || 0}</div>
          <div className="text-xs text-emerald-600 font-semibold mt-0.5">{analytics?.aiStats?.cacheHitRate || 0}% Cache Hit Rate</div>
        </div>
        <div className="bg-white rounded-2xl border p-4">
          <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5"><Users size={14} className="text-sky-600" /> Active Learners</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{analytics?.engagement?.activeLearners || 0}</div>
          <div className="text-xs text-slate-500 mt-0.5">With learning paths / plans</div>
        </div>
        <div className="bg-white rounded-2xl border p-4">
          <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5"><Activity size={14} className="text-emerald-600" /> Study Tasks</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{analytics?.engagement?.completedTasks || 0} / {analytics?.engagement?.totalTasks || 0}</div>
          <div className="text-xs text-slate-500 mt-0.5">Completed / Total</div>
        </div>
        <div className="bg-white rounded-2xl border p-4">
          <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5"><Bell size={14} className="text-amber-600" /> Reminders Active</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{analytics?.engagement?.remindersEnabledCount || 0}</div>
          <div className="text-xs text-slate-500 mt-0.5">Students with reminders on</div>
        </div>
      </div>

      {/* Configuration Form */}
      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <h2 className="text-base font-black text-slate-900">Feature Flags &amp; Quota Limits</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm font-semibold">
          <label className="flex items-center gap-2.5 p-3 rounded-xl border bg-slate-50">
            <input type="checkbox" checked={config.aiEnabled} onChange={(e) => setConfig({ ...config, aiEnabled: e.target.checked })} />
            Enable AI Ecosystem Globally
          </label>
          <label className="flex items-center gap-2.5 p-3 rounded-xl border bg-slate-50">
            <input type="checkbox" checked={config.explanationsEnabled} onChange={(e) => setConfig({ ...config, explanationsEnabled: e.target.checked })} />
            Enable MCQ AI Explanations
          </label>
          <label className="flex items-center gap-2.5 p-3 rounded-xl border bg-slate-50">
            <input type="checkbox" checked={config.learningPathEnabled} onChange={(e) => setConfig({ ...config, learningPathEnabled: e.target.checked })} />
            Enable AI Personal Learning Path
          </label>
          <label className="flex items-center gap-2.5 p-3 rounded-xl border bg-slate-50">
            <input type="checkbox" checked={config.studyPlannerEnabled} onChange={(e) => setConfig({ ...config, studyPlannerEnabled: e.target.checked })} />
            Enable Smart Study Planner &amp; Reminders
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Provider Priority Chain (Server-side keys only)</label>
            <select
              value={config.providerPriority}
              onChange={(e) => setConfig({ ...config, providerPriority: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border text-sm"
            >
              <option value="groq_then_hf">Groq (Llama 3.3 70B) → HuggingFace (Qwen)</option>
              <option value="hf_only">HuggingFace Only</option>
              <option value="cache_only">Cached / Static Fallback Only</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Daily Uncached AI Explanation Limit / Student</label>
            <input
              type="number"
              min={1}
              max={500}
              value={config.dailyLimitPerUser}
              onChange={(e) => setConfig({ ...config, dailyLimitPerUser: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl border text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center gap-2"
        >
          <Save size={15} /> {saving ? 'Saving...' : 'Save AI Settings'}
        </button>
      </form>

      {/* Recent AI Usage Logs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h2 className="text-base font-black text-slate-900 mb-3">Recent AI Consumption Logs</h2>
        {(analytics?.aiStats?.recentLogs || []).length === 0 ? (
          <p className="text-xs text-slate-500">No AI explanation calls logged yet.</p>
        ) : (
          <div className="divide-y text-xs">
            {analytics.aiStats.recentLogs.map((l) => (
              <div key={l.id} className="py-2 flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800">{l.feature} ({l.language})</span>
                <span className="text-slate-500">Provider: {l.provider} · {l.cached ? 'CACHED' : 'LIVE'} · {new Date(l.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
