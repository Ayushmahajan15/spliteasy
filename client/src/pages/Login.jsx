import { Link, Navigate, useLocation } from 'react-router-dom'
import FormField from '../components/FormField'
import { useAuth } from '../context/useAuth'
import { useForm } from '../utils/useForm'

function Login() {
  const { user, login } = useAuth()
  const location = useLocation()
  const { field, formError, submitting, handleSubmit } = useForm(
    { email: '', password: '' },
    login,
  )

  if (user) {
    return <Navigate to={location.state?.from ?? '/'} replace />
  }

  return (
    <main className="auth-page">
      <p className="brand">SplitEasy</p>
      <div className="card">
        <h1>Log in</h1>
        <form onSubmit={handleSubmit} noValidate>
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <FormField label="Email" type="email" autoComplete="email" {...field('email')} />
          <FormField
            label="Password"
            type="password"
            autoComplete="current-password"
            {...field('password')}
          />
          <button className="button button-full" disabled={submitting}>
            {submitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>
      </div>
      <p>
        New here?{' '}
        <Link to="/register" state={location.state}>
          Create an account
        </Link>
      </p>
    </main>
  )
}

export default Login
