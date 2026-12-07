const express = require('express');
const Hospital = require('../models/Hospital');
const Ambulance = require('../models/Ambulance');
const FireTruck = require('../models/FireTruck');
const RescueTeam = require('../models/RescueTeam');
const PoliceStation = require('../models/PoliceStation');
const { protect, adminOnly } = require('../middleware/auth');
const { haversineKm } = require('../services/aiCoordinator');

const router = express.Router();

function attachDistance(docs, lat, lng) {
  return docs
    .map((doc) => {
      const obj = doc.toObject();
      if (lat !== null && lng !== null && obj.location) {
        obj.distanceKm = haversineKm(lat, lng, obj.location.lat, obj.location.lng);
      }
      return obj;
    })
    .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
}

// GET /api/resources/live — Public/User & Admin live visibility of all resources
router.get('/live', protect, async (req, res) => {
  try {
    const lat = req.query.lat !== undefined ? Number(req.query.lat) : null;
    const lng = req.query.lng !== undefined ? Number(req.query.lng) : null;
    const hasCoords = lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng);

    const [hospitals, ambulances, fireTrucks, rescueTeams, policeStations] = await Promise.all([
      Hospital.find({}).sort({ name: 1 }),
      Ambulance.find({}).sort({ unitCode: 1 }),
      FireTruck.find({}).sort({ unitCode: 1 }),
      RescueTeam.find({}).sort({ teamName: 1 }),
      PoliceStation.find({}).sort({ name: 1 }),
    ]);

    res.json({
      hospitals: hasCoords ? attachDistance(hospitals, lat, lng) : hospitals,
      ambulances: hasCoords ? attachDistance(ambulances, lat, lng) : ambulances,
      fireTrucks: hasCoords ? attachDistance(fireTrucks, lat, lng) : fireTrucks,
      rescueTeams: hasCoords ? attachDistance(rescueTeams, lat, lng) : rescueTeams,
      policeStations: hasCoords ? attachDistance(policeStations, lat, lng) : policeStations,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load live resources', error: err.message });
  }
});

// --- ADMIN RESOURCE CREATION & MANAGEMENT ---

// Hospitals
router.post('/hospitals', protect, adminOnly, async (req, res) => {
  try {
    const hospital = await Hospital.create(req.body);
    req.app.get('io')?.emit('resources:updated');
    res.status(201).json({ hospital });
  } catch (err) {
    res.status(400).json({ message: 'Failed to add hospital', error: err.message });
  }
});

router.patch('/hospitals/:id', protect, adminOnly, async (req, res) => {
  try {
    const hospital = await Hospital.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!hospital) return res.status(404).json({ message: 'Hospital not found' });
    req.app.get('io')?.emit('resources:updated');
    res.json({ hospital });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update hospital', error: err.message });
  }
});

router.delete('/hospitals/:id', protect, adminOnly, async (req, res) => {
  try {
    await Hospital.findByIdAndDelete(req.params.id);
    req.app.get('io')?.emit('resources:updated');
    res.json({ message: 'Hospital removed' });
  } catch (err) {
    res.status(400).json({ message: 'Failed to remove hospital', error: err.message });
  }
});

// Ambulances
router.post('/ambulances', protect, adminOnly, async (req, res) => {
  try {
    const ambulance = await Ambulance.create(req.body);
    req.app.get('io')?.emit('resources:updated');
    res.status(201).json({ ambulance });
  } catch (err) {
    res.status(400).json({ message: 'Failed to add ambulance', error: err.message });
  }
});

router.patch('/ambulances/:id', protect, adminOnly, async (req, res) => {
  try {
    const ambulance = await Ambulance.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!ambulance) return res.status(404).json({ message: 'Ambulance not found' });
    req.app.get('io')?.emit('resources:updated');
    res.json({ ambulance });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update ambulance', error: err.message });
  }
});

router.delete('/ambulances/:id', protect, adminOnly, async (req, res) => {
  try {
    await Ambulance.findByIdAndDelete(req.params.id);
    req.app.get('io')?.emit('resources:updated');
    res.json({ message: 'Ambulance removed' });
  } catch (err) {
    res.status(400).json({ message: 'Failed to remove ambulance', error: err.message });
  }
});

// Fire Trucks
router.post('/fire-trucks', protect, adminOnly, async (req, res) => {
  try {
    const fireTruck = await FireTruck.create(req.body);
    req.app.get('io')?.emit('resources:updated');
    res.status(201).json({ fireTruck });
  } catch (err) {
    res.status(400).json({ message: 'Failed to add fire truck', error: err.message });
  }
});

router.patch('/fire-trucks/:id', protect, adminOnly, async (req, res) => {
  try {
    const fireTruck = await FireTruck.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!fireTruck) return res.status(404).json({ message: 'Fire truck not found' });
    req.app.get('io')?.emit('resources:updated');
    res.json({ fireTruck });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update fire truck', error: err.message });
  }
});

router.delete('/fire-trucks/:id', protect, adminOnly, async (req, res) => {
  try {
    await FireTruck.findByIdAndDelete(req.params.id);
    req.app.get('io')?.emit('resources:updated');
    res.json({ message: 'Fire truck removed' });
  } catch (err) {
    res.status(400).json({ message: 'Failed to remove fire truck', error: err.message });
  }
});

// Rescue Teams
router.post('/rescue-teams', protect, adminOnly, async (req, res) => {
  try {
    const rescueTeam = await RescueTeam.create(req.body);
    req.app.get('io')?.emit('resources:updated');
    res.status(201).json({ rescueTeam });
  } catch (err) {
    res.status(400).json({ message: 'Failed to add rescue team', error: err.message });
  }
});

router.patch('/rescue-teams/:id', protect, adminOnly, async (req, res) => {
  try {
    const rescueTeam = await RescueTeam.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!rescueTeam) return res.status(404).json({ message: 'Rescue team not found' });
    req.app.get('io')?.emit('resources:updated');
    res.json({ rescueTeam });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update rescue team', error: err.message });
  }
});

router.delete('/rescue-teams/:id', protect, adminOnly, async (req, res) => {
  try {
    await RescueTeam.findByIdAndDelete(req.params.id);
    req.app.get('io')?.emit('resources:updated');
    res.json({ message: 'Rescue team removed' });
  } catch (err) {
    res.status(400).json({ message: 'Failed to remove rescue team', error: err.message });
  }
});

// Police Stations
router.post('/police-stations', protect, adminOnly, async (req, res) => {
  try {
    const policeStation = await PoliceStation.create(req.body);
    req.app.get('io')?.emit('resources:updated');
    res.status(201).json({ policeStation });
  } catch (err) {
    res.status(400).json({ message: 'Failed to add police station', error: err.message });
  }
});

module.exports = router;
