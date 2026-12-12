const mongoose = require('mongoose');

const fieldReportSchema = new mongoose.Schema(
  {
    // generated on the device; makes offline re-sync idempotent
    clientId: { type: String, unique: true, sparse: true },
    type: { type: String, required: true },
    description: { type: String, default: '' },
    severity: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'], default: 'Medium' },
    location: {
      name: { type: String, default: '' },
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    photo: String,
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reporterName: String,
    status: { type: String, enum: ['Pending', 'Verified', 'Rejected'], default: 'Pending' },
    incident: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident' },
    reviewNote: String,
    submittedOffline: { type: Boolean, default: false },
    capturedAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.models.FieldReport || mongoose.model('FieldReport', fieldReportSchema);