import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getExpenses } from '../api/expenseApi'
import { getGroup } from '../api/groupApi'
import AddMemberForm from '../components/AddMemberForm'
import ExpenseForm from '../components/ExpenseForm'
import ExpenseList from '../components/ExpenseList'
import { useAuth } from '../context/useAuth'
import { readError } from '../utils/errors'

function GroupDetails() {
  const { groupId } = useParams()
  const { user } = useAuth()
  const [group, setGroup] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [expenses, setExpenses] = useState(null)
  const [expensesError, setExpensesError] = useState('')
  const expensesHeading = useRef(null)

  useEffect(() => {
    getGroup(groupId)
      .then(setGroup)
      .catch((err) => setLoadError(readError(err).message))
  }, [groupId])

  // Kept apart from the group, so the members stay visible if only this fails.
  const loadExpenses = useCallback(
    () =>
      getExpenses(groupId)
        .then((loaded) => {
          setExpenses(loaded)
          setExpensesError('')
        })
        .catch((err) => setExpensesError(readError(err).message)),
    [groupId],
  )

  useEffect(() => {
    loadExpenses()
  }, [loadExpenses])

  function retryExpenses() {
    setExpensesError('')
    loadExpenses()
  }

  async function handleExpenseDeleted() {
    await loadExpenses()
    // The focused Delete button is gone, so give keyboard users a place to continue.
    expensesHeading.current?.focus()
  }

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

      <section className="card">
        <h2>Add an expense</h2>
        <ExpenseForm groupId={group.id} members={group.members} onAdded={loadExpenses} />
      </section>

      <section className="card">
        <h2 ref={expensesHeading} tabIndex={-1}>
          Expenses
        </h2>
        {expensesError && (
          <div className="form-error">
            <p role="alert">{expensesError}</p>
            <button type="button" className="button" onClick={retryExpenses}>
              Try again
            </button>
          </div>
        )}
        {!expenses && !expensesError && <p role="status">Loading expenses...</p>}
        {expenses?.length === 0 && (
          <p className="empty">No expenses yet. Add the first one above.</p>
        )}
        {expenses?.length > 0 && (
          <ExpenseList groupId={group.id} expenses={expenses} onDeleted={handleExpenseDeleted} />
        )}
      </section>
    </>
  )
}

export default GroupDetails
