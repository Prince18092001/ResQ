const mongoose = require('mongoose');

const timelineEntrySchema = new mongoose.Schema(
  {
    event: { type: String, required: true },
    actor: { type: String, default: 'ResQ AI' },
    detail: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    caseNumber: { type: String, required: true, unique: true },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reporterName: { type: String, required: true },
    reporterPhone: { type: String, default: '' },
    title: { type: String, required: true, trim: true },
    emergencyType: {
      type: String,
      enum: ['Medical', 'Accident', 'Fire', 'Flood', 'Crime', 'Structural Collapse', 'Gas Leak', 'Other'],
      required: true,
    },
    severity: {
      type: String,
      enum: ['Low', 'Moderate', 'High', 'Critical'],
      required: true,
    },
    peopleAffected: { type: Number, required: true, min: 1 },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
      address: { type: String, default: '' },
      area: { type: String, default: '' },
      accuracy: { type: Number, default: null },
    },
    description: { type: String, required: true, trim: true },
    liveImage: { type: String, required: true },
    imageHash: { type: String, default: '' },
    imageMeta: {
      mimeType: { type: String, default: 'image/jpeg' },
      width: { type: Number, default: 0 },
      height: { type: Number, default: 0 },
      byteSize: { type: Number, default: 0 },
      capturedAt: { type: Date, default: Date.now },
      captureSource: { type: String, default: 'LIVE_CAMERA' },
    },
    aiAnalysis: {
      analysisBasis: { type: String, default: 'LIVE_IMAGE_ONLY' },
      fakeProbability: { type: Number, min: 0, max: 100, default: 0 },
      authenticityScore: { type: Number, min: 0, max: 100, default: 100 },
      verdict: { type: String, enum: ['REAL', 'SUSPICIOUS', 'LIKELY_FAKE'], default: 'REAL' },
      approvalStatus: {
        type: String,
        enum: ['AI_APPROVED', 'FLAGGED_REVIEW', 'AI_REJECTED'],
        default: 'AI_APPROVED',
      },
      reasons: { type: [String], default: [] },
      analyzedAt: { type: Date, default: Date.now },
    },
    assignedResources: {
      hospital: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', default: null },
      hospitalName: { type: String, default: '' },
      hospitalDistanceKm: { type: Number, default: null },
      bedsReserved: { type: Number, default: 0 },
      ambulance: { type: mongoose.Schema.Types.ObjectId, ref: 'Ambulance', default: null },
      ambulanceCode: { type: String, default: '' },
      ambulanceDistanceKm: { type: Number, default: null },
      ambulanceEtaMinutes: { type: Number, default: null },
      fireTruck: { type: mongoose.Schema.Types.ObjectId, ref: 'FireTruck', default: null },
      fireTruckCode: { type: String, default: '' },
      rescueTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'RescueTeam', default: null },
      rescueTeamName: { type: String, default: '' },
      policeStation: { type: mongoose.Schema.Types.ObjectId, ref: 'PoliceStation', default: null },
      policeStationName: { type: String, default: '' },
      policeStationPhone: { type: String, default: '' },
      policeDistanceKm: { type: Number, default: null },
      policeCaseDispatched: { type: Boolean, default: false },
      policeDispatchedAt: { type: Date, default: null },
    },
    status: {
      type: String,
      enum: ['Reported', 'AI Dispatched', 'En Route', 'On Scene', 'Resolved', 'Halted by Admin', 'AI Rejected'],
      default: 'Reported',
    },
    adminOverride: {
      overridden: { type: Boolean, default: false },
      action: { type: String, default: '' },
      reason: { type: String, default: '' },
      overriddenBy: { type: String, default: '' },
      overriddenAt: { type: Date, default: null },
    },
    timeline: { type: [timelineEntrySchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Incident', incidentSchema);
