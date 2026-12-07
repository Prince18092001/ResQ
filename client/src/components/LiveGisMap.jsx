import React, { useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';

function createBadgeIcon(label, bgHex, borderHex, pulse = false) {
  return L.divIcon({
    className: 'custom-resq-icon',
    html: `<div class="${pulse ? 'resq-pulse-marker' : ''}" style="
      width: 28px; height: 28px; border-radius: 9999px;
      background: ${bgHex}; border: 2px solid ${borderHex};
      color: #fff; font-weight: 800; font-size: 11px;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 4px 10px rgba(0,0,0,0.45);
    ">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click(e) {
      if (onMapClick) onMapClick({ lat: Number(e.latlng.lat.toFixed(5)), lng: Number(e.latlng.lng.toFixed(5)) });
    },
  });
  return null;
}

export default function LiveGisMap({
  incidents = [],
  hospitals = [],
  ambulances = [],
  fireTrucks = [],
  rescueTeams = [],
  policeStations = [],
  userLocation = null,
  onSelectIncident = null,
  onMapClick = null,
  height = '480px',
  showLayerControls = true,
}) {
  const [layers, setLayers] = useState({
    incidents: true,
    hospitals: true,
    ambulances: true,
    fireTrucks: true,
    rescueTeams: true,
    policeStations: true,
    vectors: true,
  });

  const center = useMemo(() => {
    if (userLocation?.lat && userLocation?.lng) return [userLocation.lat, userLocation.lng];
    const activeInc = incidents.find((i) => i.location?.lat && i.location?.lng);
    if (activeInc) return [activeInc.location.lat, activeInc.location.lng];
    if (hospitals[0]?.location) return [hospitals[0].location.lat, hospitals[0].location.lng];
    return [28.6139, 77.209];
  }, [userLocation, incidents, hospitals]);

  const icons = useMemo(
    () => ({
      hospital: createBadgeIcon('H', '#059669', '#a7f3d0'),
      ambulanceAvail: createBadgeIcon('A', '#0284c7', '#bae6fd'),
      ambulanceBusy: createBadgeIcon('A', '#d97706', '#fde68a'),
      fireTruck: createBadgeIcon('F', '#ea580c', '#fed7aa'),
      rescueTeam: createBadgeIcon('R', '#7c3aed', '#ddd6fe'),
      police: createBadgeIcon('P', '#4338ca', '#c7d2fe'),
      incidentActive: createBadgeIcon('!', '#dc2626', '#fecaca', true),
      incidentOther: createBadgeIcon('!', '#64748b', '#cbd5e1', false),
    }),
    []
  );

  const toggleLayer = (key) => setLayers((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 shadow-xl">
      {showLayerControls && (
        <div className="px-4 py-2.5 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            LIVE GIS OPERATION MAP
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {[
              { key: 'incidents', label: 'Incidents (!)', color: 'bg-red-500/20 text-red-300 border-red-500/40' },
              { key: 'hospitals', label: 'Hospitals (H)', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
              { key: 'ambulances', label: 'Ambulances (A)', color: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
              { key: 'fireTrucks', label: 'Fire (F)', color: 'bg-orange-500/20 text-orange-300 border-orange-500/40' },
              { key: 'rescueTeams', label: 'Rescue (R)', color: 'bg-violet-500/20 text-violet-300 border-violet-500/40' },
              { key: 'policeStations', label: 'Police (P)', color: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40' },
              { key: 'vectors', label: 'AI Dispatch Lines', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleLayer(item.key)}
                className={`px-2 py-0.5 rounded-md border transition ${
                  layers[item.key] ? item.color : 'bg-slate-800 text-slate-500 border-slate-700 opacity-60'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ height }} className="w-full relative">
        <MapContainer center={center} zoom={12} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {onMapClick && <MapClickHandler onMapClick={onMapClick} />}

          {userLocation?.lat && userLocation?.lng && (
            <CircleMarker
              center={[userLocation.lat, userLocation.lng]}
              radius={9}
              pathOptions={{ color: '#38bdf8', fillColor: '#0ea5e9', fillOpacity: 0.7 }}
            >
              <Popup>
                <div className="text-slate-900 text-xs">
                  <strong>Your GPS Location</strong>
                  <div>
                    {userLocation.lat.toFixed(5)}, {userLocation.lng.toFixed(5)}
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          )}

          {layers.hospitals &&
            hospitals.map((h) => (
              <Marker key={h._id} position={[h.location.lat, h.location.lng]} icon={icons.hospital}>
                <Popup>
                  <div className="text-slate-900 text-xs space-y-1 min-w-[180px]">
                    <div className="font-bold text-emerald-700">{h.name}</div>
                    <div>{h.address}</div>
                    <div>
                      Beds: <strong>{h.availableBeds}</strong>/{h.totalBeds} • ICU:{' '}
                      <strong>{h.availableIcuBeds}</strong>
                    </div>
                    <div>Phone: {h.phone}</div>
                  </div>
                </Popup>
              </Marker>
            ))}

          {layers.ambulances &&
            ambulances.map((a) => (
              <Marker
                key={a._id}
                position={[a.location.lat, a.location.lng]}
                icon={a.status === 'Available' ? icons.ambulanceAvail : icons.ambulanceBusy}
              >
                <Popup>
                  <div className="text-slate-900 text-xs space-y-1 min-w-[170px]">
                    <div className="font-bold text-sky-700">
                      {a.unitCode} ({a.type})
                    </div>
                    <div>Vehicle: {a.vehicleNumber}</div>
                    <div>
                      Driver: {a.driverName} ({a.driverPhone})
                    </div>
                    <div>
                      Status: <strong>{a.status}</strong>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}

          {layers.fireTrucks &&
            fireTrucks.map((f) => (
              <Marker key={f._id} position={[f.location.lat, f.location.lng]} icon={icons.fireTruck}>
                <Popup>
                  <div className="text-slate-900 text-xs space-y-1">
                    <div className="font-bold text-orange-700">{f.unitCode}</div>
                    <div>{f.stationName}</div>
                    <div>
                      Tank: {f.waterCapacityLiters}L • Crew: {f.crewCount}
                    </div>
                    <div>
                      Status: <strong>{f.status}</strong>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}

          {layers.rescueTeams &&
            rescueTeams.map((r) => (
              <Marker key={r._id} position={[r.location.lat, r.location.lng]} icon={icons.rescueTeam}>
                <Popup>
                  <div className="text-slate-900 text-xs space-y-1">
                    <div className="font-bold text-violet-700">{r.teamName}</div>
                    <div>Specialty: {r.specialty}</div>
                    <div>
                      Leader: {r.leaderName} ({r.membersCount} members)
                    </div>
                    <div>
                      Status: <strong>{r.status}</strong>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}

          {layers.policeStations &&
            policeStations.map((p) => (
              <Marker key={p._id} position={[p.location.lat, p.location.lng]} icon={icons.police}>
                <Popup>
                  <div className="text-slate-900 text-xs space-y-1">
                    <div className="font-bold text-indigo-700">{p.name}</div>
                    <div>Jurisdiction: {p.jurisdiction}</div>
                    <div>Phone: {p.phone}</div>
                    <div>Active Alerts: {p.activeAlertsCount || 0}</div>
                  </div>
                </Popup>
              </Marker>
            ))}

          {layers.incidents &&
            incidents.map((inc) => {
              const isActive = ['Reported', 'AI Dispatched', 'En Route', 'On Scene'].includes(inc.status);
              return (
                <Marker
                  key={inc._id}
                  position={[inc.location.lat, inc.location.lng]}
                  icon={isActive ? icons.incidentActive : icons.incidentOther}
                >
                  <Popup>
                    <div className="text-slate-900 text-xs space-y-1.5 min-w-[210px]">
                      <div className="font-bold text-red-700">
                        {inc.caseNumber}: {inc.title}
                      </div>
                      {inc.liveImage && (
                        <img
                          src={inc.liveImage}
                          alt="Captured scene"
                          className="w-full h-24 object-cover rounded border border-slate-300"
                        />
                      )}
                      <div>
                        Type: <strong>{inc.emergencyType}</strong> • Severity: <strong>{inc.severity}</strong>
                      </div>
                      <div>
                        Status: <strong>{inc.status}</strong> • AI Flag:{' '}
                        <strong>{inc.aiAnalysis?.fakeProbability ?? 0}% Fake</strong>
                      </div>
                      {inc.assignedResources?.ambulanceCode && (
                        <div>Ambulance: {inc.assignedResources.ambulanceCode}</div>
                      )}
                      {inc.assignedResources?.hospitalName && (
                        <div>Hospital: {inc.assignedResources.hospitalName}</div>
                      )}
                      {inc.assignedResources?.policeStationName && (
                        <div>Police: {inc.assignedResources.policeStationName}</div>
                      )}
                      {onSelectIncident && (
                        <button
                          type="button"
                          onClick={() => onSelectIncident(inc)}
                          className="mt-1 w-full bg-slate-900 text-white py-1 px-2 rounded text-xs font-semibold hover:bg-slate-800"
                        >
                          Manage / Override Allocation
                        </button>
                      )}
                    </div>
                  </Popup>
                </Marker>
              );
            })}

          {layers.vectors &&
            incidents.map((inc) => {
              const isActive = ['AI Dispatched', 'En Route', 'On Scene'].includes(inc.status);
              if (!isActive) return null;
              const lines = [];
              const ambLoc = inc.assignedResources?.ambulance?.location;
              const hospLoc = inc.assignedResources?.hospital?.location;
              const polLoc = inc.assignedResources?.policeStation?.location;
              if (ambLoc?.lat && ambLoc?.lng) {
                lines.push(
                  <Polyline
                    key={`${inc._id}-amb`}
                    positions={[
                      [ambLoc.lat, ambLoc.lng],
                      [inc.location.lat, inc.location.lng],
                    ]}
                    pathOptions={{ color: '#0284c7', weight: 3, dashArray: '6 6' }}
                  />
                );
              }
              if (hospLoc?.lat && hospLoc?.lng) {
                lines.push(
                  <Polyline
                    key={`${inc._id}-hosp`}
                    positions={[
                      [inc.location.lat, inc.location.lng],
                      [hospLoc.lat, hospLoc.lng],
                    ]}
                    pathOptions={{ color: '#10b981', weight: 3, dashArray: '4 6' }}
                  />
                );
              }
              if (polLoc?.lat && polLoc?.lng) {
                lines.push(
                  <Polyline
                    key={`${inc._id}-pol`}
                    positions={[
                      [inc.location.lat, inc.location.lng],
                      [polLoc.lat, polLoc.lng],
                    ]}
                    pathOptions={{ color: '#6366f1', weight: 2, dashArray: '3 6' }}
                  />
                );
              }
              return lines;
            })}
        </MapContainer>
      </div>
    </div>
  );
}
