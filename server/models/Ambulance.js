const mongoose = require('mongoose');

const ambulanceSchema = new mongoose.Schema(
  {
    unitCode: { type: String, required: true, unique: true, trim: true },
    vehicleNumber: { type: String, required: true, trim: true },
    driverName: { type: String, required: true, trim: true },
    driverPhone: { type: String, required: true, trim: true },
    type: { type: String, enum: ['ALS', 'BLS', 'ICU-Mobile'], default: 'ALS' },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    status: { type: String, enum: ['Available', 'Dispatched', 'Maintenance'], default: 'Available' },
    assignedIncidentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Ambulance', ambulanceSchema);
