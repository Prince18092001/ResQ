const mongoose = require('mongoose');

const rescueTeamSchema = new mongoose.Schema(
  {
    teamName: { type: String, required: true, unique: true, trim: true },
    specialty: {
      type: String,
      enum: ['Search & Rescue', 'Flood & Swift Water', 'Structural Collapse', 'HazMat', 'Medical Triage'],
      default: 'Search & Rescue',
    },
    membersCount: { type: Number, default: 8, min: 1 },
    leaderName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    status: { type: String, enum: ['Available', 'Dispatched', 'Standby'], default: 'Available' },
    assignedIncidentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('RescueTeam', rescueTeamSchema);
