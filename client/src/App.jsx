import { useEffect, useState } from 'react'
import api from './api/axios'

// Temporary Phase 1 page: proves that React, the API and MongoDB can talk.
// Phase 6 replaces it with the real page routes.
function App() {
  const [status, setStatus] = useState('Checking the server...')

  useEffect(() => {
    api
      .get('/health')
      .then((res) => setStatus(`API is running, database ${res.data.database}`))
      .catch((err) =>
        setStatus(
          err.response
            ? `API is running, database ${err.response.data.database}`
            : 'Cannot reach the API. Is the server running?',
        ),
      )
  }, [])

  return (
    <main className="container">
      <h1>SplitEasy</h1>
      <p role="status">{status}</p>
    </main>
  )
}

export default App
