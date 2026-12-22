// Turns a failed request into { message, fields }, where `fields` holds the
// message for each invalid input, such as { email: 'Enter a valid email' }.
export function readError(error) {
  const data = error.response?.data

  if (!data?.message) {
    return { message: 'Cannot reach the server. Please try again.', fields: {} }
  }

  const fields = Object.fromEntries(
    (data.errors ?? []).map(({ field, message }) => [field, message]),
  )
  return { message: data.message, fields }
}
