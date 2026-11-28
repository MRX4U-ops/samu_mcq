import React, { useState, useEffect, useCallback } from 'react';
import {
  Trophy, Settings, RefreshCw, RotateCcw, ShieldAlert,
  CheckCircle2, XCircle, Calculator, BarChart3
} from 'lucide-react';
import axiosInstance from '../services/axiosInstance';

export default function LeaderboardManagement() {
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState('settings');
  const [toast, setToast] = useState('');

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get('/admin/leaderboard/analytics');
      setData(res.data);
      setSettings(res.data.settings);
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to load leaderboard analytics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await axiosInstance.put('/admin/leaderboard/settings', settings);
      setSettings(res.data);
      notify('Leaderboard scoring & rules updated!');
      loadAnalytics();
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleRecalculate = async () => {
    try {
      const res = await axiosInstance.post('/admin/leaderboard/recalculate');
      notify(`Recalculated ${res.data.recalculated} score events!`);
      loadAnalytics();
    } catch (err) {
      notify(err.response?.data?.error || 'Recalculation failed');
    }
  };

  const handleResetPeriod = async (period) => {
    const reason = window.prompt(`Enter reason for resetting ${period.toUpperCase()} rankings (recorded in audit log):`);
    if (reason === null) return;
    try {
      await axiosInstance.post('/admin/leaderboard/reset', { period, reason });
      notify(`${period.toUpperCase()} period reset!`);
      loadAnalytics();
    } catch (err) {
      notify(err.response?.data?.error || 'Reset failed');
    }
  };

  const handleEventStatus = async (eventId, status) => {
    const reason = window.prompt(`Reason to mark event as ${status}:`) || '';
    try {
      await axiosInstance.put(`/admin/leaderboard/events/${eventId}`, { status, reason });
      notify(`Event marked ${status}`);
      loadAnalytics();
    } catch (err) {
      notify(err.response?.data?.error || 'Update failed');
    }
  };

  if (loading && !data) {
    return <div className="p-8 text-slate-500 font-semibold">Loading Leaderboard Management...</div>;
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-sm font-bold shadow-xl">
          {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <Trophy className="text-amber-500" /> Leaderboard Management
          </h1>
          <p className="text-sm text-slate-500">
            Configure scoring rules, periods, timezone, anti-cheat moderation, and ranking analytics.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleRecalculate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-700 rounded-xl text-sm font-bold hover:bg-indigo-100"
          >
            <Calculator size={15} /> Recalculate Rankings
          </button>
          <button
            onClick={loadAnalytics}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      {data?.stats && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          {[
            { label: 'Total Events', val: data.stats.totalEvents, color: 'text-slate-900' },
            { label: 'Valid Events', val: data.stats.validEvents, color: 'text-emerald-600' },
            { label: 'Suspicious', val: data.stats.suspiciousEvents, color: 'text-amber-600' },
            { label: 'Excluded', val: data.stats.excludedEvents, color: 'text-rose-600' },
            { label: 'Ranked Students', val: data.stats.uniqueStudents, color: 'text-indigo-600' },
            { label: 'Points Awarded', val: data.stats.totalPointsAwarded, color: 'text-blue-600' },
          ].map((s) => (
            <div key={s.label} className="bg-white p-4 rounded-2xl border border-slate-200">
              <p className="text-[11px] font-bold text-slate-500 uppercase">{s.label}</p>
              <p className={`text-xl font-black mt-1 ${s.color}`}>{s.val}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'settings', label: 'Scoring & Rules', icon: Settings },
          { id: 'events', label: 'Score Events & Anti-Cheat', icon: ShieldAlert },
          { id: 'audit', label: 'Audit Logs', icon: BarChart3 },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold ${
                tab === t.id ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'settings' && settings && (
        <form onSubmit={handleSaveSettings} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-6">
          <div className="grid md:grid-cols-3 gap-4">
            <label className="flex items-center gap-2.5 text-sm font-bold text-slate-800">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
              />
              Enable Global Rankings System
            </label>
            <label className="flex items-center gap-2.5 text-sm font-bold text-slate-800">
              <input
                type="checkbox"
                checked={settings.battlePointsEnabled}
                onChange={(e) => setSettings({ ...settings, battlePointsEnabled: e.target.checked })}
              />
              Award Multiplayer Battle Points
            </label>
            <label className="flex items-center gap-2.5 text-sm font-bold text-slate-800">
              <input
                type="checkbox"
                checked={settings.allowRepeatAttempts}
                onChange={(e) => setSettings({ ...settings, allowRepeatAttempts: e.target.checked })}
              />
              Allow Repeat-Attempt Scoring
            </label>
          </div>

          <div className="grid md:grid-cols-4 gap-4">
            <label className="block text-xs font-bold text-slate-700">
              Points per Correct Answer
              <input
                type="number"
                value={settings.pointsPerCorrect}
                onChange={(e) => setSettings({ ...settings, pointsPerCorrect: Number(e.target.value) })}
                className="w-full mt-1 p-2.5 border border-slate-200 rounded-xl"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Points per Incorrect Answer
              <input
                type="number"
                value={settings.pointsPerIncorrect}
                onChange={(e) => setSettings({ ...settings, pointsPerIncorrect: Number(e.target.value) })}
                className="w-full mt-1 p-2.5 border border-slate-200 rounded-xl"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Battle Conversion Rate
              <input
                type="number"
                step="0.05"
                value={settings.battleConversionRate}
                onChange={(e) => setSettings({ ...settings, battleConversionRate: Number(e.target.value) })}
                className="w-full mt-1 p-2.5 border border-slate-200 rounded-xl"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Ranking Timezone
              <input
                type="text"
                value={settings.timezone}
                onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                className="w-full mt-1 p-2.5 border border-slate-200 rounded-xl"
              />
            </label>
          </div>

          <div>
            <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Active Ranking Periods</h4>
            <div className="flex flex-wrap gap-4">
              {['daily', 'weekly', 'monthly', 'global'].map((p) => (
                <label key={p} className="inline-flex items-center gap-2 text-sm font-semibold capitalize">
                  <input
                    type="checkbox"
                    checked={settings.periodsEnabled?.[p] !== false}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        periodsEnabled: { ...settings.periodsEnabled, [p]: e.target.checked },
                      })
                    }
                  />
                  {p}
                </label>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Eligible Activity Types</h4>
            <div className="flex flex-wrap gap-4">
              {Object.keys(settings.eligibleActivityTypes || {}).map((t) => (
                <label key={t} className="inline-flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.eligibleActivityTypes?.[t])}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        eligibleActivityTypes: { ...settings.eligibleActivityTypes, [t]: e.target.checked },
                      })
                    }
                  />
                  {t.replace('_', ' ')}
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
            <div className="flex gap-2">
              {['daily', 'weekly', 'monthly'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleResetPeriod(p)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-rose-50 text-rose-700 rounded-xl text-xs font-bold hover:bg-rose-100"
                >
                  <RotateCcw size={13} /> Reset {p}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-sm"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}

      {tab === 'events' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3">Student</th>
                <th className="p-3">Activity</th>
                <th className="p-3">Score</th>
                <th className="p-3">Points</th>
                <th className="p-3">Status</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.recentEvents || []).map((ev) => (
                <tr key={ev.id}>
                  <td className="p-3 font-semibold text-slate-900">{ev.studentName}</td>
                  <td className="p-3 text-xs text-slate-600">
                    {ev.activityType} · {ev.subjectTitle || ev.topicId || 'Quiz'}
                  </td>
                  <td className="p-3">{ev.correctCount}/{ev.totalQuestions}</td>
                  <td className="p-3 font-bold text-indigo-600">{ev.pointsAwarded} pts</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      ev.status === 'valid'
                        ? 'bg-emerald-100 text-emerald-700'
                        : ev.status === 'suspicious'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-700'
                    }`}>
                      {ev.status}
                    </span>
                  </td>
                  <td className="p-3 flex gap-2">
                    {ev.status !== 'valid' && (
                      <button
                        onClick={() => handleEventStatus(ev.id, 'valid')}
                        className="p-1.5 bg-emerald-50 text-emerald-700 rounded-lg"
                        title="Approve"
                      >
                        <CheckCircle2 size={14} />
                      </button>
                    )}
                    {ev.status !== 'excluded' && (
                      <button
                        onClick={() => handleEventStatus(ev.id, 'excluded')}
                        className="p-1.5 bg-rose-50 text-rose-700 rounded-lg"
                        title="Exclude attempt"
                      >
                        <XCircle size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2">
          {(data?.auditLogs || []).map((l) => (
            <div key={l.id} className="p-2.5 bg-slate-50 rounded-xl text-xs flex justify-between gap-4">
              <span><strong>{l.action}</strong> — {l.details}</span>
              <span className="text-slate-500">{l.adminEmail} · {new Date(l.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
