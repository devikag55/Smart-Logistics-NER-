const jwt = require('jsonwebtoken');

const secret = () => process.env.JWT_SECRET || 'dev-secret-change-me';

function sign(user) {
  return jwt.sign({ id: String(user._id), role: user.role, name: user.name }, secret(), { expiresIn: '7d' });
}

function verify(token) {
  return jwt.verify(token, secret());
}

function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Not authenticated' });
  try {
    req.user = verify(token);
    next();
  } catch {
    res.status(401).json({ message: 'Session expired, please log in again' });
  }
}

const allow =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'You do not have permission to do this' });

module.exports = { auth, allow, sign, verify };