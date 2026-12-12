// Demo data:  npm run seed      (WIPES the collections used by this app)
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const User = require('./models/User');
const Vehicle = require('./models/Vehicle');
const Delivery = require('./models/Delivery');
const Incident = require('./models/Incident');
const FieldReport = require('./models/FieldReport');
const Supply = require('./models/Supply');
const Notification = require('./models/Notification');
const Activity = require('./models/Activity');
const { PLACES, resolvePlace } = require('./data/places');
const { DISTRICTS } = require('./data/districts');
const { cumulativeKm } = require('./utils/geo');
const { autoDispatch } = require('./services/dispatch');
const { placeAtKm } = require('./services/simulator');
const { reassessVehicles } = require('./services/stats');

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const VEHICLES = [
  ['AS01AB1234', 'Rahul Das', 'Truck', 5, 'Guwahati'],
  ['AS06CD4521', 'Bikram Gogoi', 'Mini Truck', 2.5, 'Dibrugarh'],
  ['ML05EF7788', 'Daniel Marak', 'Truck', 8, 'Shillong'],
  ['AS11GH3344', 'Anwar Hussain', 'Tanker', 12, 'Silchar'],
  ['MN01JK9087', 'Thoiba Singh', 'Van', 1.5, 'Imphal'],
  ['NL01LM5566', 'Vizo Chishi', 'Truck', 6, 'Dimapur'],
  ['MZ01NP2211', 'Lalruatfela', 'Pickup', 1, 'Aizawl'],
  ['TR01QR6677', 'Subrata Debbarma', 'Truck', 7, 'Agartala'],
  ['SK01ST1020', 'Pemba Sherpa', 'Ambulance', 0.5, 'Gangtok'],
  ['AR01UV3030', 'Tashi Dorjee', 'Truck', 5, 'Itanagar'],
  ['AS01WX8899', 'Ranjit Baruah', 'Trailer', 20, 'Guwahati'],
  ['AS03YZ1500', 'Mukul Kalita', 'Van', 2, 'Tezpur'],
];

// [vehicle number, destination, start now?, progress fraction]
const TRIPS = [
  ['AS01AB1234', 'Shillong', true, 0.35],
  ['AS06CD4521', 'Jorhat', true, 0.5],
  ['AS11GH3344', 'Imphal', true, 0.2],
  ['NL01LM5566', 'Kohima', true, 0.6],
  ['ML05EF7788', 'Guwahati', false, 0],
  ['TR01QR6677', 'Dharmanagar', false, 0],
];

const ACTIVE_INCIDENTS = [
  ['Landslide', 'High', 'NH6 near Jowai', 25.44, 92.17, true, 'Debris across the carriageway, JCB deployed.'],
  ['Road Blockage', 'Medium', 'NH2 near Mao Gate', 25.52, 94.13, true, 'Truck breakdown blocking both lanes.'],
  ['Flood', 'Critical', 'Dhemaji - Jonai road', 27.48, 94.6, true, 'Road submerged, water level rising.'],
  ['Heavy Rainfall', 'Medium', 'Cherrapunji', 25.3, 91.7, false, 'Continuous heavy rain, reduced visibility.'],
  ['Damaged Bridge', 'High', 'NH27 near Goalpara', 26.17, 90.62, true, 'Bridge approach slab damaged; one-way only for light vehicles.'],
  ['Infrastructure Problem', 'Low', 'Tawang town', 27.58, 91.86, false, 'Street-light and signal outage.'],
];

async function main() {
  await connectDB();
  await Promise.all([User, Vehicle, Delivery, Incident, FieldReport, Supply, Notification, Activity].map((m) => m.deleteMany({})));

  // ---- users
  const hash = (p) => bcrypt.hash(p, 10);
  await User.create([
    { name: 'Control Room Admin', email: 'admin@ner.gov', password: await hash('Admin@123'), role: 'admin' },
    { name: 'Dispatcher Meena', email: 'dispatcher@ner.gov', password: await hash('Dispatch@123'), role: 'dispatcher' },
    { name: 'Driver Rahul', email: 'driver@ner.gov', password: await hash('Driver@123'), role: 'driver' },
  ]);

  // ---- vehicles
  for (const [num, driver, type, cap, loc] of VEHICLES) {
    await Vehicle.create({
      vehicleNumber: num,
      driverName: driver,
      type,
      loadCapacity: cap,
      currentLocation: resolvePlace(loc),
      status: num === 'AS03YZ1500' ? 'Maintenance' : 'Available',
    });
  }

  // ---- trips (uses the real planner; falls back to estimated routes if OSRM is unreachable)
  for (const [num, dest, start, frac] of TRIPS) {
    const v = await Vehicle.findOne({ vehicleNumber: num });
    try {
      await autoDispatch(v, resolvePlace(dest), start, { cargo: pick(['Rice & pulses', 'Medicines', 'Construction material', 'Fuel', 'Vegetables']) });
      if (start && frac > 0) {
        const fresh = await Vehicle.findById(v._id);
        const cum = cumulativeKm(fresh.route.coords);
        placeAtKm(fresh, cum[cum.length - 1] * frac);
        await fresh.save();
      }
    } catch (e) {
      console.warn(`  trip ${num} -> ${dest} skipped: ${e.message}`);
    }
  }

  // ---- active incidents
  for (const [type, severity, name, lat, lng, blocks, description] of ACTIVE_INCIDENTS) {
    const { nearestDistrict } = require('./data/districts');
    const d = nearestDistrict(lat, lng);
    await Incident.create({
      type, severity, title: `${type} - ${name}`, description,
      location: { name, lat, lng, district: d.name, state: d.state },
      blocksRoad: blocks,
      radiusKm: { Landslide: 2, Flood: 5, 'Road Blockage': 1, 'Heavy Rainfall': 15, 'Damaged Bridge': 1, 'Infrastructure Problem': 2 }[type],
      source: 'Admin', reportedBy: 'Control Room Admin',
    });
  }

  // ---- 6 months of history so analytics charts are meaningful
  const now = new Date();
  const deliveries = [];
  const incidents = [];
  for (let m = 5; m >= 0; m--) {
    const monthStart = new Date(now.getFullYear(), now.getMonth() - m, 1);
    const daysAvail = m === 0 ? Math.max(1, now.getDate() - 1) : new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate();
    const nDel = Math.round(rnd(14, 32));
    for (let i = 0; i < nDel; i++) {
      const v = pick(VEHICLES);
      const a = pick(PLACES);
      let b = pick(PLACES);
      while (b.name === a.name) b = pick(PLACES);
      const created = new Date(monthStart.getTime() + Math.floor(rnd(0, daysAvail)) * 86400000 + rnd(6, 18) * 3600000);
      const delayed = Math.random() < 0.18;
      const risk = pick(['Low', 'Low', 'Low', 'Moderate', 'Moderate', 'High', 'Severe']);
      const dur = Math.round(rnd(90, 600));
      deliveries.push({
        vehicle: undefined, vehicleNumber: v[0], driverName: v[1],
        source: { name: a.name, lat: a.lat, lng: a.lng }, destination: { name: b.name, lat: b.lat, lng: b.lng },
        cargo: pick(['Rice & pulses', 'Medicines', 'Construction material', 'Fuel', 'Vegetables', 'Fertilizer']),
        priority: Math.random() < 0.1 ? 'Urgent' : 'Normal',
        status: Math.random() < 0.04 ? 'Cancelled' : 'Delivered',
        delayed, distanceKm: Math.round(rnd(40, 420)), plannedDurationMin: dur,
        actualDurationMin: delayed ? Math.round(dur * rnd(1.25, 1.8)) : Math.round(dur * rnd(0.9, 1.1)),
        riskScore: { Low: 15, Moderate: 38, High: 60, Severe: 82 }[risk], riskLevel: risk,
        startedAt: created, deliveredAt: new Date(created.getTime() + dur * 60000),
        createdAt: created, updatedAt: created,
      });
    }
    const nInc = Math.round(rnd(6, 18));
    for (let i = 0; i < nInc; i++) {
      const d = pick(DISTRICTS);
      const type = pick(Incident.TYPES);
      const created = new Date(monthStart.getTime() + Math.floor(rnd(0, daysAvail)) * 86400000 + rnd(1, 20) * 3600000);
      incidents.push({
        type, title: `${type} near ${d.name}`, severity: pick(['Low', 'Medium', 'Medium', 'High', 'Critical']),
        location: { name: d.name, lat: d.lat + rnd(-0.1, 0.1), lng: d.lng + rnd(-0.1, 0.1), district: d.name, state: d.state },
        blocksRoad: ['Landslide', 'Road Blockage', 'Damaged Bridge'].includes(type), radiusKm: 2,
        status: 'Resolved', source: 'Admin', reportedBy: 'Control Room Admin',
        resolvedAt: new Date(created.getTime() + rnd(2, 40) * 3600000), resolvedBy: 'Control Room Admin',
        createdAt: created, updatedAt: created,
      });
    }
  }
  await Delivery.insertMany(deliveries);
  await Incident.insertMany(incidents);

  // ---- supplies
  await Supply.insertMany([
    { item: 'Paracetamol & antibiotics kit', category: 'Medicine', quantity: 1200, unit: 'boxes', priority: 'Emergency', origin: 'Guwahati', destinationDistrict: 'Tawang', status: 'Stocked' },
    { item: 'Anti-venom & IV fluids', category: 'Medicine', quantity: 600, unit: 'units', priority: 'Emergency', origin: 'Dibrugarh', destinationDistrict: 'Dhemaji', status: 'Stocked' },
    { item: 'Rice', category: 'Food', quantity: 20000, unit: 'kg', priority: 'Essential', origin: 'Guwahati', destinationDistrict: 'Dima Hasao', status: 'Stocked' },
    { item: 'Dry rations (relief packs)', category: 'Food', quantity: 3500, unit: 'packs', priority: 'Emergency', origin: 'Silchar', destinationDistrict: 'Cachar', status: 'Stocked' },
    { item: 'Diesel', category: 'Fuel', quantity: 15000, unit: 'litres', priority: 'Essential', origin: 'Dimapur', destinationDistrict: 'Kohima', status: 'Dispatched' },
    { item: 'Cooking gas cylinders', category: 'Fuel', quantity: 800, unit: 'cylinders', priority: 'Essential', origin: 'Guwahati', destinationDistrict: 'Aizawl', status: 'Shortage' },
    { item: 'Tarpaulins & tents', category: 'Other', quantity: 900, unit: 'pieces', priority: 'Normal', origin: 'Guwahati', destinationDistrict: 'Dhemaji', status: 'Stocked' },
    { item: 'Oxygen cylinders', category: 'Medicine', quantity: 150, unit: 'cylinders', priority: 'Emergency', origin: 'Imphal', destinationDistrict: 'Churachandpur', status: 'Delivered' },
  ]);

  await reassessVehicles();
  console.log('\nSeed complete.\n  admin       admin@ner.gov       Admin@123\n  dispatcher  dispatcher@ner.gov  Dispatch@123\n  driver      driver@ner.gov      Driver@123\n');
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});