// A problem that a form finds itself, before sending anything to the server.
export class FormError extends Error {
  constructor(fields) {
    super('Please check the highlighted fields')
    this.fields = fields
  }
}

// Turns a failed request into { message, fields }, where `fields` holds the
// message for each invalid input, such as { email: 'Enter a valid email' }.
export function readError(error) {
  if (error instanceof FormError) {
    return { message: error.message, fields: error.fields }
  }

  const data = error.response?.data

  if (!data?.message) {
    return { message: 'Cannot reach the server. Please try again.', fields: {} }
  }

  const fields = Object.fromEntries(
    (data.errors ?? []).map(({ field, message }) => [field, message]),
  )
  return { message: data.message, fields }
}
