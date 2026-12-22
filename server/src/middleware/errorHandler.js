const AppError = require('../utils/AppError');

function notFound(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

// Express recognises an error handler by its four parameters, so `next` must stay.
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    // JSON leaves out undefined values, so `errors` only appears when it was set.
    return res.status(err.statusCode).json({ message: err.message, errors: err.errors });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body is not valid JSON' });
  }

  // Unexpected: log the details for us, but never send them to the client.
  console.error(err);
  return res.status(500).json({ message: 'Something went wrong' });
}

module.exports = { notFound, errorHandler };
