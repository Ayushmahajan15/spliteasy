import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getExpenses } from '../api/expenseApi'
import { getGroup } from '../api/groupApi'
import { getBalances, getSettlements } from '../api/settlementApi'
import AddMemberForm from '../components/AddMemberForm'
import BalanceList from '../components/BalanceList'
import ExpenseForm from '../components/ExpenseForm'
import ExpenseList from '../components/ExpenseList'
import PaymentHistory from '../components/PaymentHistory'
import SettlementList from '../components/SettlementList'
import { useAuth } from '../context/useAuth'
import { readError } from '../utils/errors'
import { displayName } from '../utils/format'

function GroupDetails() {
  const { groupId } = useParams()
  const { user } = useAuth()
  const [group, setGroup] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [records, setRecords] = useState(null)
  const [recordsError, setRecordsError] = useState('')
  const balancesHeading = useRef(null)
  const expensesHeading = useRef(null)

  useEffect(() => {
    getGroup(groupId)
      .then(setGroup)
      .catch((err) => setLoadError(readError(err).message))
  }, [groupId])

  // Every change to an expense or payment also changes the balances, so all three
  // are always loaded together. They are kept apart from the group, so the members
  // stay visible if only this fails.
  const loadRecords = useCallback(
    () =>
      Promise.all([getExpenses(groupId), getBalances(groupId), getSettlements(groupId)])
        .then(([expenses, { balances, suggestions }, settlements]) => {
          setRecords({ expenses, balances, suggestions, settlements })
          setRecordsError('')
        })
        .catch((err) => setRecordsError(readError(err).message)),
    [groupId],
  )

  useEffect(() => {
    loadRecords()
  }, [loadRecords])

  function retryRecords() {
    setRecordsError('')
    loadRecords()
  }

  function handleMemberAdded(updatedGroup) {
    setGroup(updatedGroup)
    // The new member appears in the balances too. The form does not wait for this,
    // because it would then clear an email typed in the meantime.
    loadRecords()
  }

  // After deleting or settling, the button that had keyboard focus is gone.
  // Moving to the section heading gives keyboard users a place to continue.
  async function reloadAndFocus(heading) {
    await loadRecords()
    heading.current?.focus()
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

      {recordsError && (
        <div className="form-error">
          <p role="alert">{recordsError}</p>
          <button type="button" className="button" onClick={retryRecords}>
            Try again
          </button>
        </div>
      )}
      {!records && !recordsError && <p role="status">Loading balances and expenses...</p>}

      {records && (
        <section className="card">
          <h2 ref={balancesHeading} tabIndex={-1}>
            Balances
          </h2>
          <BalanceList balances={records.balances} />
          <h3>Suggested payments</h3>
          <SettlementList
            groupId={group.id}
            suggestions={records.suggestions}
            onChanged={() => reloadAndFocus(balancesHeading)}
          />
        </section>
      )}

      <section className="card">
        <h2>Members</h2>
        <ul className="member-list">
          {group.members.map((member) => (
            <li key={member.id}>
              <span>{displayName(member, user)}</span>
              <span className="muted">{member.email}</span>
            </li>
          ))}
        </ul>
        {group.createdBy === user.id && (
          <AddMemberForm groupId={group.id} onAdded={handleMemberAdded} />
        )}
      </section>

      <section className="card">
        <h2>Add an expense</h2>
        <ExpenseForm groupId={group.id} members={group.members} onAdded={loadRecords} />
      </section>

      {records && (
        <>
          <section className="card">
            <h2 ref={expensesHeading} tabIndex={-1}>
              Expenses
            </h2>
            {records.expenses.length === 0 ? (
              <p className="empty">No expenses yet. Add the first one above.</p>
            ) : (
              <ExpenseList
                groupId={group.id}
                expenses={records.expenses}
                onDeleted={() => reloadAndFocus(expensesHeading)}
              />
            )}
          </section>

          <section className="card">
            <h2>Payment history</h2>
            <PaymentHistory settlements={records.settlements} />
          </section>
        </>
      )}
    </>
  )
}

export default GroupDetails
