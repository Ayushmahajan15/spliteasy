import axios from 'axios'
import { clearToken, getToken } from '../utils/tokenStorage'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
})

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let handleSessionExpired = () => {}

// AuthContext registers what to do when the server no longer accepts the token.
export function onSessionExpired(handler) {
  handleSessionExpired = handler
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // A 401 from the login form means a wrong password, not an expired session.
    if (error.response?.status === 401 && error.config.url !== '/auth/login') {
      clearToken()
      handleSessionExpired()
    }
    return Promise.reject(error)
  },
)

export default api
