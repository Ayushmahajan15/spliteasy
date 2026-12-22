import { Link } from 'react-router-dom'

function NotFound() {
  return (
    <main className="page-message">
      <h1>Page not found</h1>
      <p>
        <Link to="/">Go to your groups</Link>
      </p>
    </main>
  )
}

export default NotFound
