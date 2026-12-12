const httpError = (status, message) => Object.assign(new Error(message), { status });

// Express 4 does not catch rejected promises - wrap every async handler
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { httpError, wrap };