import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getGroup } from '../api/groupApi'
import AddMemberForm from '../components/AddMemberForm'
import { useAuth } from '../context/useAuth'
import { readError } from '../utils/errors'

function GroupDetails() {
  const { groupId } = useParams()
  const { user } = useAuth()
  const [group, setGroup] = useState(null)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    getGroup(groupId)
      .then(setGroup)
      .catch((err) => setLoadError(readError(err).message))
  }, [groupId])

  const backLink = (
    <Link to="/" className="back-link">
      ← Your groups
    </Link>
  )

  if (loadError) {
    return (
      <>
        {backLink}
        <p className="form-error" role="alert">
          {loadError}
        </p>
      </>
    )
  }

  if (!group) {
    return <p role="status">Loading group...</p>
  }

  return (
    <>
      {backLink}
      <h1>{group.name}</h1>

      <section className="card">
        <h2>Members</h2>
        <ul className="member-list">
          {group.members.map((member) => (
            <li key={member.id}>
              <span>
                {member.name}
                {member.id === user.id && ' (you)'}
              </span>
              <span className="muted">{member.email}</span>
            </li>
          ))}
        </ul>
        {group.createdBy === user.id && <AddMemberForm groupId={group.id} onAdded={setGroup} />}
      </section>
    </>
  )
}

export default GroupDetails
