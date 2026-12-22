import { useCallback, useEffect, useState } from 'react'
import { getCurrentUser, loginUser, registerUser } from '../api/authApi'
import { onSessionExpired } from '../api/axios'
import { readError } from '../utils/errors'
import { clearToken, getToken, saveToken } from '../utils/tokenStorage'
import { AuthContext } from './useAuth'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // With a saved token, wait for the server to confirm it before showing any page.
  const [loading, setLoading] = useState(() => Boolean(getToken()))
  const [error, setError] = useState('')

  const restoreSession = useCallback(
    () =>
      getCurrentUser()
        .then(setUser)
        .catch((err) => {
          // After a 401 the token is already cleared, and the login page is shown.
          // For any other problem, keep the token so the user can try again.
          if (getToken()) {
            setError(readError(err).message)
          }
        })
        .finally(() => setLoading(false)),
    [],
  )

  useEffect(() => {
    onSessionExpired(() => setUser(null))
    if (getToken()) {
      restoreSession()
    }
  }, [restoreSession])

  function retry() {
    setError('')
    setLoading(true)
    restoreSession()
  }

  function startSession({ token, user: newUser }) {
    saveToken(token)
    setUser(newUser)
  }

  const value = {
    user,
    login: async (credentials) => startSession(await loginUser(credentials)),
    register: async (details) => startSession(await registerUser(details)),
    logout: () => {
      clearToken()
      setUser(null)
    },
  }

  if (loading) {
    return (
      <p className="page-message" role="status">
        Loading...
      </p>
    )
  }

  if (error) {
    return (
      <div className="page-message">
        <p role="alert">{error}</p>
        <button type="button" className="button" onClick={retry}>
          Try again
        </button>
      </div>
    )
  }

  return <AuthContext value={value}>{children}</AuthContext>
}
