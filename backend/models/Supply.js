const mongoose = require('mongoose');

const supplySchema = new mongoose.Schema(
  {
    item: { type: String, required: true, trim: true },
    category: { type: String, enum: ['Medicine', 'Food', 'Fuel', 'Other'], default: 'Other' },
    quantity: { type: Number, default: 0, min: 0 },
    unit: { type: String, default: 'kg' },
    priority: { type: String, enum: ['Normal', 'Essential', 'Emergency'], default: 'Normal' },
    origin: { type: String, default: '' },
    destinationDistrict: { type: String, default: '' },
    status: { type: String, enum: ['Stocked', 'Dispatched', 'Delivered', 'Shortage'], default: 'Stocked' },
    vehicleNumber: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Supply || mongoose.model('Supply', supplySchema);