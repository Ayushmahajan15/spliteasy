const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

const DUPLICATE_KEY_ERROR = 11000;

function createToken(user) {
  return jwt.sign({ userId: user.id }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
}

// Express 5 passes errors thrown in async functions to the error handler,
// so these controllers do not need their own try/catch for unexpected errors.
async function register(req, res) {
  const { name, email, password } = req.body;
  const passwordHash = await User.hashPassword(password);

  let user;
  try {
    user = await User.create({ name, email, passwordHash });
  } catch (err) {
    // Relying on the unique index, instead of searching first, also covers
    // two people registering the same email at the same moment.
    if (err.code === DUPLICATE_KEY_ERROR) {
      throw new AppError('Email is already registered', 409);
    }
    throw err;
  }

  res.status(201).json({ token: createToken(user), user });
}

async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');

  // One message for both cases, so it does not reveal which emails exist.
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }

  res.json({ token: createToken(user), user });
}

function getMe(req, res) {
  res.json({ user: req.user });
}

module.exports = { register, login, getMe };
