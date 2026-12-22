const TOKEN_KEY = 'spliteasy_token'

// localStorage survives a page refresh, which keeps the user logged in.
export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const saveToken = (token) => localStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)
