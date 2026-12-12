const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { auth, sign } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');

const pub = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, language: u.language });

// Self-registration always creates a "driver" (field reporter). Admins/dispatchers are created by seed or by an admin.
router.post(
  '/register',
  wrap(async (req, res) => {
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 6) throw httpError(400, 'Name, email and a password of 6+ characters are required');
    if (await User.findOne({ email: email.toLowerCase() })) throw httpError(409, 'Email already registered');
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 10), role: 'driver' });
    res.status(201).json({ token: sign(user), user: pub(user) });
  })
);

router.post(
  '/login',
  wrap(async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email: String(email || '').toLowerCase() }).select('+password');
    if (!user || !(await bcrypt.compare(password || '', user.password))) throw httpError(401, 'Invalid email or password');
    res.json({ token: sign(user), user: pub(user) });
  })
);

router.get(
  '/me',
  auth,
  wrap(async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) throw httpError(401, 'User no longer exists');
    res.json({ user: pub(user) });
  })
);

router.patch(
  '/language',
  auth,
  wrap(async (req, res) => {
    const user = await User.findByIdAndUpdate(req.user.id, { language: req.body.language }, { new: true, runValidators: true });
    res.json({ user: pub(user) });
  })
);

module.exports = router;