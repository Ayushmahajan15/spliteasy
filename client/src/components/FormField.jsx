import { useId } from 'react'

// A labelled input with its error message. Other props go straight to the input.
function FormField({ label, error, hint, ...inputProps }) {
  const id = useId()
  const messageId = `${id}-message`
  const message = error || hint

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={message ? messageId : undefined}
        {...inputProps}
      />
      {message && (
        <p id={messageId} className={error ? 'field-error' : 'field-hint'}>
          {message}
        </p>
      )}
    </div>
  )
}

export default FormField
