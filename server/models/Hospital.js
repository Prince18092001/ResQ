const mongoose = require('mongoose');

const hospitalSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    totalBeds: { type: Number, required: true, min: 1 },
    availableBeds: { type: Number, required: true, min: 0 },
    icuBeds: { type: Number, default: 10, min: 0 },
    availableIcuBeds: { type: Number, default: 5, min: 0 },
    phone: { type: String, required: true, trim: true },
    specialties: { type: [String], default: ['Emergency', 'Trauma'] },
    status: { type: String, enum: ['Active', 'Full', 'Offline'], default: 'Active' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Hospital', hospitalSchema);
