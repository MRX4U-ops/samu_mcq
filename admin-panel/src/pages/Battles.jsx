import React, { useState, useEffect, useCallback } from 'react';
import {
  Sword, Users, Shield, RefreshCw, Ban, Trash2, CheckCircle2,
  Clock, Trophy, Settings, Eye, X
} from 'lucide-react';
import axiosInstance from '../services/axiosInstance';

const STATUS_STYLE = {
  WAITING: 'bg-amber-50 text-amber-700 border-amber-200',
  IN_PROGRESS: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
};

const Battles = () => {
  const [config, setConfig] = useState({
    enabled: true,
    maxParticipants: 20,
    maxQuestions: 50,
    allowedQuestionTypes: ['test_question', 'situational_task'],
  });
  const [stats, setStats] = useState({
    totalBattles: 0,
    activeCount: 0,
    completedCount: 0,
    cancelledCount: 0,
    totalParticipants: 0,
  });
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [toast, setToast] = useState(null);
  const [roomModal, setRoomModal] = useState(null);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadBattles = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axiosInstance.get('/admin/battles');
      if (data?.config) setConfig(data.config);
      if (data?.stats) setStats(data.stats);
      setRooms(data?.rooms || []);
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to load battles', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBattles();
  }, [loadBattles]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const { data } = await axiosInstance.put('/admin/battles/config', config);
      setConfig(data);
      notify('Battle configuration updated!');
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to save config', 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const toggleQuestionType = (qt) => {
    const exists = config.allowedQuestionTypes.includes(qt);
    const next = exists
      ? config.allowedQuestionTypes.filter((x) => x !== qt)
      : [...config.allowedQuestionTypes, qt];
    if (next.length === 0) return;
    setConfig({ ...config, allowedQuestionTypes: next });
  };

  const handleInspectRoom = async (code) => {
    try {
      const { data } = await axiosInstance.get(`/admin/battles/${code}`);
      setRoomModal(data.room);
    } catch (err) {
      notify(err.response?.data?.error || 'Could not load room details', 'error');
    }
  };

  const handleKick = async (code, userId) => {
    try {
      await axiosInstance.post(`/admin/battles/${code}/kick`, { userId });
      notify('Participant removed');
      handleInspectRoom(code);
      loadBattles();
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to kick participant', 'error');
    }
  };

  const handleTerminate = async (code) => {
    if (!window.confirm(`Terminate battle room ${code}?`)) return;
    try {
      await axiosInstance.post(`/admin/battles/${code}/terminate`);
      notify(`Battle room ${code} terminated`);
      setRoomModal(null);
      loadBattles();
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to terminate room', 'error');
    }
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
            <Sword className="text-orange-500" size={26} />
            Multiplayer Quiz Battles
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage code-based battle limits, inspect active rooms, and moderate participants.
          </p>
        </div>
        <button
          onClick={loadBattles}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-bold flex items-center gap-2"
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Battles', value: stats.totalBattles, icon: Sword, bg: 'bg-orange-50', color: 'text-orange-600' },
          { label: 'Active Rooms', value: stats.activeCount, icon: Clock, bg: 'bg-indigo-50', color: 'text-indigo-600' },
          { label: 'Completed', value: stats.completedCount, icon: Trophy, bg: 'bg-emerald-50', color: 'text-emerald-600' },
          { label: 'Total Players', value: stats.totalParticipants, icon: Users, bg: 'bg-sky-50', color: 'text-sky-600' },
        ].map((c) => (
          <div key={c.label} className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3.5">
            <div className={`w-11 h-11 rounded-xl ${c.bg} flex items-center justify-center`}>
              <c.icon className={c.color} size={20} />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-500">{c.label}</div>
              <div className="text-xl font-black text-slate-900">{c.value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Battle Configuration */}
      <form onSubmit={handleSaveConfig} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="font-black text-slate-900 flex items-center gap-2">
            <Settings size={18} className="text-indigo-600" /> Battle Rules & Limits
          </div>
          <label className="flex items-center gap-2 text-sm font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
            />
            <span>{config.enabled ? 'Battles Enabled' : 'Battles Disabled'}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Max Room Participants (2–20)</label>
            <input
              type="number"
              min={2}
              max={20}
              value={config.maxParticipants}
              onChange={(e) => setConfig({ ...config, maxParticipants: Number(e.target.value) })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Max Questions Per Battle</label>
            <input
              type="number"
              min={1}
              max={100}
              value={config.maxQuestions}
              onChange={(e) => setConfig({ ...config, maxQuestions: Number(e.target.value) })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Allowed Question Types</label>
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                { key: 'test_question', label: 'Single Correct MCQ' },
                { key: 'situational_task', label: 'Clinical/Situational' },
              ].map((qt) => (
                <button
                  key={qt.key}
                  type="button"
                  onClick={() => toggleQuestionType(qt.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    config.allowedQuestionTypes.includes(qt.key)
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {qt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingConfig}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold disabled:opacity-50"
          >
            {savingConfig ? 'Saving...' : 'Save Battle Settings'}
          </button>
        </div>
      </form>

      {/* Rooms Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-bold text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Room Code & Name</th>
                <th className="px-4 py-3.5">Host</th>
                <th className="px-4 py-3.5">Subject & Topics</th>
                <th className="px-4 py-3.5">Players / Qs</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400 font-semibold">Loading battles...</td></tr>
              ) : rooms.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400 font-semibold">No multiplayer battles recorded yet.</td></tr>
              ) : (
                rooms.map((r) => (
                  <tr key={r.code} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-black text-slate-900">{r.code}</div>
                      <div className="text-xs text-slate-500">{r.battleName}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">{r.hostName}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 max-w-xs truncate">
                      {r.subjectTitle} · {r.topicsSummary}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-bold text-slate-700">
                      {r.participantCount}/{r.maxPlayers} · {r.questionCount} Qs
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${STATUS_STYLE[r.status] || STATUS_STYLE.WAITING}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => handleInspectRoom(r.code)}
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
                          title="Inspect Room & Participants"
                        >
                          <Eye size={15} />
                        </button>
                        {(r.status === 'WAITING' || r.status === 'IN_PROGRESS') && (
                          <button
                            onClick={() => handleTerminate(r.code)}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
                            title="Terminate Room"
                          >
                            <Ban size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Room Modal */}
      {roomModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="font-black text-slate-900">Room {roomModal.code} — {roomModal.battleName}</h3>
                <p className="text-xs text-slate-500">{roomModal.subjectTitle} · {roomModal.status}</p>
              </div>
              <button onClick={() => setRoomModal(null)} className="p-1 rounded-lg hover:bg-slate-100"><X size={18} /></button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto mb-4">
              {(roomModal.participants || []).map((p) => (
                <div key={p.userId} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm">
                  <div>
                    <span className="font-bold">{p.name}</span>
                    {p.isHost && <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-bold">HOST</span>}
                    <div className="text-xs text-slate-500">Score: {p.score} pts</div>
                  </div>
                  {!p.isHost && (roomModal.status === 'WAITING' || roomModal.status === 'IN_PROGRESS') && (
                    <button
                      onClick={() => handleKick(roomModal.code, p.userId)}
                      className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
                      title="Remove from room"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {(roomModal.status === 'WAITING' || roomModal.status === 'IN_PROGRESS') && (
              <button
                onClick={() => handleTerminate(roomModal.code)}
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm"
              >
                Terminate Battle Room
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Battles;
