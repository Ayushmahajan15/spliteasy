const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

function readUserId(token) {
  try {
    return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }).userId;
  } catch {
    throw new AppError('Your session is invalid or has expired. Please log in again', 401);
  }
}

async function auth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new AppError('Please log in to continue', 401);
  }

  const user = await User.findById(readUserId(token));

  // The token can outlive the account it was issued for.
  if (!user) {
    throw new AppError('Your session is invalid or has expired. Please log in again', 401);
  }

  req.user = user;
  next();
}

module.exports = auth;
