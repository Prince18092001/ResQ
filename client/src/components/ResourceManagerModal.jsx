import React, { useEffect, useState } from 'react';
import { X, Building2, Ambulance, Flame, LifeBuoy, Shield, Plus, Trash2 } from 'lucide-react';
import api from '../services/api';
import StatusBadge from './StatusBadge';

const TABS = [
  { id: 'hospital', label: 'Add Hospital', icon: Building2, color: 'text-emerald-400' },
  { id: 'ambulance', label: 'Add Ambulance', icon: Ambulance, color: 'text-sky-400' },
  { id: 'firetruck', label: 'Add Fire Truck', icon: Flame, color: 'text-orange-400' },
  { id: 'rescue', label: 'Add Rescue Team', icon: LifeBuoy, color: 'text-violet-400' },
  { id: 'police', label: 'Add Police Station', icon: Shield, color: 'text-indigo-400' },
];

export default function ResourceManagerModal({
  isOpen,
  initialTab = 'hospital',
  resources,
  onClose,
  onRefresh,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setMessage('');
      setError('');
    }
  }, [isOpen, initialTab]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [hospForm, setHospForm] = useState({
    name: '',
    address: '',
    lat: 28.621,
    lng: 77.215,
    totalBeds: 100,
    availableBeds: 25,
    icuBeds: 20,
    availableIcuBeds: 6,
    phone: '+91-11-2300-1000',
    specialties: 'Trauma, Cardiac, Emergency',
  });

  const [ambForm, setAmbForm] = useState({
    unitCode: '',
    vehicleNumber: '',
    driverName: '',
    driverPhone: '',
    type: 'ALS',
    lat: 28.618,
    lng: 77.212,
  });

  const [fireForm, setFireForm] = useState({
    unitCode: '',
    stationName: '',
    vehicleNumber: '',
    waterCapacityLiters: 6000,
    crewCount: 6,
    lat: 28.625,
    lng: 77.22,
  });

  const [rescueForm, setRescueForm] = useState({
    teamName: '',
    specialty: 'Search & Rescue',
    membersCount: 8,
    leaderName: '',
    phone: '',
    lat: 28.612,
    lng: 77.225,
  });

  const [policeForm, setPoliceForm] = useState({
    name: '',
    jurisdiction: '',
    address: '',
    phone: '',
    lat: 28.628,
    lng: 77.205,
  });

  if (!isOpen) return null;

  const resetFeedback = () => {
    setMessage('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    resetFeedback();
    setSubmitting(true);
    try {
      if (activeTab === 'hospital') {
        await api.post('/resources/hospitals', {
          name: hospForm.name,
          address: hospForm.address,
          location: { lat: Number(hospForm.lat), lng: Number(hospForm.lng) },
          totalBeds: Number(hospForm.totalBeds),
          availableBeds: Number(hospForm.availableBeds),
          icuBeds: Number(hospForm.icuBeds),
          availableIcuBeds: Number(hospForm.availableIcuBeds),
          phone: hospForm.phone,
          specialties: hospForm.specialties
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        });
        setHospForm((p) => ({ ...p, name: '', address: '' }));
        setMessage('Hospital added to live network & GIS map.');
      } else if (activeTab === 'ambulance') {
        await api.post('/resources/ambulances', {
          unitCode: ambForm.unitCode,
          vehicleNumber: ambForm.vehicleNumber,
          driverName: ambForm.driverName,
          driverPhone: ambForm.driverPhone,
          type: ambForm.type,
          location: { lat: Number(ambForm.lat), lng: Number(ambForm.lng) },
        });
        setAmbForm((p) => ({ ...p, unitCode: '', vehicleNumber: '', driverName: '', driverPhone: '' }));
        setMessage('Ambulance unit registered and marked Available.');
      } else if (activeTab === 'firetruck') {
        await api.post('/resources/fire-trucks', {
          unitCode: fireForm.unitCode,
          stationName: fireForm.stationName,
          vehicleNumber: fireForm.vehicleNumber,
          waterCapacityLiters: Number(fireForm.waterCapacityLiters),
          crewCount: Number(fireForm.crewCount),
          location: { lat: Number(fireForm.lat), lng: Number(fireForm.lng) },
        });
        setFireForm((p) => ({ ...p, unitCode: '', stationName: '', vehicleNumber: '' }));
        setMessage('Fire truck unit deployed to active fleet.');
      } else if (activeTab === 'rescue') {
        await api.post('/resources/rescue-teams', {
          teamName: rescueForm.teamName,
          specialty: rescueForm.specialty,
          membersCount: Number(rescueForm.membersCount),
          leaderName: rescueForm.leaderName,
          phone: rescueForm.phone,
          location: { lat: Number(rescueForm.lat), lng: Number(rescueForm.lng) },
        });
        setRescueForm((p) => ({ ...p, teamName: '', leaderName: '', phone: '' }));
        setMessage('Rescue team added to command roster.');
      } else if (activeTab === 'police') {
        await api.post('/resources/police-stations', {
          name: policeForm.name,
          jurisdiction: policeForm.jurisdiction,
          address: policeForm.address,
          phone: policeForm.phone,
          location: { lat: Number(policeForm.lat), lng: Number(policeForm.lng) },
        });
        setPoliceForm((p) => ({ ...p, name: '', jurisdiction: '', address: '', phone: '' }));
        setMessage('Police station added to dispatch grid.');
      }
      onRefresh?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add resource');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (endpoint, id) => {
    try {
      await api.delete(`/resources/${endpoint}/${id}`);
      onRefresh?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Emergency Resource Fleet & Facility Manager</h2>
            <p className="text-xs text-slate-400">
              Select a separate option below to add or inspect Hospitals, Ambulances, Fire Trucks, Rescue Teams, or Police Stations.
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Separate Option Selector */}
        <div className="px-6 py-3 bg-slate-950/50 border-b border-slate-800 flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  resetFeedback();
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                  active
                    ? 'bg-slate-800 border-slate-600 text-white shadow'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className={`w-4 h-4 ${tab.color}`} />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Form Column */}
          <form onSubmit={handleSubmit} className="lg:col-span-6 space-y-3">
            {message && (
              <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs">
                {message}
              </div>
            )}
            {error && (
              <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
                {error}
              </div>
            )}

            {activeTab === 'hospital' && (
              <>
                <Input label="Hospital Name" required value={hospForm.name} onChange={(v) => setHospForm({ ...hospForm, name: v })} placeholder="e.g. Metro Trauma Institute" />
                <Input label="Address" required value={hospForm.address} onChange={(v) => setHospForm({ ...hospForm, address: v })} placeholder="Street / Sector / City" />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Latitude" type="number" step="any" required value={hospForm.lat} onChange={(v) => setHospForm({ ...hospForm, lat: v })} />
                  <Input label="Longitude" type="number" step="any" required value={hospForm.lng} onChange={(v) => setHospForm({ ...hospForm, lng: v })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Total Beds" type="number" required value={hospForm.totalBeds} onChange={(v) => setHospForm({ ...hospForm, totalBeds: v })} />
                  <Input label="Available Beds" type="number" required value={hospForm.availableBeds} onChange={(v) => setHospForm({ ...hospForm, availableBeds: v })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="ICU Beds" type="number" value={hospForm.icuBeds} onChange={(v) => setHospForm({ ...hospForm, icuBeds: v })} />
                  <Input label="Available ICU" type="number" value={hospForm.availableIcuBeds} onChange={(v) => setHospForm({ ...hospForm, availableIcuBeds: v })} />
                </div>
                <Input label="Emergency Phone" required value={hospForm.phone} onChange={(v) => setHospForm({ ...hospForm, phone: v })} />
                <Input label="Specialties (comma separated)" value={hospForm.specialties} onChange={(v) => setHospForm({ ...hospForm, specialties: v })} />
              </>
            )}

            {activeTab === 'ambulance' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Unit Code" required value={ambForm.unitCode} onChange={(v) => setAmbForm({ ...ambForm, unitCode: v })} placeholder="AMB-NW-09" />
                  <Input label="Vehicle Number" required value={ambForm.vehicleNumber} onChange={(v) => setAmbForm({ ...ambForm, vehicleNumber: v })} placeholder="DL-01-EM-5501" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Driver Name" required value={ambForm.driverName} onChange={(v) => setAmbForm({ ...ambForm, driverName: v })} />
                  <Input label="Driver Phone" required value={ambForm.driverPhone} onChange={(v) => setAmbForm({ ...ambForm, driverPhone: v })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Ambulance Type</label>
                  <select
                    value={ambForm.type}
                    onChange={(e) => setAmbForm({ ...ambForm, type: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    <option value="ALS">ALS (Advanced Life Support)</option>
                    <option value="BLS">BLS (Basic Life Support)</option>
                    <option value="ICU-Mobile">ICU-Mobile</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Latitude" type="number" step="any" required value={ambForm.lat} onChange={(v) => setAmbForm({ ...ambForm, lat: v })} />
                  <Input label="Longitude" type="number" step="any" required value={ambForm.lng} onChange={(v) => setAmbForm({ ...ambForm, lng: v })} />
                </div>
              </>
            )}

            {activeTab === 'firetruck' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Unit Code" required value={fireForm.unitCode} onChange={(v) => setFireForm({ ...fireForm, unitCode: v })} placeholder="FIRE-SE-04" />
                  <Input label="Vehicle Number" required value={fireForm.vehicleNumber} onChange={(v) => setFireForm({ ...fireForm, vehicleNumber: v })} placeholder="DL-01-FR-220" />
                </div>
                <Input label="Fire Station Name" required value={fireForm.stationName} onChange={(v) => setFireForm({ ...fireForm, stationName: v })} />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Water Capacity (L)" type="number" value={fireForm.waterCapacityLiters} onChange={(v) => setFireForm({ ...fireForm, waterCapacityLiters: v })} />
                  <Input label="Crew Count" type="number" value={fireForm.crewCount} onChange={(v) => setFireForm({ ...fireForm, crewCount: v })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Latitude" type="number" step="any" required value={fireForm.lat} onChange={(v) => setFireForm({ ...fireForm, lat: v })} />
                  <Input label="Longitude" type="number" step="any" required value={fireForm.lng} onChange={(v) => setFireForm({ ...fireForm, lng: v })} />
                </div>
              </>
            )}

            {activeTab === 'rescue' && (
              <>
                <Input label="Team Name" required value={rescueForm.teamName} onChange={(v) => setRescueForm({ ...rescueForm, teamName: v })} placeholder="Delta Urban Rescue" />
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Specialty</label>
                  <select
                    value={rescueForm.specialty}
                    onChange={(e) => setRescueForm({ ...rescueForm, specialty: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    <option value="Search & Rescue">Search & Rescue</option>
                    <option value="Flood & Swift Water">Flood & Swift Water</option>
                    <option value="Structural Collapse">Structural Collapse</option>
                    <option value="HazMat">HazMat</option>
                    <option value="Medical Triage">Medical Triage</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Team Leader" required value={rescueForm.leaderName} onChange={(v) => setRescueForm({ ...rescueForm, leaderName: v })} />
                  <Input label="Members Count" type="number" value={rescueForm.membersCount} onChange={(v) => setRescueForm({ ...rescueForm, membersCount: v })} />
                </div>
                <Input label="Contact Phone" required value={rescueForm.phone} onChange={(v) => setRescueForm({ ...rescueForm, phone: v })} />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Latitude" type="number" step="any" required value={rescueForm.lat} onChange={(v) => setRescueForm({ ...rescueForm, lat: v })} />
                  <Input label="Longitude" type="number" step="any" required value={rescueForm.lng} onChange={(v) => setRescueForm({ ...rescueForm, lng: v })} />
                </div>
              </>
            )}

            {activeTab === 'police' && (
              <>
                <Input label="Station Name" required value={policeForm.name} onChange={(v) => setPoliceForm({ ...policeForm, name: v })} placeholder="Saket Police Station" />
                <Input label="Jurisdiction" required value={policeForm.jurisdiction} onChange={(v) => setPoliceForm({ ...policeForm, jurisdiction: v })} />
                <Input label="Address" required value={policeForm.address} onChange={(v) => setPoliceForm({ ...policeForm, address: v })} />
                <Input label="Emergency Phone" required value={policeForm.phone} onChange={(v) => setPoliceForm({ ...policeForm, phone: v })} />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Latitude" type="number" step="any" required value={policeForm.lat} onChange={(v) => setPoliceForm({ ...policeForm, lat: v })} />
                  <Input label="Longitude" type="number" step="any" required value={policeForm.lng} onChange={(v) => setPoliceForm({ ...policeForm, lng: v })} />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-xl transition text-sm"
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'Registering...' : `Register ${TABS.find((t) => t.id === activeTab)?.label.replace('Add ', '')}`}
            </button>
          </form>

          {/* Existing Roster Column */}
          <div className="lg:col-span-6 bg-slate-950/60 border border-slate-800 rounded-xl p-4 max-h-[420px] overflow-y-auto space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Active Fleet Roster
            </h3>

            {activeTab === 'hospital' &&
              resources.hospitals?.map((h) => (
                <div key={h._id} className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-white">{h.name}</p>
                    <p className="text-xs text-slate-400">
                      Beds: {h.availableBeds}/{h.totalBeds} • ICU: {h.availableIcuBeds}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge value={h.status} />
                    <button onClick={() => handleDelete('hospitals', h._id)} className="text-slate-500 hover:text-rose-400 p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

            {activeTab === 'ambulance' &&
              resources.ambulances?.map((a) => (
                <div key={a._id} className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {a.unitCode} <span className="text-xs text-slate-400">({a.type})</span>
                    </p>
                    <p className="text-xs text-slate-400">
                      {a.driverName} • {a.vehicleNumber}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge value={a.status} />
                    <button onClick={() => handleDelete('ambulances', a._id)} className="text-slate-500 hover:text-rose-400 p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

            {activeTab === 'firetruck' &&
              resources.fireTrucks?.map((f) => (
                <div key={f._id} className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-white">{f.unitCode}</p>
                    <p className="text-xs text-slate-400">
                      {f.stationName} • {f.waterCapacityLiters}L
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge value={f.status} />
                    <button onClick={() => handleDelete('fire-trucks', f._id)} className="text-slate-500 hover:text-rose-400 p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

            {activeTab === 'rescue' &&
              resources.rescueTeams?.map((r) => (
                <div key={r._id} className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-white">{r.teamName}</p>
                    <p className="text-xs text-slate-400">
                      {r.specialty} • {r.membersCount} personnel
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge value={r.status} />
                    <button onClick={() => handleDelete('rescue-teams', r._id)} className="text-slate-500 hover:text-rose-400 p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

            {activeTab === 'police' &&
              resources.policeStations?.map((p) => (
                <div key={p._id} className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-white">{p.name}</p>
                    <p className="text-xs text-slate-400">
                      {p.jurisdiction} • {p.phone}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-indigo-300">{p.activeAlertsCount} alerts</span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Input({ label, value, onChange, ...rest }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-300 mb-1">{label}</label>
      <input
        {...rest}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-rose-500"
      />
    </div>
  );
}
