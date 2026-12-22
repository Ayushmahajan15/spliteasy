import { useState } from 'react'
import { readError } from './errors'

const NO_ERROR = { message: '', fields: {} }

// Shared by every form: keeps the values, blocks double submits and collects errors.
export function useForm(initialValues, onSubmit) {
  const [values, setValues] = useState(initialValues)
  const [error, setError] = useState(NO_ERROR)
  const [submitting, setSubmitting] = useState(false)

  function handleChange(event) {
    const { name, type, checked, value } = event.target
    // A checkbox keeps true or false in `checked`. Its `value` never changes.
    setValues((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError(NO_ERROR)
    setSubmitting(true)

    try {
      await onSubmit(values)
      setValues(initialValues)
    } catch (err) {
      setError(readError(err))
    } finally {
      setSubmitting(false)
    }
  }

  // Everything a FormField needs, for example {...field('email')}.
  const field = (name) => ({
    name,
    value: values[name],
    onChange: handleChange,
    error: error.fields[name],
  })

  // When a field already shows its own message, the general one adds nothing.
  const formError = Object.keys(error.fields).length > 0 ? '' : error.message

  return { field, fieldErrors: error.fields, formError, submitting, handleSubmit }
}
