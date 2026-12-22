import { useId } from 'react'

// A labelled input with its error message. Other props go straight to the input.
// Use as="select" for a menu, with its options as children.
function FormField({ label, error, hint, as: Control = 'input', ...controlProps }) {
  const id = useId()
  const messageId = `${id}-message`
  const message = error || hint

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Control
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={message ? messageId : undefined}
        {...controlProps}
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
