const Notification = require('../models/Notification');
const Activity = require('../models/Activity');
const { localize } = require('../utils/i18n');
const { emit } = require('../utils/events');

/** Create a multilingual notification and push it to every connected browser. */
async function notify({ kind = 'system', severity = 'info', key, vars = {}, dedupeKey }) {
  const { title, message } = localize(key, vars);
  try {
    const n = await Notification.create({ kind, severity, title, message, dedupeKey });
    emit('notification', n);
    emit('refresh', { scope: 'notifications' });
    return n;
  } catch (e) {
    if (e.code === 11000) return null; // duplicate dedupeKey
    throw e;
  }
}

async function logActivity(message, kind = 'system') {
  await Activity.create({ message, kind });
  emit('refresh', { scope: 'activity' });
}

module.exports = { notify, logActivity };