const { body } = require('express-validator');

const MIN_PASSWORD_LENGTH = 8;
// bcrypt ignores everything after 72 bytes, so a longer password would be cut silently.
const MAX_PASSWORD_BYTES = 72;

// isString comes first in every rule: it rejects objects such as { "$gt": "" },
// which could otherwise reach a MongoDB query.
const emailRule = () =>
  body('email')
    .isString()
    .withMessage('Email is required')
    .bail()
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage('Enter a valid email');

const registerRules = [
  body('name')
    .isString()
    .withMessage('Name is required')
    .bail()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be 2 to 50 characters'),
  emailRule(),
  body('password')
    .isString()
    .withMessage('Password is required')
    .bail()
    .isLength({ min: MIN_PASSWORD_LENGTH })
    .withMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
    .bail()
    .custom((password) => Buffer.byteLength(password) <= MAX_PASSWORD_BYTES)
    .withMessage('Password is too long'),
];

// Login does not repeat the length rules: a wrong password is a 401, whatever its length.
const loginRules = [
  emailRule(),
  body('password')
    .isString()
    .withMessage('Password is required')
    .bail()
    .notEmpty()
    .withMessage('Password is required'),
];

module.exports = { emailRule, registerRules, loginRules };
