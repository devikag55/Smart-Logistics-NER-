const mongoose = require('mongoose');

const langMap = { en: String, hi: String, as: String, bn: String };

const notificationSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['incident', 'weather', 'route', 'delivery', 'system'], default: 'system' },
    severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'info' },
    title: langMap,
    message: langMap,
    dedupeKey: { type: String, unique: true, sparse: true },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

module.exports = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);