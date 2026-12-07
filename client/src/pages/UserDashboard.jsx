import React, { useCallback, useEffect, useState } from 'react';
import {
  Siren,
  MapPin,
  Navigation,
  Building2,
  Ambulance,
  Shield,
  Bot,
  Activity,
  Clock,
  CheckCircle2,
  AlertTriangle,
  PhoneCall,
  Crosshair,
} from 'lucide-react';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import Navbar from '../components/Navbar';
import LiveGisMap from '../components/LiveGisMap';
import LiveCameraCapture from '../components/LiveCameraCapture';
import StatusBadge from '../components/StatusBadge';

const EMERGENCY_TYPES = ['Medical', 'Accident', 'Fire', 'Flood', 'Crime', 'Structural Collapse', 'Gas Leak', 'Other'];
const SEVERITIES = ['Low', 'Moderate', 'High', 'Critical'];

export default function UserDashboard() {
  const { socket } = useSocket();
  const [activeTab, setActiveTab] = useState('report'); // 'report' | 'public-directory'

  // GPS State
  const [gpsStatus, setGpsStatus] = useState('idle'); // 'idle' | 'fetching' | 'granted' | 'denied'
  const [gpsError, setGpsError] = useState('');
  const [coords, setCoords] = useState({ lat: 28.6285, lng: 77.2155, accuracy: null });

  // Report Form State
  const [form, setForm] = useState({
    title: '',
    emergencyType: 'Medical',
    severity: 'High',
    peopleAffected: 1,
    address: 'Connaught Place Central Sector, New Delhi',
    area: 'Connaught Place',
    description: '',
  });
  const [liveImage, setLiveImage] = useState('');
  const [imageMeta, setImageMeta] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState('');
  const [submitError, setSubmitError] = useState('');

  // Live Tracking & Public Resources State
  const [myIncidents, setMyIncidents] = useState([]);
  const [resources, setResources] = useState({
    hospitals: [],
    ambulances: [],
    policeStations: [],
    fireTrucks: [],
    rescueTeams: [],
  });
  const [publicFilter, setPublicFilter] = useState('hospitals');

  const fetchMyIncidents = useCallback(async () => {
    try {
      const res = await api.get('/incidents/my');
      setMyIncidents(res.data.incidents || []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchLiveResources = useCallback(async () => {
    try {
      const res = await api.get(`/resources/live?lat=${coords.lat}&lng=${coords.lng}`);
      setResources(res.data);
    } catch (err) {
      console.error(err);
    }
  }, [coords.lat, coords.lng]);

  const requestGpsPermission = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsStatus('denied');
      setGpsError('Geolocation is not supported by this browser. You can click the map or enter coordinates.');
      return;
    }
    setGpsStatus('fetching');
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          accuracy: Math.round(pos.coords.accuracy),
        };
        setCoords(next);
        setGpsStatus('granted');
        setForm((prev) => ({
          ...prev,
          address: `GPS Fix (${next.lat}, ${next.lng}) ±${next.accuracy}m`,
        }));
      },
      (err) => {
        setGpsStatus('denied');
        setGpsError(`GPS permission denied or unavailable (${err.message}). Using fallback/map-selected coordinates.`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  useEffect(() => {
    requestGpsPermission();
    fetchMyIncidents();
  }, [requestGpsPermission, fetchMyIncidents]);

  useEffect(() => {
    fetchLiveResources();
  }, [fetchLiveResources]);

  useEffect(() => {
    if (!socket) return;
    const handleUpdate = () => {
      fetchMyIncidents();
      fetchLiveResources();
    };
    socket.on('incident:created', handleUpdate);
    socket.on('incident:updated', handleUpdate);
    socket.on('resources:updated', handleUpdate);
    return () => {
      socket.off('incident:created', handleUpdate);
      socket.off('incident:updated', handleUpdate);
      socket.off('resources:updated', handleUpdate);
    };
  }, [socket, fetchMyIncidents, fetchLiveResources]);

  const handleSubmitEmergency = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitMessage('');

    if (!liveImage) {
      setSubmitError('Compulsory live camera photo missing. Capture a live photo so AI can verify authenticity.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/incidents', {
        ...form,
        peopleAffected: Number(form.peopleAffected),
        location: {
          lat: Number(coords.lat),
          lng: Number(coords.lng),
          address: form.address,
          area: form.area,
          accuracy: coords.accuracy,
        },
        liveImage,
        imageMeta,
      });
      const inc = res.data.incident;
      setSubmitMessage(
        inc.status === 'AI Rejected'
          ? `Report ${inc.caseNumber} flagged by Visual AI (${inc.aiAnalysis.fakeProbability}% Fake Risk from live photo) and queued for Admin review.`
          : `Emergency ${inc.caseNumber} coordinated! Police notified & resources assigned.`
      );
      setForm((prev) => ({ ...prev, title: '', description: '' }));
      setLiveImage('');
      setImageMeta(null);
      await fetchMyIncidents();
      await fetchLiveResources();
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Could not submit emergency report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Top Mode Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-white">Citizen Emergency & Live Resource Hub</h1>
            <p className="text-xs text-slate-400">
              Instant GPS incident reporting, AI dispatch tracking, and live public hospital, ambulance & police visibility.
            </p>
          </div>
          <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800 self-start">
            <button
              onClick={() => setActiveTab('report')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
                activeTab === 'report' ? 'bg-rose-600 text-white shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Siren className="w-4 h-4" /> Report & Track Request
            </button>
            <button
              onClick={() => setActiveTab('public-directory')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
                activeTab === 'public-directory' ? 'bg-sky-600 text-white shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Building2 className="w-4 h-4" /> Public Live Hospitals, Ambulances & Police
            </button>
          </div>
        </div>

        {activeTab === 'report' ? (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* LEFT: Emergency Reporting Form */}
            <section className="xl:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Siren className="w-5 h-5 text-rose-500" /> Report Emergency
                </h2>
                <button
                  type="button"
                  onClick={requestGpsPermission}
                  className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/30 hover:bg-sky-500/25 transition"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  {gpsStatus === 'fetching' ? 'Locating GPS...' : 'Fetch Live GPS'}
                </button>
              </div>

              {/* GPS Telemetry Status Box */}
              <div
                className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                  gpsStatus === 'granted'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-semibold flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    {gpsStatus === 'granted'
                      ? `Live GPS Permission Granted (±${coords.accuracy ?? 15}m)`
                      : 'GPS Coordinate Lock (Click Map or Allow Browser GPS)'}
                  </div>
                  <div className="font-mono text-[11px] opacity-90">
                    Lat: {coords.lat} | Lng: {coords.lng}
                  </div>
                  {gpsError && <div className="text-[11px] text-amber-200/80 mt-1">{gpsError}</div>}
                </div>
              </div>

              {submitMessage && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs">
                  {submitMessage}
                </div>
              )}
              {submitError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
                  {submitError}
                </div>
              )}

              <form onSubmit={handleSubmitEmergency} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Incident Title</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Severe Highway Accident near Ring Road"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Emergency Type</label>
                    <select
                      value={form.emergencyType}
                      onChange={(e) => setForm({ ...form, emergencyType: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      {EMERGENCY_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Report Severity</label>
                    <select
                      value={form.severity}
                      onChange={(e) => setForm({ ...form, severity: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      {SEVERITIES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">People Affected</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={form.peopleAffected}
                      onChange={(e) => setForm({ ...form, peopleAffected: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Location Address</label>
                    <input
                      type="text"
                      required
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Area / Locality</label>
                    <input
                      type="text"
                      required
                      value={form.area}
                      onChange={(e) => setForm({ ...form, area: e.target.value })}
                      placeholder="e.g. Connaught Place"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">GPS Latitude</label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={coords.lat}
                      onChange={(e) => setCoords({ ...coords, lat: Number(e.target.value) })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs font-mono text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">GPS Longitude</label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={coords.lng}
                      onChange={(e) => setCoords({ ...coords, lng: Number(e.target.value) })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs font-mono text-slate-200"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Incident Details / Note</label>
                  <textarea
                    rows={3}
                    required
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Describe injuries, hazards, landmarks, and immediate medical or rescue needs..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500"
                  />
                </div>

                <LiveCameraCapture
                  capturedImage={liveImage}
                  imageMeta={imageMeta}
                  onCapture={(img, meta) => {
                    setLiveImage(img);
                    setImageMeta(meta);
                    setSubmitError('');
                  }}
                  onClear={() => {
                    setLiveImage('');
                    setImageMeta(null);
                  }}
                />

                <button
                  type="submit"
                  disabled={submitting || !liveImage}
                  className="w-full bg-gradient-to-r from-rose-600 to-orange-600 hover:from-rose-500 hover:to-orange-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-xl shadow-lg shadow-rose-900/30 transition flex items-center justify-center gap-2 text-sm"
                >
                  <Siren className="w-4 h-4" />
                  {submitting
                    ? 'AI Analyzing Live Photo & Dispatching...'
                    : !liveImage
                    ? 'Capture Live Photo First to Submit'
                    : 'Submit Emergency & Trigger Visual AI Dispatch'}
                </button>
              </form>
            </section>

            {/* RIGHT: AI Live Request Tracking + Mini GIS Map */}
            <section className="xl:col-span-7 space-y-6">
              <LiveGisMap
                incidents={myIncidents}
                hospitals={resources.hospitals}
                ambulances={resources.ambulances}
                policeStations={resources.policeStations}
                userLocation={coords}
                onMapClick={(pt) => {
                  setCoords((prev) => ({ ...prev, lat: pt.lat, lng: pt.lng }));
                  setForm((prev) => ({ ...prev, address: `Pinned Location (${pt.lat}, ${pt.lng})` }));
                }}
                height="310px"
              />

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Activity className="w-5 h-5 text-emerald-400" /> Live AI Coordination & Request Tracker
                  </h2>
                  <span className="text-xs text-slate-400">{myIncidents.length} request(s)</span>
                </div>

                {myIncidents.length === 0 ? (
                  <div className="p-8 text-center rounded-xl bg-slate-950/60 border border-slate-800 text-slate-400 text-sm">
                    No emergencies reported by your account yet. Submit an emergency on the left to watch ResQ AI match hospitals, dispatch an ambulance, and alert the nearest police station in real time.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {myIncidents.map((inc) => (
                      <div
                        key={inc._id}
                        className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-rose-400">{inc.caseNumber}</span>
                              <StatusBadge value={inc.status} />
                              <StatusBadge value={inc.severity} />
                              <span className="text-[11px] text-slate-500">
                                {new Date(inc.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-white mt-1">{inc.title}</h3>
                            <p className="text-xs text-slate-400">
                              {inc.emergencyType} • {inc.peopleAffected} person(s) • {inc.location?.address}
                            </p>
                          </div>

                          {/* Live Photo + AI Image Flag % Badge */}
                          <div className="flex items-center gap-3">
                            {inc.liveImage && (
                              <img
                                src={inc.liveImage}
                                alt="Live incident evidence"
                                className="w-16 h-12 rounded-lg object-cover border border-slate-700"
                              />
                            )}
                            <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-right">
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                                <Bot className="w-3.5 h-3.5 text-sky-400" /> Visual AI Photo Flag
                              </div>
                              <div
                                className={`text-sm font-mono font-bold ${
                                  (inc.aiAnalysis?.fakeProbability ?? 0) >= 70
                                    ? 'text-red-400'
                                    : (inc.aiAnalysis?.fakeProbability ?? 0) >= 45
                                    ? 'text-amber-400'
                                    : 'text-emerald-400'
                                }`}
                              >
                                {inc.aiAnalysis?.fakeProbability ?? 0}% Fake ({inc.aiAnalysis?.verdict})
                              </div>
                            </div>
                          </div>
                        </div>

                        {inc.adminOverride?.overridden && (
                          <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                            <span>
                              <strong>Admin Override ({inc.adminOverride.action}):</strong> {inc.adminOverride.reason}
                            </span>
                          </div>
                        )}

                        {/* Assigned Resources Trio */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {/* Hospital */}
                          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                            <div className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1.5 mb-1">
                              <Building2 className="w-3.5 h-3.5" /> Filtered Hospital & Beds
                            </div>
                            {inc.assignedResources?.hospitalName ? (
                              <>
                                <div className="text-xs font-bold text-white">
                                  {inc.assignedResources.hospitalName}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  {inc.assignedResources.bedsReserved} bed(s) reserved •{' '}
                                  {inc.assignedResources.hospitalDistanceKm} km away
                                </div>
                                {inc.assignedResources.hospital?.availableBeds !== undefined && (
                                  <div className="text-[11px] text-emerald-300 mt-0.5">
                                    Live Free Beds: {inc.assignedResources.hospital.availableBeds}
                                  </div>
                                )}
                              </>
                            ) : (
                              <div className="text-xs text-slate-500">No hospital currently assigned</div>
                            )}
                          </div>

                          {/* Ambulance */}
                          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                            <div className="text-[11px] text-sky-400 font-semibold flex items-center gap-1.5 mb-1">
                              <Ambulance className="w-3.5 h-3.5" /> Assigned Ambulance
                            </div>
                            {inc.assignedResources?.ambulanceCode ? (
                              <>
                                <div className="text-xs font-bold text-white">
                                  {inc.assignedResources.ambulanceCode}{' '}
                                  {inc.assignedResources.ambulance?.type && `(${inc.assignedResources.ambulance.type})`}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  ETA: ~{inc.assignedResources.ambulanceEtaMinutes} mins (
                                  {inc.assignedResources.ambulanceDistanceKm} km)
                                </div>
                                {inc.assignedResources.ambulance?.driverName && (
                                  <div className="text-[11px] text-sky-300 mt-0.5">
                                    Driver: {inc.assignedResources.ambulance.driverName} (
                                    {inc.assignedResources.ambulance.driverPhone})
                                  </div>
                                )}
                              </>
                            ) : (
                              <div className="text-xs text-slate-500">
                                {inc.status === 'Halted by Admin' ? 'Recalled by Admin' : 'No ambulance assigned'}
                              </div>
                            )}
                          </div>

                          {/* Police Station */}
                          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                            <div className="text-[11px] text-indigo-400 font-semibold flex items-center gap-1.5 mb-1">
                              <Shield className="w-3.5 h-3.5" /> Nearest Police Station
                            </div>
                            {inc.assignedResources?.policeStationName ? (
                              <>
                                <div className="text-xs font-bold text-white">
                                  {inc.assignedResources.policeStationName}
                                </div>
                                <div className="text-[11px] text-emerald-300 mt-0.5 flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" /> Case Details Transmitted
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  {inc.assignedResources.policeStationPhone} • {inc.assignedResources.policeDistanceKm} km
                                </div>
                              </>
                            ) : (
                              <div className="text-xs text-slate-500">Pending police dispatch</div>
                            )}
                          </div>
                        </div>

                        {/* Live Timeline */}
                        {inc.timeline?.length > 0 && (
                          <div className="pt-2 border-t border-slate-800/80 space-y-1">
                            {inc.timeline.slice(-4).map((t, idx) => (
                              <div key={idx} className="flex items-center gap-2 text-[11px] text-slate-400">
                                <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                                <span className="font-semibold text-slate-200">{t.event}:</span>
                                <span className="truncate">{t.detail}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : (
          /* PUBLIC LIVE RESOURCE ACCESSIBILITY TAB */
          <div className="space-y-6">
            <LiveGisMap
              incidents={myIncidents}
              hospitals={resources.hospitals}
              ambulances={resources.ambulances}
              policeStations={resources.policeStations}
              fireTrucks={resources.fireTrucks}
              rescueTeams={resources.rescueTeams}
              userLocation={coords}
              height="380px"
            />

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Public Live Emergency Directory (Sorted by Distance from You)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Open real-time visibility of hospital bed capacity, ambulance availability, and nearest police station contacts.
                  </p>
                </div>

                <div className="flex gap-2">
                  {[
                    { id: 'hospitals', label: `Hospitals (${resources.hospitals.length})` },
                    { id: 'ambulances', label: `Ambulances (${resources.ambulances.length})` },
                    { id: 'police', label: `Police Stations (${resources.policeStations.length})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setPublicFilter(tab.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                        publicFilter === tab.id
                          ? 'bg-sky-600 border-sky-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {publicFilter === 'hospitals' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {resources.hospitals.map((h) => (
                    <div key={h._id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-white">{h.name}</h3>
                        <StatusBadge value={h.status} />
                      </div>
                      <p className="text-xs text-slate-400">{h.address}</p>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div className="p-2 rounded-lg bg-slate-900 text-center">
                          <div className="text-[10px] text-slate-400">Available Beds</div>
                          <div className="text-base font-bold text-emerald-400">
                            {h.availableBeds} <span className="text-xs text-slate-500">/ {h.totalBeds}</span>
                          </div>
                        </div>
                        <div className="p-2 rounded-lg bg-slate-900 text-center">
                          <div className="text-[10px] text-slate-400">ICU Free</div>
                          <div className="text-base font-bold text-sky-400">
                            {h.availableIcuBeds} <span className="text-xs text-slate-500">/ {h.icuBeds}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs pt-1 text-slate-300">
                        <span className="flex items-center gap-1">
                          <PhoneCall className="w-3.5 h-3.5 text-emerald-400" /> {h.phone}
                        </span>
                        {h.distanceKm !== undefined && (
                          <span className="font-mono text-sky-300 flex items-center gap-1">
                            <Navigation className="w-3 h-3" /> {h.distanceKm} km
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {publicFilter === 'ambulances' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {resources.ambulances.map((a) => (
                    <div key={a._id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="text-sm font-bold text-white">{a.unitCode}</h3>
                          <p className="text-xs text-slate-400">
                            {a.type} • {a.vehicleNumber}
                          </p>
                        </div>
                        <StatusBadge value={a.status} />
                      </div>
                      <div className="text-xs text-slate-300">Driver: {a.driverName}</div>
                      <div className="flex items-center justify-between text-xs text-slate-300">
                        <span className="flex items-center gap-1">
                          <PhoneCall className="w-3.5 h-3.5 text-sky-400" /> {a.driverPhone}
                        </span>
                        {a.distanceKm !== undefined && (
                          <span className="font-mono text-sky-300">{a.distanceKm} km away</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {publicFilter === 'police' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {resources.policeStations.map((p) => (
                    <div key={p._id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <div className="flex items-start justify-between">
                        <h3 className="text-sm font-bold text-white">{p.name}</h3>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                          {p.jurisdiction}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">{p.address}</p>
                      <div className="flex items-center justify-between text-xs text-slate-300 pt-1">
                        <span className="flex items-center gap-1">
                          <PhoneCall className="w-3.5 h-3.5 text-indigo-400" /> {p.phone}
                        </span>
                        {p.distanceKm !== undefined && (
                          <span className="font-mono text-indigo-300">{p.distanceKm} km away</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
