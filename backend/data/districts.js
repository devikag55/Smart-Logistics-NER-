// Representative districts of the 8 NER states (+ Siliguri gateway handled in places.js).
// landslide / flood = static susceptibility 0..1 (expert-style estimate; replace with GSI / NDMA / ASDMA data).
const { haversineKm } = require('../utils/geo');

const D = (name, state, lat, lng, landslide, flood) => ({ name, state, lat, lng, landslide, flood });

const DISTRICTS = [
  // Assam
  D('Kamrup Metropolitan', 'Assam', 26.14, 91.74, 0.3, 0.8),
  D('Dibrugarh', 'Assam', 27.47, 94.91, 0.1, 0.9),
  D('Cachar', 'Assam', 24.83, 92.78, 0.35, 0.8),
  D('Jorhat', 'Assam', 26.75, 94.2, 0.1, 0.7),
  D('Sonitpur', 'Assam', 26.65, 92.79, 0.15, 0.8),
  D('Dhemaji', 'Assam', 27.48, 94.58, 0.1, 0.95),
  D('Lakhimpur', 'Assam', 27.23, 94.1, 0.1, 0.9),
  D('Barpeta', 'Assam', 26.32, 91.0, 0.05, 0.9),
  D('Dhubri', 'Assam', 26.02, 89.98, 0.05, 0.9),
  D('Karbi Anglong', 'Assam', 25.84, 93.43, 0.5, 0.4),
  D('Dima Hasao', 'Assam', 25.17, 93.02, 0.8, 0.3),
  D('Tinsukia', 'Assam', 27.49, 95.36, 0.2, 0.85),
  D('Goalpara', 'Assam', 26.17, 90.62, 0.2, 0.8),
  D('Nagaon', 'Assam', 26.35, 92.68, 0.15, 0.85),
  D('Majuli', 'Assam', 26.95, 94.17, 0.0, 0.95),
  // Meghalaya
  D('East Khasi Hills', 'Meghalaya', 25.58, 91.89, 0.8, 0.2),
  D('West Garo Hills', 'Meghalaya', 25.52, 90.22, 0.5, 0.5),
  D('West Jaintia Hills', 'Meghalaya', 25.45, 92.2, 0.7, 0.3),
  D('Ri-Bhoi', 'Meghalaya', 25.9, 91.88, 0.6, 0.3),
  // Arunachal Pradesh
  D('Papum Pare', 'Arunachal Pradesh', 27.08, 93.61, 0.7, 0.3),
  D('Tawang', 'Arunachal Pradesh', 27.59, 91.86, 0.9, 0.1),
  D('East Siang', 'Arunachal Pradesh', 28.07, 95.33, 0.7, 0.6),
  D('Lower Subansiri', 'Arunachal Pradesh', 27.55, 93.83, 0.75, 0.3),
  D('West Kameng', 'Arunachal Pradesh', 27.26, 92.42, 0.85, 0.2),
  // Nagaland
  D('Kohima', 'Nagaland', 25.67, 94.11, 0.75, 0.1),
  D('Dimapur', 'Nagaland', 25.91, 93.73, 0.2, 0.5),
  D('Mokokchung', 'Nagaland', 26.32, 94.52, 0.65, 0.2),
  D('Tuensang', 'Nagaland', 26.27, 94.82, 0.65, 0.1),
  // Manipur
  D('Imphal West', 'Manipur', 24.82, 93.94, 0.3, 0.6),
  D('Churachandpur', 'Manipur', 24.33, 93.68, 0.7, 0.3),
  D('Ukhrul', 'Manipur', 25.1, 94.36, 0.7, 0.1),
  D('Senapati', 'Manipur', 25.27, 94.02, 0.8, 0.2),
  D('Tamenglong', 'Manipur', 24.98, 93.5, 0.8, 0.2),
  // Mizoram
  D('Aizawl', 'Mizoram', 23.73, 92.72, 0.8, 0.1),
  D('Lunglei', 'Mizoram', 22.89, 92.73, 0.75, 0.1),
  D('Champhai', 'Mizoram', 23.46, 93.33, 0.6, 0.1),
  D('Kolasib', 'Mizoram', 24.23, 92.68, 0.65, 0.2),
  // Tripura
  D('West Tripura', 'Tripura', 23.83, 91.29, 0.2, 0.7),
  D('Gomati', 'Tripura', 23.53, 91.48, 0.25, 0.6),
  D('North Tripura', 'Tripura', 24.37, 92.17, 0.35, 0.6),
  // Sikkim
  D('East Sikkim', 'Sikkim', 27.34, 88.61, 0.9, 0.2),
  D('North Sikkim', 'Sikkim', 27.51, 88.53, 0.95, 0.2),
  D('South Sikkim', 'Sikkim', 27.17, 88.35, 0.85, 0.2),
  D('West Sikkim', 'Sikkim', 27.29, 88.26, 0.85, 0.2),
];

function nearestDistrict(lat, lng) {
  let best = DISTRICTS[0];
  let bd = Infinity;
  for (const d of DISTRICTS) {
    const km = haversineKm({ lat, lng }, d);
    if (km < bd) {
      bd = km;
      best = d;
    }
  }
  return best;
}

module.exports = { DISTRICTS, nearestDistrict };