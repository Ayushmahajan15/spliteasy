const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

// Runs after a list of validator rules and stops the request if any rule failed.
function validate(req, res, next) {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  const errors = result
    .array({ onlyFirstError: true })
    .map((error) => ({ field: error.path, message: error.msg }));

  return next(new AppError('Please check the highlighted fields', 400, errors));
}

module.exports = validate;
