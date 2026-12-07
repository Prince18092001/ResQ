const mongoose = require('mongoose');

const policeStationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    jurisdiction: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    activeAlertsCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PoliceStation', policeStationSchema);
