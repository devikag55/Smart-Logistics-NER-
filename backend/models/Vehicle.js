const mongoose = require('mongoose');

const placeSchema = new mongoose.Schema(
  { name: String, lat: Number, lng: Number },
  { _id: false }
);

const vehicleSchema = new mongoose.Schema(
  {
    vehicleNumber: {
      type: String,
      required: [true, 'Vehicle number is required'],
      unique: true,
      set: (v) => String(v || '').replace(/[^a-z0-9]/gi, '').toUpperCase(),
      match: [/^[A-Z]{2}\d{2}[A-Z]{0,3}\d{4}$/, 'Vehicle number must look like KA03AB1234'],
    },
    driverName: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['Truck', 'Mini Truck', 'Van', 'Tanker', 'Ambulance', 'Pickup', 'Trailer'],
      default: 'Truck',
    },
    loadCapacity: { type: Number, default: 0, min: 0 }, // tonnes
    status: {
      type: String,
      enum: ['Available', 'Scheduled', 'In Transit', 'Delayed', 'Maintenance'],
      default: 'Available',
    },
    currentLocation: { type: placeSchema, required: true },
    destination: { type: placeSchema, default: undefined },
    cargo: { type: String, default: '' },

    // journey state
    route: { type: mongoose.Schema.Types.Mixed, default: null }, // {coords, distanceKm, durationMin, adjustedDurationMin, riskScore, ...}
    routeIndex: { type: Number, default: 0 },
    traveledKm: { type: Number, default: 0 },
    progress: { type: Number, default: 0 }, // %
    etaMin: { type: Number, default: 0 },
    riskScore: { type: Number, default: 0 },
    riskLevel: { type: String, default: 'Low' },
    routeBlocked: { type: Boolean, default: false },
    wasDelayed: { type: Boolean, default: false },
    startedAt: Date,

    // GPS
    gpsMode: { type: String, enum: ['simulated', 'live'], default: 'simulated' },
    lastGpsAt: Date,
    lastUpdated: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Vehicle || mongoose.model('Vehicle', vehicleSchema);