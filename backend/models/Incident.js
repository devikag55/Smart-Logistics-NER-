const mongoose = require('mongoose');

const TYPES = [
  'Landslide',
  'Flood',
  'Road Blockage',
  'Heavy Rainfall',
  'Damaged Bridge',
  'Infrastructure Problem',
];

const incidentSchema = new mongoose.Schema(
  {
    type: { type: String, enum: TYPES, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    severity: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'], default: 'Medium' },
    location: {
      name: { type: String, default: '' },
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
      district: String,
      state: String,
    },
    blocksRoad: { type: Boolean, default: false },
    radiusKm: { type: Number, default: 2 },
    status: { type: String, enum: ['Active', 'Resolved'], default: 'Active' },
    photos: [String],
    source: { type: String, enum: ['Admin', 'Field Report'], default: 'Admin' },
    reportedBy: String,
    resolvedAt: Date,
    resolvedBy: String,
  },
  { timestamps: true }
);

incidentSchema.statics.TYPES = TYPES;

module.exports = mongoose.models.Incident || mongoose.model('Incident', incidentSchema);