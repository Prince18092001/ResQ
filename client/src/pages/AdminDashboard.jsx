import React, { useCallback, useEffect, useState } from 'react';
import {
  Map,
  ClipboardList,
  BarChart3,
  Building2,
  Ambulance,
  Flame,
  LifeBuoy,
  OctagonAlert,
  SlidersHorizontal,
  Search,
  Download,
  Bot,
  ShieldCheck,
  AlertOctagon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import Navbar from '../components/Navbar';
import LiveGisMap from '../components/LiveGisMap';
import ResourceManagerModal from '../components/ResourceManagerModal';
import IncidentAllocationModal from '../components/IncidentAllocationModal';
import StatusBadge from '../components/StatusBadge';

export default function AdminDashboard() {
  const { socket } = useSocket();
  const [activeView, setActiveView] = useState('operations'); // 'operations' | 'registry' | 'analytics'

  const [incidents, setIncidents] = useState([]);
  const [resources, setResources] = useState({
    hospitals: [],
    ambulances: [],
    fireTrucks: [],
    rescueTeams: [],
    policeStations: [],
  });

  // Modals
  const [resourceModal, setResourceModal] = useState({ open: false, tab: 'hospital' });
  const [selectedIncident, setSelectedIncident] = useState(null);

  // Registry filters
  const [registryFilter, setRegistryFilter] = useState({ aiStatus: 'ALL', status: 'ALL', search: '' });

  // Searchable Graphical Analytics state
  const [analyticsFilters, setAnalyticsFilters] = useState({
    location: '',
    days: '7',
    fromDate: '',
    toDate: '',
    activeOnly: false,
    emergencyType: 'ALL',
  });
  const [analyticsData, setAnalyticsData] = useState({
    summary: { totalMatched: 0, activeCount: 0, aiApprovedCount: 0, aiRejectedCount: 0, haltedCount: 0, avgFakeProbability: 0 },
    dailySeries: [],
    byType: [],
    byArea: [],
    incidents: [],
  });

  const loadOperationalData = useCallback(async () => {
    try {
      const [incRes, resRes] = await Promise.all([api.get('/incidents'), api.get('/resources/live')]);
      setIncidents(incRes.data.incidents || []);
      setResources(resRes.data);
    } catch (err) {
      console.error('Failed to load admin operations data:', err);
    }
  }, []);

  const loadAnalytics = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (analyticsFilters.location) params.set('location', analyticsFilters.location);
      if (analyticsFilters.fromDate) {
        params.set('fromDate', analyticsFilters.fromDate);
      } else if (analyticsFilters.days) {
        params.set('days', analyticsFilters.days);
      }
      if (analyticsFilters.toDate) params.set('toDate', analyticsFilters.toDate);
      if (analyticsFilters.activeOnly) params.set('activeOnly', 'true');
      if (analyticsFilters.emergencyType !== 'ALL') params.set('emergencyType', analyticsFilters.emergencyType);

      const res = await api.get(`/analytics/incidents?${params.toString()}`);
      setAnalyticsData(res.data);
    } catch (err) {
      console.error('Analytics fetch error:', err);
    }
  }, [analyticsFilters]);

  useEffect(() => {
    loadOperationalData();
  }, [loadOperationalData]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    if (!socket) return;
    const refreshAll = () => {
      loadOperationalData();
      loadAnalytics();
    };
    socket.on('incident:created', refreshAll);
    socket.on('incident:updated', refreshAll);
    socket.on('resources:updated', refreshAll);
    return () => {
      socket.off('incident:created', refreshAll);
      socket.off('incident:updated', refreshAll);
      socket.off('resources:updated', refreshAll);
    };
  }, [socket, loadOperationalData, loadAnalytics]);

  const handleQuickStopAllocation = async (incidentId) => {
    try {
      await api.patch(`/incidents/${incidentId}/admin-override`, {
        action: 'STOP_ALLOCATION',
        reason: 'Stopped immediately from Admin Command Center',
      });
      await loadOperationalData();
    } catch (err) {
      console.error(err);
    }
  };

  const exportVerificationCsv = () => {
    const rows = [
      ['Case Number', 'Date', 'Title', 'Type', 'Severity', 'Area', 'Address', 'Status', 'AI Fake %', 'AI Verdict', 'Police Station'],
      ...analyticsData.incidents.map((i) => [
        i.caseNumber,
        new Date(i.createdAt).toISOString(),
        `"${(i.title || '').replace(/"/g, '""')}"`,
        i.emergencyType,
        i.severity,
        `"${(i.location?.area || '').replace(/"/g, '""')}"`,
        `"${(i.location?.address || '').replace(/"/g, '""')}"`,
        i.status,
        `${i.aiAnalysis?.fakeProbability ?? 0}%`,
        i.aiAnalysis?.approvalStatus || '',
        `"${(i.assignedResources?.policeStationName || 'Unassigned').replace(/"/g, '""')}"`,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resq_police_verification_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredRegistry = incidents.filter((inc) => {
    if (registryFilter.aiStatus !== 'ALL' && inc.aiAnalysis?.approvalStatus !== registryFilter.aiStatus) return false;
    if (registryFilter.status !== 'ALL' && inc.status !== registryFilter.status) return false;
    if (registryFilter.search.trim()) {
      const q = registryFilter.search.toLowerCase();
      const hay = `${inc.caseNumber} ${inc.title} ${inc.reporterName} ${inc.location?.address} ${inc.location?.area}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const activeIncidentsCount = incidents.filter((i) =>
    ['Reported', 'AI Dispatched', 'En Route', 'On Scene'].includes(i.status)
  ).length;
  const availableAmbulancesCount = resources.ambulances.filter((a) => a.status === 'Available').length;
  const totalFreeBeds = resources.hospitals.reduce((acc, h) => acc + (h.availableBeds || 0), 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Command Top Bar + Separate Resource Window Launchers */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-white">ResQ Admin Command & GIS Operations</h1>
            <p className="text-xs text-slate-400">
              Monitor live GIS operations, add fleet units, audit AI approvals/rejections, halt/alter AI dispatches, and run location verification analytics.
            </p>
          </div>

          {/* Separate Resource Add Options */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setResourceModal({ open: true, tab: 'hospital' })}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition"
            >
              <Building2 className="w-4 h-4" /> + Add Hospital
            </button>
            <button
              onClick={() => setResourceModal({ open: true, tab: 'ambulance' })}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600/15 hover:bg-sky-600/25 border border-sky-500/30 text-sky-300 text-xs font-semibold transition"
            >
              <Ambulance className="w-4 h-4" /> + Add Ambulance
            </button>
            <button
              onClick={() => setResourceModal({ open: true, tab: 'firetruck' })}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-600/15 hover:bg-orange-600/25 border border-orange-500/30 text-orange-300 text-xs font-semibold transition"
            >
              <Flame className="w-4 h-4" /> + Add Fire Truck
            </button>
            <button
              onClick={() => setResourceModal({ open: true, tab: 'rescue' })}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600/15 hover:bg-violet-600/25 border border-violet-500/30 text-violet-300 text-xs font-semibold transition"
            >
              <LifeBuoy className="w-4 h-4" /> + Add Rescue Team
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <KpiCard label="Active Incidents" value={activeIncidentsCount} accent="text-rose-400" />
          <KpiCard label="Free Hospital Beds" value={totalFreeBeds} accent="text-emerald-400" />
          <KpiCard
            label="Available Ambulances"
            value={`${availableAmbulancesCount}/${resources.ambulances.length}`}
            accent="text-sky-400"
          />
          <KpiCard
            label="AI Rejected Flags"
            value={incidents.filter((i) => i.aiAnalysis?.approvalStatus === 'AI_REJECTED').length}
            accent="text-amber-400"
          />
          <KpiCard
            label="Police Stations Online"
            value={resources.policeStations.length}
            accent="text-indigo-400"
          />
        </div>

        {/* Admin Sub-Navigation */}
        <div className="flex flex-wrap gap-2 bg-slate-900 p-1.5 rounded-xl border border-slate-800 w-fit">
          <button
            onClick={() => setActiveView('operations')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
              activeView === 'operations' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Map className="w-4 h-4" /> Live GIS Map & Active Dispatches
          </button>
          <button
            onClick={() => setActiveView('registry')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
              activeView === 'registry' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <ClipboardList className="w-4 h-4" /> Incident Registry & AI Audit ({incidents.length})
          </button>
          <button
            onClick={() => setActiveView('analytics')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
              activeView === 'analytics' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" /> Searchable Graphical Dashboard (Verification)
          </button>
        </div>

        {/* VIEW 1: LIVE GIS OPERATION MAP & ACTIVE ALLOCATION OVERRIDE */}
        {activeView === 'operations' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-8">
              <LiveGisMap
                incidents={incidents}
                hospitals={resources.hospitals}
                ambulances={resources.ambulances}
                fireTrucks={resources.fireTrucks}
                rescueTeams={resources.rescueTeams}
                policeStations={resources.policeStations}
                onSelectIncident={(inc) => setSelectedIncident(inc)}
                height="540px"
              />
            </div>

            <div className="xl:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col max-h-[590px]">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-white">Active AI Resource Allocations</h2>
                <span className="text-xs text-slate-400">Admin Override Control</span>
              </div>

              <div className="overflow-y-auto space-y-3 pr-1">
                {incidents
                  .filter((i) => !['Resolved'].includes(i.status))
                  .map((inc) => (
                    <div key={inc._id} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-rose-400">{inc.caseNumber}</span>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge value={inc.status} />
                          <StatusBadge value={inc.aiAnalysis?.approvalStatus} />
                        </div>
                      </div>
                      <div className="text-xs font-bold text-white">{inc.title}</div>
                      {inc.liveImage && (
                        <img
                          src={inc.liveImage}
                          alt="Live evidence"
                          className="w-full h-24 object-cover rounded-lg border border-slate-800"
                        />
                      )}
                      <div className="text-[11px] text-slate-400">
                        {inc.location?.area} • Visual AI Fake Flag: <strong>{inc.aiAnalysis?.fakeProbability ?? 0}%</strong>
                      </div>

                      <div className="text-[11px] space-y-0.5 text-slate-300 bg-slate-900 p-2 rounded-lg">
                        <div>
                          Ambulance: <strong>{inc.assignedResources?.ambulanceCode || 'None'}</strong>
                        </div>
                        <div>
                          Hospital: <strong>{inc.assignedResources?.hospitalName || 'None'}</strong>
                        </div>
                        <div>
                          Police: <strong>{inc.assignedResources?.policeStationName || 'None'}</strong>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        {inc.assignedResources?.ambulanceCode && inc.status !== 'Halted by Admin' && (
                          <button
                            onClick={() => handleQuickStopAllocation(inc._id)}
                            className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-300 text-[11px] font-bold transition"
                          >
                            <OctagonAlert className="w-3.5 h-3.5" /> Stop AI Allocation
                          </button>
                        )}
                        <button
                          onClick={() => setSelectedIncident(inc)}
                          className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold transition"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" /> Alter / Manage
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: INCIDENT REGISTRY WITH AI APPROVAL / REJECTION */}
        {activeView === 'registry' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">Backend Incident Registry & AI Verification Audit</h2>
                <p className="text-xs text-slate-400">
                  Every submitted emergency with AI fake-risk percentage, approval/rejection status, and manual Admin override controls.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={registryFilter.search}
                    onChange={(e) => setRegistryFilter({ ...registryFilter, search: e.target.value })}
                    placeholder="Search case, area, reporter..."
                    className="bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white"
                  />
                </div>
                <select
                  value={registryFilter.aiStatus}
                  onChange={(e) => setRegistryFilter({ ...registryFilter, aiStatus: e.target.value })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white"
                >
                  <option value="ALL">All AI Verdicts</option>
                  <option value="AI_APPROVED">AI Approved</option>
                  <option value="FLAGGED_REVIEW">Flagged Review</option>
                  <option value="AI_REJECTED">AI Rejected</option>
                </select>
                <select
                  value={registryFilter.status}
                  onChange={(e) => setRegistryFilter({ ...registryFilter, status: e.target.value })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="AI Dispatched">AI Dispatched</option>
                  <option value="Halted by Admin">Halted by Admin</option>
                  <option value="AI Rejected">AI Rejected</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3">Case & Time</th>
                    <th className="py-3 px-3">Live Photo</th>
                    <th className="py-3 px-3">Incident & Location</th>
                    <th className="py-3 px-3">Visual AI Flag</th>
                    <th className="py-3 px-3">Assigned Resources</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredRegistry.map((inc) => (
                    <tr key={inc._id} className="hover:bg-slate-950/60">
                      <td className="py-3 px-3 align-top">
                        <div className="font-mono font-bold text-rose-400">{inc.caseNumber}</div>
                        <div className="text-[11px] text-slate-400">{new Date(inc.createdAt).toLocaleString()}</div>
                        <div className="text-[11px] text-slate-300 mt-0.5">By: {inc.reporterName}</div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        {inc.liveImage ? (
                          <img
                            src={inc.liveImage}
                            alt="Live capture"
                            onClick={() => setSelectedIncident(inc)}
                            className="w-20 h-14 object-cover rounded-lg border border-slate-700 cursor-pointer hover:opacity-90"
                            title="Click to inspect full live photo"
                          />
                        ) : (
                          <span className="text-slate-500">None</span>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top max-w-xs">
                        <div className="font-semibold text-white">{inc.title}</div>
                        <div className="text-slate-400 mt-0.5">
                          {inc.emergencyType} • <StatusBadge value={inc.severity} className="ml-1" /> • {inc.peopleAffected} affected
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1">{inc.location?.address}</div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="flex items-center gap-1.5">
                          <Bot className="w-3.5 h-3.5 text-sky-400" />
                          <span
                            className={`font-mono font-bold ${
                              (inc.aiAnalysis?.fakeProbability ?? 0) >= 70
                                ? 'text-red-400'
                                : (inc.aiAnalysis?.fakeProbability ?? 0) >= 45
                                ? 'text-amber-400'
                                : 'text-emerald-400'
                            }`}
                          >
                            {inc.aiAnalysis?.fakeProbability ?? 0}% Fake
                          </span>
                        </div>
                        <div className="mt-1">
                          <StatusBadge value={inc.aiAnalysis?.approvalStatus} />
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top text-[11px] space-y-0.5 text-slate-300">
                        <div>Amb: {inc.assignedResources?.ambulanceCode || '—'}</div>
                        <div>Hosp: {inc.assignedResources?.hospitalName || '—'}</div>
                        <div>Police: {inc.assignedResources?.policeStationName || '—'}</div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <StatusBadge value={inc.status} />
                      </td>
                      <td className="py-3 px-3 align-top text-right space-x-2 whitespace-nowrap">
                        {inc.assignedResources?.ambulanceCode && inc.status !== 'Halted by Admin' && (
                          <button
                            onClick={() => handleQuickStopAllocation(inc._id)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-300 font-semibold"
                          >
                            Stop AI
                          </button>
                        )}
                        <button
                          onClick={() => setSelectedIncident(inc)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold"
                        >
                          Alter / Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VIEW 3: SEARCHABLE GRAPHICAL DASHBOARD FOR LOCATION & POLICE VERIFICATION */}
        {activeView === 'analytics' && (
          <div className="space-y-6">
            {/* Search & Date Filter Bar */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Searchable Graphical Dashboard — Location & Historical Verification
                  </h2>
                  <p className="text-xs text-slate-400">
                    Query active or historical incidents in any location across past days & exact dates for police verification and legal proceedings.
                  </p>
                </div>
                <button
                  onClick={exportVerificationCsv}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold self-start"
                >
                  <Download className="w-4 h-4" /> Export Verification CSV
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="lg:col-span-2">
                  <label className="block text-[11px] text-slate-400 mb-1">Search Location / Area / Station</label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={analyticsFilters.location}
                      onChange={(e) => setAnalyticsFilters({ ...analyticsFilters, location: e.target.value })}
                      placeholder="e.g. Karol Bagh, Connaught Place..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Past Days Preset</label>
                  <select
                    value={analyticsFilters.days}
                    onChange={(e) =>
                      setAnalyticsFilters({ ...analyticsFilters, days: e.target.value, fromDate: '', toDate: '' })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="1">Past 24 Hours</option>
                    <option value="3">Past 3 Days</option>
                    <option value="7">Past 7 Days</option>
                    <option value="30">Past 30 Days</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">From Date</label>
                  <input
                    type="date"
                    value={analyticsFilters.fromDate}
                    onChange={(e) => setAnalyticsFilters({ ...analyticsFilters, fromDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">To Date</label>
                  <input
                    type="date"
                    value={analyticsFilters.toDate}
                    onChange={(e) => setAnalyticsFilters({ ...analyticsFilters, toDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="flex items-end">
                  <label className="w-full flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={analyticsFilters.activeOnly}
                      onChange={(e) => setAnalyticsFilters({ ...analyticsFilters, activeOnly: e.target.checked })}
                      className="rounded accent-rose-500"
                    />
                    Active Incidents Only
                  </label>
                </div>
              </div>
            </div>

            {/* Graphical Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <h3 className="text-sm font-bold text-white mb-4">Daily Incident Activity by Date</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analyticsData.dailySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '12px' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="active" name="Active" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="resolved" name="Resolved" fill="#10b981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="aiRejected" name="AI Rejected" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <h3 className="text-sm font-bold text-white mb-4">Incidents by Emergency Type</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analyticsData.byType} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis type="number" stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                      <YAxis type="category" dataKey="name" stroke="#94a3b8" fontSize={11} width={110} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '12px' }}
                      />
                      <Bar dataKey="count" name="Cases" fill="#38bdf8" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Verification Records Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" /> Matched Verification Records (
                  {analyticsData.summary.totalMatched})
                </h3>
                <span className="text-xs text-slate-400">
                  Avg AI Fake Risk: {analyticsData.summary.avgFakeProbability}%
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 text-[11px] uppercase">
                      <th className="py-2.5 px-3">Date & Case ID</th>
                      <th className="py-2.5 px-3">Location / Area</th>
                      <th className="py-2.5 px-3">Incident</th>
                      <th className="py-2.5 px-3">AI Verification</th>
                      <th className="py-2.5 px-3">Police Station Logged</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {analyticsData.incidents.map((inc) => (
                      <tr key={inc._id} className="hover:bg-slate-950/60">
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-bold text-rose-400">{inc.caseNumber}</div>
                          <div className="text-[11px] text-slate-400">
                            {new Date(inc.createdAt).toLocaleString()}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-white">{inc.location?.area}</div>
                          <div className="text-[11px] text-slate-400">{inc.location?.address}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-white font-medium">{inc.title}</div>
                          <div className="text-[11px] text-slate-400">
                            {inc.emergencyType} • {inc.severity}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-mono font-semibold text-slate-200">
                            {inc.aiAnalysis?.fakeProbability ?? 0}% Fake
                          </span>
                          <div className="mt-0.5">
                            <StatusBadge value={inc.aiAnalysis?.approvalStatus} />
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-300">
                          {inc.assignedResources?.policeStationName || (
                            <span className="text-slate-500 flex items-center gap-1">
                              <AlertOctagon className="w-3 h-3" /> Not Dispatched
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <StatusBadge value={inc.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      <ResourceManagerModal
        isOpen={resourceModal.open}
        initialTab={resourceModal.tab}
        resources={resources}
        onClose={() => setResourceModal({ ...resourceModal, open: false })}
        onRefresh={loadOperationalData}
      />

      {selectedIncident && (
        <IncidentAllocationModal
          incident={selectedIncident}
          resources={resources}
          onClose={() => setSelectedIncident(null)}
          onUpdated={() => {
            loadOperationalData();
            loadAnalytics();
          }}
        />
      )}
    </div>
  );
}

function KpiCard({ label, value, accent }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
      <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">{label}</div>
      <div className={`text-2xl font-extrabold mt-1 ${accent}`}>{value}</div>
    </div>
  );
}
