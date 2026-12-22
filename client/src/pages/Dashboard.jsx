import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createGroup, getGroups } from '../api/groupApi'
import FormField from '../components/FormField'
import { readError } from '../utils/errors'
import { useForm } from '../utils/useForm'

function Dashboard() {
  const navigate = useNavigate()
  const [groups, setGroups] = useState(null)
  const [loadError, setLoadError] = useState('')
  const { field, formError, submitting, handleSubmit } = useForm({ name: '' }, async ({ name }) => {
    const group = await createGroup(name)
    navigate(`/groups/${group.id}`)
  })

  useEffect(() => {
    getGroups()
      .then(setGroups)
      .catch((err) => setLoadError(readError(err).message))
  }, [])

  return (
    <>
      <h1>Your groups</h1>

      <section className="card">
        <form className="inline-form" onSubmit={handleSubmit} noValidate>
          <FormField
            label="Start a new group"
            placeholder="Goa trip"
            autoComplete="off"
            {...field('name')}
            error={field('name').error || formError}
          />
          <button className="button" disabled={submitting}>
            {submitting ? 'Creating...' : 'Create group'}
          </button>
        </form>
      </section>

      {loadError && (
        <p className="form-error" role="alert">
          {loadError}
        </p>
      )}
      {!groups && !loadError && <p role="status">Loading your groups...</p>}
      {groups?.length === 0 && (
        <p className="empty">You have no groups yet. Create one above to start splitting costs.</p>
      )}
      {groups?.length > 0 && (
        <ul className="group-list">
          {groups.map((group) => (
            <li key={group.id}>
              <Link to={`/groups/${group.id}`} className="card group-link">
                <strong>{group.name}</strong>
                <span className="muted">
                  {group.members.length} {group.members.length === 1 ? 'member' : 'members'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export default Dashboard
