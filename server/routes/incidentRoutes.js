const express = require('express');
const Incident = require('../models/Incident');
const Hospital = require('../models/Hospital');
const Ambulance = require('../models/Ambulance');
const FireTruck = require('../models/FireTruck');
const RescueTeam = require('../models/RescueTeam');
const PoliceStation = require('../models/PoliceStation');
const { protect, adminOnly } = require('../middleware/auth');
const { coordinateEmergencyDispatch, haversineKm } = require('../services/aiCoordinator');

const router = express.Router();

function populateIncidentQuery(query) {
  return query
    .populate('assignedResources.hospital', 'name address phone availableBeds totalBeds availableIcuBeds location')
    .populate('assignedResources.ambulance', 'unitCode vehicleNumber driverName driverPhone type status location')
    .populate('assignedResources.fireTruck', 'unitCode stationName vehicleNumber status location')
    .populate('assignedResources.rescueTeam', 'teamName specialty leaderName phone membersCount status location')
    .populate('assignedResources.policeStation', 'name jurisdiction phone address location');
}

async function releaseIncidentResources(incident) {
  const resIds = incident.assignedResources || {};

  if (resIds.ambulance) {
    await Ambulance.findByIdAndUpdate(resIds.ambulance, {
      status: 'Available',
      assignedIncidentId: null,
    });
  }
  if (resIds.fireTruck) {
    await FireTruck.findByIdAndUpdate(resIds.fireTruck, {
      status: 'Available',
      assignedIncidentId: null,
    });
  }
  if (resIds.rescueTeam) {
    await RescueTeam.findByIdAndUpdate(resIds.rescueTeam, {
      status: 'Available',
      assignedIncidentId: null,
    });
  }
  if (resIds.hospital && resIds.bedsReserved > 0) {
    const hosp = await Hospital.findById(resIds.hospital);
    if (hosp) {
      hosp.availableBeds = Math.min(hosp.totalBeds, hosp.availableBeds + resIds.bedsReserved);
      if (hosp.availableBeds > 0 && hosp.status === 'Full') {
        hosp.status = 'Active';
      }
      await hosp.save();
    }
  }
}

// POST /api/incidents — User reports a new emergency (requires compulsory live camera photo)
router.post('/', protect, async (req, res) => {
  try {
    const { title, emergencyType, severity, peopleAffected, location, description, liveImage, imageMeta } = req.body;

    if (!title || !emergencyType || !severity || !peopleAffected || !location || !description) {
      return res.status(400).json({ message: 'All incident fields including GPS location are required' });
    }

    if (!liveImage || typeof liveImage !== 'string' || !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(liveImage)) {
      return res.status(400).json({
        message: 'A live captured camera photo is compulsory as the sole basis for AI authenticity verification.',
      });
    }

    const lat = Number(location.lat);
    const lng = Number(location.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ message: 'Valid numeric GPS latitude and longitude are required' });
    }

    const area =
      location.area ||
      (location.address ? location.address.split(',')[0].trim() : `Sector (${lat.toFixed(2)}, ${lng.toFixed(2)})`);

    const incident = await coordinateEmergencyDispatch(
      {
        title,
        emergencyType,
        severity,
        peopleAffected: Number(peopleAffected),
        location: {
          lat,
          lng,
          address: location.address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          area,
          accuracy: location.accuracy || null,
        },
        description,
        liveImage,
        imageMeta,
      },
      req.user
    );

    const populated = await populateIncidentQuery(Incident.findById(incident._id));

    const io = req.app.get('io');
    if (io) {
      io.emit('incident:created', populated);
      io.emit('resources:updated');
    }

    res.status(201).json({ incident: populated });
  } catch (err) {
    console.error('[Incident Create Error]', err);
    res.status(500).json({ message: 'Failed to process emergency report', error: err.message });
  }
});

// GET /api/incidents/my — User tracks their submitted emergencies
router.get('/my', protect, async (req, res) => {
  try {
    const incidents = await populateIncidentQuery(
      Incident.find({ reportedBy: req.user._id }).sort({ createdAt: -1 })
    );
    res.json({ incidents });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load your incidents', error: err.message });
  }
});

// GET /api/incidents — Admin full incident registry
router.get('/', protect, adminOnly, async (req, res) => {
  try {
    const { aiStatus, status, search } = req.query;
    const filter = {};
    if (aiStatus && aiStatus !== 'ALL') {
      filter['aiAnalysis.approvalStatus'] = aiStatus;
    }
    if (status && status !== 'ALL') {
      filter.status = status;
    }
    if (search) {
      const regex = new RegExp(search, 'i');
      filter.$or = [
        { caseNumber: regex },
        { title: regex },
        { reporterName: regex },
        { 'location.address': regex },
        { 'location.area': regex },
      ];
    }

    const incidents = await populateIncidentQuery(Incident.find(filter).sort({ createdAt: -1 }));
    res.json({ incidents });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch incident registry', error: err.message });
  }
});

// GET /api/incidents/:id — Single incident details
router.get('/:id', protect, async (req, res) => {
  try {
    const incident = await populateIncidentQuery(Incident.findById(req.params.id));
    if (!incident) return res.status(404).json({ message: 'Incident not found' });

    if (req.user.role !== 'admin' && String(incident.reportedBy) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    res.json({ incident });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load incident', error: err.message });
  }
});

// PATCH /api/incidents/:id/admin-override — Admin stops or alters AI resource allocation
router.patch('/:id/admin-override', protect, adminOnly, async (req, res) => {
  try {
    const { action, reason, hospitalId, ambulanceId, fireTruckId, rescueTeamId, policeStationId, newStatus } = req.body;
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ message: 'Incident not found' });

    const adminName = req.user.name || 'Admin Commander';
    const overrideNote = reason || 'Admin Command operational override';

    if (action === 'STOP_ALLOCATION') {
      await releaseIncidentResources(incident);
      incident.assignedResources.hospital = null;
      incident.assignedResources.hospitalName = '';
      incident.assignedResources.bedsReserved = 0;
      incident.assignedResources.ambulance = null;
      incident.assignedResources.ambulanceCode = '';
      incident.assignedResources.ambulanceEtaMinutes = null;
      incident.assignedResources.fireTruck = null;
      incident.assignedResources.fireTruckCode = '';
      incident.assignedResources.rescueTeam = null;
      incident.assignedResources.rescueTeamName = '';
      incident.status = 'Halted by Admin';
      incident.adminOverride = {
        overridden: true,
        action: 'STOP_ALLOCATION',
        reason: overrideNote,
        overriddenBy: adminName,
        overriddenAt: new Date(),
      };
      incident.timeline.push({
        event: 'AI Resource Allocation Stopped by Admin',
        actor: adminName,
        detail: `Recalled assigned ambulance/units and released bed reservation. Reason: ${overrideNote}`,
        timestamp: new Date(),
      });
    } else if (action === 'ALTER_RESOURCES') {
      // Alter Ambulance
      if (ambulanceId !== undefined) {
        if (incident.assignedResources.ambulance) {
          await Ambulance.findByIdAndUpdate(incident.assignedResources.ambulance, {
            status: 'Available',
            assignedIncidentId: null,
          });
        }
        if (ambulanceId) {
          const newAmb = await Ambulance.findById(ambulanceId);
          if (newAmb) {
            newAmb.status = 'Dispatched';
            newAmb.assignedIncidentId = incident._id;
            await newAmb.save();
            const dist = haversineKm(
              incident.location.lat,
              incident.location.lng,
              newAmb.location.lat,
              newAmb.location.lng
            );
            incident.assignedResources.ambulance = newAmb._id;
            incident.assignedResources.ambulanceCode = newAmb.unitCode;
            incident.assignedResources.ambulanceDistanceKm = dist;
            incident.assignedResources.ambulanceEtaMinutes = Math.max(3, Math.round((dist / 40) * 60 + 2));
          }
        } else {
          incident.assignedResources.ambulance = null;
          incident.assignedResources.ambulanceCode = '';
          incident.assignedResources.ambulanceEtaMinutes = null;
        }
      }

      // Alter Hospital
      if (hospitalId !== undefined) {
        if (incident.assignedResources.hospital && incident.assignedResources.bedsReserved > 0) {
          const oldHosp = await Hospital.findById(incident.assignedResources.hospital);
          if (oldHosp) {
            oldHosp.availableBeds = Math.min(oldHosp.totalBeds, oldHosp.availableBeds + incident.assignedResources.bedsReserved);
            if (oldHosp.availableBeds > 0 && oldHosp.status === 'Full') oldHosp.status = 'Active';
            await oldHosp.save();
          }
        }
        if (hospitalId) {
          const newHosp = await Hospital.findById(hospitalId);
          if (newHosp) {
            const reserve = Math.max(1, Math.min(incident.peopleAffected, 3, newHosp.availableBeds));
            newHosp.availableBeds = Math.max(0, newHosp.availableBeds - reserve);
            if (newHosp.availableBeds === 0) newHosp.status = 'Full';
            await newHosp.save();
            incident.assignedResources.hospital = newHosp._id;
            incident.assignedResources.hospitalName = newHosp.name;
            incident.assignedResources.hospitalDistanceKm = haversineKm(
              incident.location.lat,
              incident.location.lng,
              newHosp.location.lat,
              newHosp.location.lng
            );
            incident.assignedResources.bedsReserved = reserve;
          }
        } else {
          incident.assignedResources.hospital = null;
          incident.assignedResources.hospitalName = '';
          incident.assignedResources.bedsReserved = 0;
        }
      }

      // Alter Fire Truck
      if (fireTruckId !== undefined) {
        if (incident.assignedResources.fireTruck) {
          await FireTruck.findByIdAndUpdate(incident.assignedResources.fireTruck, {
            status: 'Available',
            assignedIncidentId: null,
          });
        }
        if (fireTruckId) {
          const ft = await FireTruck.findById(fireTruckId);
          if (ft) {
            ft.status = 'Dispatched';
            ft.assignedIncidentId = incident._id;
            await ft.save();
            incident.assignedResources.fireTruck = ft._id;
            incident.assignedResources.fireTruckCode = ft.unitCode;
          }
        } else {
          incident.assignedResources.fireTruck = null;
          incident.assignedResources.fireTruckCode = '';
        }
      }

      // Alter Rescue Team
      if (rescueTeamId !== undefined) {
        if (incident.assignedResources.rescueTeam) {
          await RescueTeam.findByIdAndUpdate(incident.assignedResources.rescueTeam, {
            status: 'Available',
            assignedIncidentId: null,
          });
        }
        if (rescueTeamId) {
          const rt = await RescueTeam.findById(rescueTeamId);
          if (rt) {
            rt.status = 'Dispatched';
            rt.assignedIncidentId = incident._id;
            await rt.save();
            incident.assignedResources.rescueTeam = rt._id;
            incident.assignedResources.rescueTeamName = rt.teamName;
          }
        } else {
          incident.assignedResources.rescueTeam = null;
          incident.assignedResources.rescueTeamName = '';
        }
      }

      // Alter Police Station
      if (policeStationId) {
        const ps = await PoliceStation.findById(policeStationId);
        if (ps) {
          ps.activeAlertsCount = (ps.activeAlertsCount || 0) + 1;
          await ps.save();
          incident.assignedResources.policeStation = ps._id;
          incident.assignedResources.policeStationName = ps.name;
          incident.assignedResources.policeStationPhone = ps.phone;
          incident.assignedResources.policeCaseDispatched = true;
          incident.assignedResources.policeDispatchedAt = new Date();
        }
      }

      if (incident.status === 'Halted by Admin' || incident.status === 'AI Rejected') {
        incident.status = 'AI Dispatched';
      }

      incident.adminOverride = {
        overridden: true,
        action: 'ALTER_RESOURCES',
        reason: overrideNote,
        overriddenBy: adminName,
        overriddenAt: new Date(),
      };
      incident.timeline.push({
        event: 'Resources Reassigned by Admin',
        actor: adminName,
        detail: `Admin modified active dispatch allocation. Note: ${overrideNote}`,
        timestamp: new Date(),
      });
    } else if (action === 'APPROVE_AI_REJECTED') {
      incident.aiAnalysis.approvalStatus = 'AI_APPROVED';
      incident.status = 'Reported';
      incident.adminOverride = {
        overridden: true,
        action: 'APPROVE_AI_REJECTED',
        reason: overrideNote,
        overriddenBy: adminName,
        overriddenAt: new Date(),
      };
      incident.timeline.push({
        event: 'Admin Approved Flagged Incident',
        actor: adminName,
        detail: `Overrode AI rejection. Reason: ${overrideNote}`,
        timestamp: new Date(),
      });
    } else if (action === 'REJECT_INCIDENT') {
      await releaseIncidentResources(incident);
      incident.aiAnalysis.approvalStatus = 'AI_REJECTED';
      incident.status = 'AI Rejected';
      incident.adminOverride = {
        overridden: true,
        action: 'REJECT_INCIDENT',
        reason: overrideNote,
        overriddenBy: adminName,
        overriddenAt: new Date(),
      };
      incident.timeline.push({
        event: 'Incident Rejected by Admin',
        actor: adminName,
        detail: `Marked invalid and released all units. Reason: ${overrideNote}`,
        timestamp: new Date(),
      });
    } else if (action === 'UPDATE_STATUS' && newStatus) {
      if (newStatus === 'Resolved') {
        await releaseIncidentResources(incident);
      }
      incident.status = newStatus;
      incident.timeline.push({
        event: `Status Updated to ${newStatus}`,
        actor: adminName,
        detail: overrideNote,
        timestamp: new Date(),
      });
    } else {
      return res.status(400).json({ message: 'Unsupported admin override action' });
    }

    await incident.save();
    const populated = await populateIncidentQuery(Incident.findById(incident._id));

    const io = req.app.get('io');
    if (io) {
      io.emit('incident:updated', populated);
      io.emit('resources:updated');
    }

    res.json({ incident: populated });
  } catch (err) {
    console.error('[Admin Override Error]', err);
    res.status(500).json({ message: 'Failed to apply admin override', error: err.message });
  }
});

module.exports = router;
