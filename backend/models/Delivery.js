const mongoose = require('mongoose');

const placeSchema = new mongoose.Schema({ name: String, lat: Number, lng: Number }, { _id: false });

const deliverySchema = new mongoose.Schema(
  {
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle' },
    vehicleNumber: String,
    driverName: String,
    source: placeSchema,
    destination: placeSchema,
    cargo: { type: String, default: 'General cargo' },
    supply: { type: mongoose.Schema.Types.ObjectId, ref: 'Supply' },
    priority: { type: String, enum: ['Normal', 'Urgent', 'Emergency'], default: 'Normal' },
    status: { type: String, enum: ['Scheduled', 'In Transit', 'Delivered', 'Cancelled'], default: 'Scheduled' },
    delayed: { type: Boolean, default: false },
    rerouted: { type: Boolean, default: false },
    distanceKm: Number,
    plannedDurationMin: Number,
    actualDurationMin: Number,
    riskScore: { type: Number, default: 0 },
    riskLevel: { type: String, default: 'Low' },
    startedAt: Date,
    deliveredAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.models.Delivery || mongoose.model('Delivery', deliverySchema);