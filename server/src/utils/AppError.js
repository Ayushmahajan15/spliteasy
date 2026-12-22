// An expected error, such as "Group not found", with the HTTP status to send.
// `errors` is optional: a list of { field, message } for invalid form fields.
class AppError extends Error {
  constructor(message, statusCode, errors) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

module.exports = AppError;
