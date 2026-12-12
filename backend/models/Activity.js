const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema(
  {
    message: { type: String, required: true },
    kind: { type: String, default: 'system' }, // vehicle | incident | route | delivery | report | system
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.models.Activity || mongoose.model('Activity', activitySchema);