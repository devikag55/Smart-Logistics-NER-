const router = require('express').Router();
const Vehicle = require('../models/Vehicle');
const Incident = require('../models/Incident');
const Delivery = require('../models/Delivery');
const Notification = require('../models/Notification');
const Activity = require('../models/Activity');
const { auth } = require('../middleware/auth');
const { wrap } = require('../utils/http');
const { computeStats } = require('../services/stats');

router.use(['/dashboard', '/analytics', '/deliveries'], auth);

router.get(
  '/dashboard',
  wrap(async (req, res) => {
    const [stats, vehicles, incidents, alerts, activity] = await Promise.all([
      computeStats(),
      Vehicle.find(),
      Incident.find({ status: 'Active' }).sort({ createdAt: -1 }),
      Notification.find().sort({ createdAt: -1 }).limit(8),
      Activity.find().sort({ createdAt: -1 }).limit(10),
    ]);
    res.json({ stats, vehicles, incidents, alerts, activity });
  })
);

router.get(
  '/analytics',
  wrap(async (req, res) => {
    const start = new Date();
    start.setMonth(start.getMonth() - 5, 1);
    start.setHours(0, 0, 0, 0);

    const [deliveries, incidents, vehicles] = await Promise.all([
      Delivery.find({ createdAt: { $gte: start }, status: { $ne: 'Cancelled' } }).lean(),
      Incident.find({ createdAt: { $gte: start } }).lean(),
      Vehicle.find({}, 'status').lean(),
    ]);

    const months = [];
    for (let i = 0; i < 6; i++) {
      const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }),
        deliveries: 0,
        delivered: 0,
        delayed: 0,
        incidents: 0,
      });
    }
    const keyOf = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const mIdx = Object.fromEntries(months.map((m, i) => [m.key, i]));
    for (const d of deliveries) {
      const m = months[mIdx[keyOf(new Date(d.createdAt))]];
      if (!m) continue;
      m.deliveries++;
      if (d.status === 'Delivered') m.delivered++;
      if (d.delayed) m.delayed++;
    }
    for (const i of incidents) {
      const m = months[mIdx[keyOf(new Date(i.createdAt))]];
      if (m) m.incidents++;
    }

    const count = (arr, f) => {
      const o = {};
      arr.forEach((x) => (o[f(x)] = (o[f(x)] || 0) + 1));
      return Object.entries(o).map(([name, value]) => ({ name, value }));
    };
    const delivered = deliveries.filter((d) => d.status === 'Delivered').length;
    const delayed = deliveries.filter((d) => d.delayed).length;
    const operational = vehicles.filter((v) => v.status !== 'Maintenance').length;
    const busy = vehicles.filter((v) => ['In Transit', 'Delayed'].includes(v.status)).length;

    const perVehicle = count(deliveries, (d) => d.vehicleNumber || 'Unknown')
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);

    res.json({
      totals: {
        deliveries: deliveries.length,
        successful: delivered,
        delayed,
        inProgress: deliveries.filter((d) => ['In Transit', 'Scheduled'].includes(d.status)).length,
        successRate: deliveries.length ? Math.round((delivered / deliveries.length) * 100) : 0,
        onTimeRate: delivered ? Math.round(((delivered - deliveries.filter((d) => d.status === 'Delivered' && d.delayed).length) / delivered) * 100) : 0,
      },
      utilization: { percent: operational ? Math.round((busy / operational) * 100) : 0, busy, operational, total: vehicles.length },
      incidentsByType: count(incidents, (i) => i.type),
      incidentsBySeverity: count(incidents, (i) => i.severity),
      routeSafety: ['Low', 'Moderate', 'High', 'Severe'].map((l) => ({ name: l, value: deliveries.filter((d) => d.riskLevel === l).length })),
      perVehicle,
      monthly: months,
    });
  })
);

router.get(
  '/deliveries',
  wrap(async (req, res) => {
    const q = req.query.status && req.query.status !== 'All' ? { status: req.query.status } : {};
    res.json(await Delivery.find(q).sort({ createdAt: -1 }).limit(200));
  })
);

module.exports = router;