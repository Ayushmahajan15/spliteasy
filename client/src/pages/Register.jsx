import { Link, Navigate, useLocation } from 'react-router-dom'
import FormField from '../components/FormField'
import { useAuth } from '../context/useAuth'
import { useForm } from '../utils/useForm'

function Register() {
  const { user, register } = useAuth()
  const location = useLocation()
  const { field, formError, submitting, handleSubmit } = useForm(
    { name: '', email: '', password: '' },
    register,
  )

  if (user) {
    return <Navigate to={location.state?.from ?? '/'} replace />
  }

  return (
    <main className="auth-page">
      <p className="brand">SplitEasy</p>
      <div className="card">
        <h1>Create an account</h1>
        <form onSubmit={handleSubmit} noValidate>
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <FormField label="Name" autoComplete="name" {...field('name')} />
          <FormField label="Email" type="email" autoComplete="email" {...field('email')} />
          <FormField
            label="Password"
            type="password"
            autoComplete="new-password"
            hint="At least 8 characters."
            {...field('password')}
          />
          <button className="button button-full" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>
      </div>
      <p>
        Already have an account?{' '}
        <Link to="/login" state={location.state}>
          Log in
        </Link>
      </p>
    </main>
  )
}

export default Register
