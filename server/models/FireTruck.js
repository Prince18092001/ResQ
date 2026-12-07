const mongoose = require('mongoose');

const fireTruckSchema = new mongoose.Schema(
  {
    unitCode: { type: String, required: true, unique: true, trim: true },
    stationName: { type: String, required: true, trim: true },
    vehicleNumber: { type: String, required: true, trim: true },
    waterCapacityLiters: { type: Number, default: 5000, min: 500 },
    crewCount: { type: Number, default: 6, min: 1 },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    status: { type: String, enum: ['Available', 'Dispatched', 'Maintenance'], default: 'Available' },
    assignedIncidentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FireTruck', fireTruckSchema);
