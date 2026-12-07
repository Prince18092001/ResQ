const { PNG } = require('pngjs');
const User = require('../models/User');
const Hospital = require('../models/Hospital');
const Ambulance = require('../models/Ambulance');
const FireTruck = require('../models/FireTruck');
const RescueTeam = require('../models/RescueTeam');
const PoliceStation = require('../models/PoliceStation');
const Incident = require('../models/Incident');

function makeSamplePngDataUrl(kind = 'scene', seedShift = 0) {
  const width = 180;
  const height = 120;
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (width * y + x) << 2;
      if (kind === 'blank') {
        png.data[idx] = 8;
        png.data[idx + 1] = 8;
        png.data[idx + 2] = 8;
      } else {
        // Textured scene gradient with emergency contrast
        png.data[idx] = (x * 3 + y * 2 + seedShift) % 255;
        png.data[idx + 1] = (x * 2 + y * 5 + 40) % 220;
        png.data[idx + 2] = (x * 5 + y + 90) % 230;
      }
      png.data[idx + 3] = 255;
    }
  }
  const buf = PNG.sync.write(png);
  return `data:image/png;base64,${buf.toString('base64')}`;
}

async function seedIfEmpty() {
  const userCount = await User.countDocuments();
  if (userCount > 0) return;

  console.log('[Seed] Populating initial ResQ emergency coordination data...');

  const demoUser = await User.create({
    name: 'Aarav Sharma',
    email: 'user@resq.org',
    password: 'user123',
    phone: '+91-98110-44521',
    role: 'user',
  });

  const secondUser = await User.create({
    name: 'Priya Verma',
    email: 'priya@resq.org',
    password: 'user123',
    phone: '+91-98712-33019',
    role: 'user',
  });

  await User.create({
    name: 'Commander Vikram Rathore',
    email: 'admin@resq.org',
    password: 'admin123',
    phone: '+91-11-2345-9900',
    role: 'admin',
    badgeId: 'CMD-RESQ-01',
  });

  const hospitals = await Hospital.insertMany([
    {
      name: 'AIIMS Trauma & Emergency Center',
      address: 'Sri Aurobindo Marg, Ansari Nagar, New Delhi',
      location: { lat: 28.5672, lng: 77.21 },
      totalBeds: 180,
      availableBeds: 34,
      icuBeds: 40,
      availableIcuBeds: 9,
      phone: '+91-11-2658-8500',
      specialties: ['Trauma', 'Cardiac', 'Neuro', 'Burn Unit'],
      status: 'Active',
    },
    {
      name: 'Safdarjung Rapid Care Hospital',
      address: 'Ring Road, Safdarjung Enclave, New Delhi',
      location: { lat: 28.5685, lng: 77.2066 },
      totalBeds: 140,
      availableBeds: 22,
      icuBeds: 28,
      availableIcuBeds: 6,
      phone: '+91-11-2670-7444',
      specialties: ['Emergency', 'Orthopedics', 'Toxicology'],
      status: 'Active',
    },
    {
      name: 'Dr. Ram Manohar Lohia Hospital',
      address: 'Baba Kharak Singh Marg, Connaught Place',
      location: { lat: 28.6258, lng: 77.2022 },
      totalBeds: 120,
      availableBeds: 19,
      icuBeds: 24,
      availableIcuBeds: 5,
      phone: '+91-11-2340-4446',
      specialties: ['Cardiac', 'Emergency', 'General Trauma'],
      status: 'Active',
    },
    {
      name: 'Sir Ganga Ram Emergency Wing',
      address: 'Rajinder Nagar, Central Delhi',
      location: { lat: 28.6386, lng: 77.1895 },
      totalBeds: 110,
      availableBeds: 14,
      icuBeds: 20,
      availableIcuBeds: 4,
      phone: '+91-11-2575-0000',
      specialties: ['Cardiac', 'Pediatric Emergency', 'Trauma'],
      status: 'Active',
    },
    {
      name: 'Lok Nayak Emergency & Burns Center',
      address: 'Jawaharlal Nehru Marg, Delhi Gate',
      location: { lat: 28.6383, lng: 77.2392 },
      totalBeds: 160,
      availableBeds: 27,
      icuBeds: 30,
      availableIcuBeds: 7,
      phone: '+91-11-2323-6000',
      specialties: ['Burns', 'HazMat', 'Trauma'],
      status: 'Active',
    },
  ]);

  const ambulances = await Ambulance.insertMany([
    {
      unitCode: 'AMB-CP-01',
      vehicleNumber: 'DL-01-EM-4410',
      driverName: 'Rajesh Kumar',
      driverPhone: '+91-98101-11201',
      type: 'ALS',
      location: { lat: 28.6304, lng: 77.2177 },
      status: 'Available',
    },
    {
      unitCode: 'AMB-AI-02',
      vehicleNumber: 'DL-01-EM-4412',
      driverName: 'Suresh Yadav',
      driverPhone: '+91-98101-11202',
      type: 'ICU-Mobile',
      location: { lat: 28.5725, lng: 77.2155 },
      status: 'Available',
    },
    {
      unitCode: 'AMB-KB-03',
      vehicleNumber: 'DL-01-EM-4419',
      driverName: 'Manoj Singh',
      driverPhone: '+91-98101-11203',
      type: 'ALS',
      location: { lat: 28.6512, lng: 77.1904 },
      status: 'Available',
    },
    {
      unitCode: 'AMB-SE-04',
      vehicleNumber: 'DL-01-EM-4425',
      driverName: 'Deepak Negi',
      driverPhone: '+91-98101-11204',
      type: 'BLS',
      location: { lat: 28.5679, lng: 77.2248 },
      status: 'Available',
    },
    {
      unitCode: 'AMB-DG-05',
      vehicleNumber: 'DL-01-EM-4431',
      driverName: 'Imran Khan',
      driverPhone: '+91-98101-11205',
      type: 'ICU-Mobile',
      location: { lat: 28.6415, lng: 77.2412 },
      status: 'Available',
    },
  ]);

  const fireTrucks = await FireTruck.insertMany([
    {
      unitCode: 'FIRE-HQ-01',
      stationName: 'Connaught Circus Fire Station',
      vehicleNumber: 'DL-01-FR-101',
      waterCapacityLiters: 8000,
      crewCount: 7,
      location: { lat: 28.6338, lng: 77.2231 },
      status: 'Available',
    },
    {
      unitCode: 'FIRE-KB-02',
      stationName: 'Prasad Nagar Fire Station',
      vehicleNumber: 'DL-01-FR-108',
      waterCapacityLiters: 6000,
      crewCount: 6,
      location: { lat: 28.648, lng: 77.1842 },
      status: 'Available',
    },
    {
      unitCode: 'FIRE-SD-03',
      stationName: 'Bhikaji Cama Fire Station',
      vehicleNumber: 'DL-01-FR-114',
      waterCapacityLiters: 10000,
      crewCount: 8,
      location: { lat: 28.5698, lng: 77.189 },
      status: 'Available',
    },
  ]);

  const rescueTeams = await RescueTeam.insertMany([
    {
      teamName: 'NDRF Alpha Squad',
      specialty: 'Structural Collapse',
      membersCount: 10,
      leaderName: 'Inspector Ajay Rawat',
      phone: '+91-98180-77101',
      location: { lat: 28.6189, lng: 77.2295 },
      status: 'Available',
    },
    {
      teamName: 'Yamuna Swift Water Unit',
      specialty: 'Flood & Swift Water',
      membersCount: 8,
      leaderName: 'Captain Meera Nair',
      phone: '+91-98180-77102',
      location: { lat: 28.6442, lng: 77.251 },
      status: 'Available',
    },
    {
      teamName: 'HazMat Rapid Response',
      specialty: 'HazMat',
      membersCount: 6,
      leaderName: 'Dr. Kabir Malhotra',
      phone: '+91-98180-77103',
      location: { lat: 28.591, lng: 77.205 },
      status: 'Available',
    },
  ]);

  const policeStations = await PoliceStation.insertMany([
    {
      name: 'Connaught Place Police Station',
      jurisdiction: 'New Delhi Central',
      address: 'Baba Kharak Singh Marg, Connaught Place',
      phone: '+91-11-2336-1100',
      location: { lat: 28.6319, lng: 77.2136 },
      activeAlertsCount: 2,
    },
    {
      name: 'Hauz Khas Police Station',
      jurisdiction: 'South Delhi',
      address: 'Sri Aurobindo Marg, Hauz Khas',
      phone: '+91-11-2651-1100',
      location: { lat: 28.5542, lng: 77.2064 },
      activeAlertsCount: 1,
    },
    {
      name: 'Karol Bagh Police Station',
      jurisdiction: 'Central West Delhi',
      address: 'Desh Bandhu Gupta Road, Karol Bagh',
      phone: '+91-11-2572-1100',
      location: { lat: 28.6519, lng: 77.1909 },
      activeAlertsCount: 1,
    },
    {
      name: 'IP Estate Police Station',
      jurisdiction: 'Central East Delhi',
      address: 'Bahadur Shah Zafar Marg, ITO',
      phone: '+91-11-2331-1100',
      location: { lat: 28.6289, lng: 77.2405 },
      activeAlertsCount: 0,
    },
  ]);

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const sampleIncidents = [
    {
      caseNumber: 'RESQ-880101',
      reportedBy: demoUser._id,
      reporterName: demoUser.name,
      reporterPhone: demoUser.phone,
      title: 'Multi-Vehicle Highway Collision near Outer Circle',
      emergencyType: 'Accident',
      severity: 'Critical',
      peopleAffected: 4,
      location: {
        lat: 28.6329,
        lng: 77.2195,
        address: 'Outer Circle, Connaught Place, New Delhi',
        area: 'Connaught Place',
        accuracy: 12,
      },
      description: 'Two sedans and a delivery van collided at the radial crossing. Two passengers trapped with bleeding injuries.',
      liveImage: makeSamplePngDataUrl('scene', 15),
      imageMeta: { mimeType: 'image/png', width: 180, height: 120, captureSource: 'LIVE_CAMERA', capturedAt: new Date(now - 35 * 60 * 1000) },
      aiAnalysis: {
        analysisBasis: 'LIVE_IMAGE_ONLY',
        fakeProbability: 6,
        authenticityScore: 94,
        verdict: 'REAL',
        approvalStatus: 'AI_APPROVED',
        reasons: [
          'Verified direct live-camera stream frame capture',
          'Natural scene contrast & edge density detected in captured photo',
          'Unique image signature (no prior replay match)',
        ],
        analyzedAt: new Date(now - 35 * 60 * 1000),
      },
      assignedResources: {
        hospital: hospitals[2]._id,
        hospitalName: hospitals[2].name,
        hospitalDistanceKm: 1.87,
        bedsReserved: 3,
        ambulance: ambulances[0]._id,
        ambulanceCode: ambulances[0].unitCode,
        ambulanceDistanceKm: 0.33,
        ambulanceEtaMinutes: 3,
        fireTruck: fireTrucks[0]._id,
        fireTruckCode: fireTrucks[0].unitCode,
        policeStation: policeStations[0]._id,
        policeStationName: policeStations[0].name,
        policeStationPhone: policeStations[0].phone,
        policeDistanceKm: 0.59,
        policeCaseDispatched: true,
        policeDispatchedAt: new Date(now - 34 * 60 * 1000),
      },
      status: 'AI Dispatched',
      timeline: [
        {
          event: 'Incident Reported',
          actor: demoUser.name,
          detail: 'Submitted Multi-Vehicle Highway Collision near Outer Circle',
          timestamp: new Date(now - 35 * 60 * 1000),
        },
        {
          event: 'AI Authenticity Analysis',
          actor: 'ResQ AI Engine',
          detail: 'Fake Risk: 6% | Verdict: REAL (AI_APPROVED)',
          timestamp: new Date(now - 35 * 60 * 1000),
        },
        {
          event: 'Police Station Notified',
          actor: 'ResQ AI Engine',
          detail: 'Case dossier transmitted to Connaught Place Police Station.',
          timestamp: new Date(now - 34 * 60 * 1000),
        },
      ],
      createdAt: new Date(now - 35 * 60 * 1000),
    },
    {
      caseNumber: 'RESQ-880102',
      reportedBy: secondUser._id,
      reporterName: secondUser.name,
      reporterPhone: secondUser.phone,
      title: 'Electrical Transformer Fire in Commercial Block',
      emergencyType: 'Fire',
      severity: 'High',
      peopleAffected: 6,
      location: {
        lat: 28.6502,
        lng: 77.1912,
        address: 'Ajmal Khan Road, Karol Bagh, New Delhi',
        area: 'Karol Bagh',
        accuracy: 18,
      },
      description: 'Heavy smoke and sparks coming from basement transformer near market complex. Shopkeepers evacuating.',
      liveImage: makeSamplePngDataUrl('scene', 45),
      imageMeta: { mimeType: 'image/png', width: 180, height: 120, captureSource: 'LIVE_CAMERA', capturedAt: new Date(now - 1 * dayMs) },
      aiAnalysis: {
        analysisBasis: 'LIVE_IMAGE_ONLY',
        fakeProbability: 9,
        authenticityScore: 91,
        verdict: 'REAL',
        approvalStatus: 'AI_APPROVED',
        reasons: [
          'Verified direct live-camera stream frame capture',
          'Rich real-world visual texture & luminance variance detected',
        ],
        analyzedAt: new Date(now - 1 * dayMs),
      },
      assignedResources: {
        hospital: hospitals[3]._id,
        hospitalName: hospitals[3].name,
        hospitalDistanceKm: 1.3,
        bedsReserved: 2,
        ambulance: ambulances[2]._id,
        ambulanceCode: ambulances[2].unitCode,
        ambulanceDistanceKm: 0.14,
        ambulanceEtaMinutes: 3,
        fireTruck: fireTrucks[1]._id,
        fireTruckCode: fireTrucks[1].unitCode,
        policeStation: policeStations[2]._id,
        policeStationName: policeStations[2].name,
        policeStationPhone: policeStations[2].phone,
        policeDistanceKm: 0.19,
        policeCaseDispatched: true,
        policeDispatchedAt: new Date(now - 1 * dayMs),
      },
      status: 'On Scene',
      createdAt: new Date(now - 1 * dayMs),
    },
    {
      caseNumber: 'RESQ-880103',
      reportedBy: demoUser._id,
      reporterName: demoUser.name,
      reporterPhone: demoUser.phone,
      title: 'Sudden Cardiac Arrest at Metro Exit',
      emergencyType: 'Medical',
      severity: 'Critical',
      peopleAffected: 1,
      location: {
        lat: 28.5665,
        lng: 77.2091,
        address: 'AIIMS Metro Gate 2, South Extension, New Delhi',
        area: 'South Extension',
        accuracy: 9,
      },
      description: 'Elderly male collapsed unconscious near gate 2, irregular breathing, bystander performing CPR.',
      liveImage: makeSamplePngDataUrl('scene', 85),
      imageMeta: { mimeType: 'image/png', width: 180, height: 120, captureSource: 'LIVE_CAMERA', capturedAt: new Date(now - 2 * dayMs) },
      aiAnalysis: {
        analysisBasis: 'LIVE_IMAGE_ONLY',
        fakeProbability: 4,
        authenticityScore: 96,
        verdict: 'REAL',
        approvalStatus: 'AI_APPROVED',
        reasons: ['Verified direct live-camera frame capture', 'Natural scene contrast and unique image signature'],
        analyzedAt: new Date(now - 2 * dayMs),
      },
      assignedResources: {
        hospital: hospitals[0]._id,
        hospitalName: hospitals[0].name,
        hospitalDistanceKm: 0.12,
        bedsReserved: 1,
        ambulance: ambulances[1]._id,
        ambulanceCode: ambulances[1].unitCode,
        ambulanceDistanceKm: 0.91,
        ambulanceEtaMinutes: 4,
        policeStation: policeStations[1]._id,
        policeStationName: policeStations[1].name,
        policeStationPhone: policeStations[1].phone,
        policeDistanceKm: 1.39,
        policeCaseDispatched: true,
        policeDispatchedAt: new Date(now - 2 * dayMs),
      },
      status: 'Resolved',
      createdAt: new Date(now - 2 * dayMs),
    },
    {
      caseNumber: 'RESQ-880104',
      reportedBy: secondUser._id,
      reporterName: secondUser.name,
      reporterPhone: secondUser.phone,
      title: 'Prank test haha lol fake alert',
      emergencyType: 'Other',
      severity: 'Low',
      peopleAffected: 999,
      location: {
        lat: 28.6139,
        lng: 77.209,
        address: 'India Gate Circle, New Delhi',
        area: 'Connaught Place',
        accuracy: 50,
      },
      description: 'Emergency report submitted with obstructed dark camera frame.',
      liveImage: makeSamplePngDataUrl('blank', 0),
      imageMeta: { mimeType: 'image/png', width: 180, height: 120, captureSource: 'LIVE_CAMERA', capturedAt: new Date(now - 2 * dayMs) },
      aiAnalysis: {
        analysisBasis: 'LIVE_IMAGE_ONLY',
        fakeProbability: 89,
        authenticityScore: 11,
        verdict: 'LIKELY_FAKE',
        approvalStatus: 'AI_REJECTED',
        reasons: [
          'Camera frame appears obstructed, pitch-black, or completely overexposed',
          'Very low spatial edge detail indicates blank/covered lens frame',
        ],
        analyzedAt: new Date(now - 2 * dayMs),
      },
      status: 'AI Rejected',
      createdAt: new Date(now - 2 * dayMs),
    },
    {
      caseNumber: 'RESQ-880105',
      reportedBy: demoUser._id,
      reporterName: demoUser.name,
      reporterPhone: demoUser.phone,
      title: 'Basement Waterlogging & Stranded Residents',
      emergencyType: 'Flood',
      severity: 'High',
      peopleAffected: 8,
      location: {
        lat: 28.6365,
        lng: 77.2355,
        address: 'Daryaganj Lane 4, Delhi Gate',
        area: 'Delhi Gate',
        accuracy: 15,
      },
      description: 'Water level rising rapidly after pipeline burst, 8 residents stranded on ground floor.',
      liveImage: makeSamplePngDataUrl('scene', 130),
      imageMeta: { mimeType: 'image/png', width: 180, height: 120, captureSource: 'LIVE_CAMERA', capturedAt: new Date(now - 3 * dayMs) },
      aiAnalysis: {
        analysisBasis: 'LIVE_IMAGE_ONLY',
        fakeProbability: 11,
        authenticityScore: 89,
        verdict: 'REAL',
        approvalStatus: 'AI_APPROVED',
        reasons: ['Verified live camera frame capture', 'Natural scene contrast and edge density'],
        analyzedAt: new Date(now - 3 * dayMs),
      },
      assignedResources: {
        hospital: hospitals[4]._id,
        hospitalName: hospitals[4].name,
        hospitalDistanceKm: 0.41,
        bedsReserved: 2,
        ambulance: ambulances[4]._id,
        ambulanceCode: ambulances[4].unitCode,
        ambulanceDistanceKm: 0.78,
        ambulanceEtaMinutes: 4,
        rescueTeam: rescueTeams[1]._id,
        rescueTeamName: rescueTeams[1].teamName,
        policeStation: policeStations[3]._id,
        policeStationName: policeStations[3].name,
        policeStationPhone: policeStations[3].phone,
        policeDistanceKm: 0.98,
        policeCaseDispatched: true,
        policeDispatchedAt: new Date(now - 3 * dayMs),
      },
      status: 'En Route',
      createdAt: new Date(now - 3 * dayMs),
    },
    {
      caseNumber: 'RESQ-880106',
      reportedBy: secondUser._id,
      reporterName: secondUser.name,
      reporterPhone: secondUser.phone,
      title: 'Industrial Gas Smell Near Warehouse',
      emergencyType: 'Gas Leak',
      severity: 'Moderate',
      peopleAffected: 3,
      location: {
        lat: 28.6495,
        lng: 77.1875,
        address: 'Pusa Road Block B, Karol Bagh',
        area: 'Karol Bagh',
        accuracy: 20,
      },
      description: 'Strong LPG fumes reported near storage depot; 3 workers experiencing dizziness.',
      liveImage: makeSamplePngDataUrl('scene', 190),
      imageMeta: { mimeType: 'image/png', width: 180, height: 120, captureSource: 'LIVE_CAMERA', capturedAt: new Date(now - 4 * dayMs) },
      aiAnalysis: {
        analysisBasis: 'LIVE_IMAGE_ONLY',
        fakeProbability: 12,
        authenticityScore: 88,
        verdict: 'REAL',
        approvalStatus: 'AI_APPROVED',
        reasons: ['Verified live camera frame capture', 'Unique image signature and visual texture'],
        analyzedAt: new Date(now - 4 * dayMs),
      },
      assignedResources: {
        hospital: hospitals[3]._id,
        hospitalName: hospitals[3].name,
        hospitalDistanceKm: 1.23,
        bedsReserved: 2,
        policeStation: policeStations[2]._id,
        policeStationName: policeStations[2].name,
        policeStationPhone: policeStations[2].phone,
        policeDistanceKm: 0.42,
        policeCaseDispatched: true,
        policeDispatchedAt: new Date(now - 4 * dayMs),
      },
      status: 'Resolved',
      createdAt: new Date(now - 4 * dayMs),
    },
  ];

  // Mark AMB-CP-01 and FIRE-HQ-01 as dispatched for the active seeded incident RESQ-880101
  const createdIncidents = await Incident.insertMany(sampleIncidents);
  const firstActive = createdIncidents[0];
  await Ambulance.findByIdAndUpdate(ambulances[0]._id, {
    status: 'Dispatched',
    assignedIncidentId: firstActive._id,
  });
  await FireTruck.findByIdAndUpdate(fireTrucks[0]._id, {
    status: 'Dispatched',
    assignedIncidentId: firstActive._id,
  });

  console.log('[Seed] Initial data seeded successfully.');
}

module.exports = { seedIfEmpty };
