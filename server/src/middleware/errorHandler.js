const AppError = require('../utils/AppError');

const BAD_REQUEST_MESSAGES = {
  400: 'The request URL or body is not valid',
  413: 'Request body is too large',
  415: 'Request body must be JSON in UTF-8',
};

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

  // Express marks other bad requests with a 4xx status. We send our own message,
  // because the original one can repeat parts of the request.
  if (err.status >= 400 && err.status < 500) {
    const message = BAD_REQUEST_MESSAGES[err.status] || 'The request could not be processed';
    return res.status(err.status).json({ message });
  }

  // Unexpected: log the details for us, but never send them to the client.
  console.error(err);
  return res.status(500).json({ message: 'Something went wrong' });
}

module.exports = { notFound, errorHandler };
