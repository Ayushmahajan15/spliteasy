import { startTransition } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    // React Router changes pages inside a transition. Logging out in the same one
    // applies both together. Otherwise ProtectedRoute would run in between and
    // send the next person who logs in to this user's page.
    startTransition(() => {
      navigate('/login', { replace: true })
      logout()
    })
  }

  return (
    <header className="navbar">
      <div className="navbar-content">
        <Link to="/" className="brand">
          SplitEasy
        </Link>
        <span className="navbar-user">{user.name}</span>
        <button type="button" className="button button-secondary" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </header>
  )
}

export default Navbar
