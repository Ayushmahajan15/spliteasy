import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import Navbar from './Navbar'

// Wraps every page that needs a login. Outlet is where the page itself appears.
function ProtectedRoute() {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) {
    // Remember the page, so that login can return to it.
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return (
    <>
      <Navbar />
      <main className="container">
        <Outlet />
      </main>
    </>
  )
}

export default ProtectedRoute
