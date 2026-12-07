import React, { useState } from 'react';
import { X, OctagonAlert, RefreshCw, CheckCircle2, Ban } from 'lucide-react';
import api from '../services/api';
import StatusBadge from './StatusBadge';

export default function IncidentAllocationModal({ incident, resources, onClose, onUpdated }) {
  const [hospitalId, setHospitalId] = useState(
    incident?.assignedResources?.hospital?._id || incident?.assignedResources?.hospital || ''
  );
  const [ambulanceId, setAmbulanceId] = useState(
    incident?.assignedResources?.ambulance?._id || incident?.assignedResources?.ambulance || ''
  );
  const [fireTruckId, setFireTruckId] = useState(
    incident?.assignedResources?.fireTruck?._id || incident?.assignedResources?.fireTruck || ''
  );
  const [rescueTeamId, setRescueTeamId] = useState(
    incident?.assignedResources?.rescueTeam?._id || incident?.assignedResources?.rescueTeam || ''
  );
  const [policeStationId, setPoliceStationId] = useState(
    incident?.assignedResources?.policeStation?._id || incident?.assignedResources?.policeStation || ''
  );
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!incident) return null;

  const runOverride = async (payload) => {
    setSaving(true);
    setError('');
    try {
      const res = await api.patch(`/incidents/${incident._id}/admin-override`, payload);
      onUpdated?.(res.data.incident);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Override action failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-rose-400 font-bold">{incident.caseNumber}</span>
              <StatusBadge value={incident.status} />
              <StatusBadge value={incident.aiAnalysis?.approvalStatus} />
            </div>
            <h2 className="text-lg font-bold text-white mt-1">{incident.title}</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">{error}</div>
          )}

          {/* Live Captured Photo + AI Authenticity Card */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
            {incident.liveImage && (
              <div className="rounded-xl overflow-hidden border border-slate-700 bg-black">
                <img
                  src={incident.liveImage}
                  alt="Live emergency capture"
                  className="w-full max-h-56 object-contain mx-auto"
                />
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Visual AI Authenticity (Live Photo Only)
              </span>
              <span
                className={`text-sm font-mono font-bold ${
                  (incident.aiAnalysis?.fakeProbability ?? 0) >= 70
                    ? 'text-red-400'
                    : (incident.aiAnalysis?.fakeProbability ?? 0) >= 45
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {incident.aiAnalysis?.fakeProbability ?? 0}% Fake Risk ({incident.aiAnalysis?.authenticityScore ?? 100}% Real)
              </span>
            </div>
            <ul className="text-xs text-slate-300 list-disc pl-4 space-y-0.5">
              {(incident.aiAnalysis?.reasons || []).map((r, idx) => (
                <li key={idx}>{r}</li>
              ))}
            </ul>
          </div>

          {/* Admin Reason */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Admin Override / Audit Note
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Halted AI dispatch due to closer unit or duplicate call"
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
            />
          </div>

          {/* Emergency Stop AI Allocation Button */}
          <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-rose-300">Stop Active AI Resource Allocation</h4>
              <p className="text-xs text-rose-200/70">
                Immediately recalls AI-assigned ambulance, fire/rescue units, and releases hospital bed reservation.
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                runOverride({
                  action: 'STOP_ALLOCATION',
                  reason: reason || 'AI allocation stopped by Admin Command',
                })
              }
              className="shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition"
            >
              <OctagonAlert className="w-4 h-4" />
              Stop AI Allocation
            </button>
          </div>

          {/* Alter / Reassign Resources */}
          <div className="space-y-3 border-t border-slate-800 pt-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Alter / Reassign Specific Resources
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Assigned Ambulance</label>
                <select
                  value={ambulanceId}
                  onChange={(e) => setAmbulanceId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="">-- None / Unassign --</option>
                  {resources.ambulances?.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.unitCode} ({a.type}) — {a.status}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Assigned Hospital</label>
                <select
                  value={hospitalId}
                  onChange={(e) => setHospitalId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="">-- None / Unassign --</option>
                  {resources.hospitals?.map((h) => (
                    <option key={h._id} value={h._id}>
                      {h.name} ({h.availableBeds} beds free)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Fire Truck Unit</label>
                <select
                  value={fireTruckId}
                  onChange={(e) => setFireTruckId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="">-- None --</option>
                  {resources.fireTrucks?.map((f) => (
                    <option key={f._id} value={f._id}>
                      {f.unitCode} — {f.status}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Rescue Team</label>
                <select
                  value={rescueTeamId}
                  onChange={(e) => setRescueTeamId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="">-- None --</option>
                  {resources.rescueTeams?.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.teamName} — {r.status}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-400 mb-1">Police Station Notified</label>
                <select
                  value={policeStationId}
                  onChange={(e) => setPoliceStationId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                >
                  <option value="">-- Select Police Station --</option>
                  {resources.policeStations?.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.jurisdiction})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  runOverride({
                    action: 'ALTER_RESOURCES',
                    hospitalId,
                    ambulanceId,
                    fireTruckId,
                    rescueTeamId,
                    policeStationId,
                    reason: reason || 'Resources altered by Admin Command',
                  })
                }
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Apply Resource Reassignment
              </button>

              {incident.aiAnalysis?.approvalStatus === 'AI_REJECTED' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    runOverride({
                      action: 'APPROVE_AI_REJECTED',
                      reason: reason || 'Verified real by Admin Command',
                    })
                  }
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Approve AI-Rejected Report
                </button>
              )}

              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  runOverride({
                    action: 'REJECT_INCIDENT',
                    reason: reason || 'Marked invalid by Admin Command',
                  })
                }
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-rose-300 text-xs font-semibold"
              >
                <Ban className="w-3.5 h-3.5" />
                Reject & Release Units
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  runOverride({
                    action: 'UPDATE_STATUS',
                    newStatus: 'Resolved',
                    reason: reason || 'Incident resolved and units cleared',
                  })
                }
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700/80 hover:bg-emerald-600 text-white text-xs font-semibold ml-auto"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Mark Resolved
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
