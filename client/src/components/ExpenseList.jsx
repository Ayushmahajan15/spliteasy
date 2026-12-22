import { useState } from 'react'
import { deleteExpense } from '../api/expenseApi'
import { useAuth } from '../context/useAuth'
import { readError } from '../utils/errors'
import { formatRupees } from '../utils/money'

const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })

// Shows the expenses in the order given. The API sends the newest first.
function ExpenseList({ groupId, expenses, onDeleted }) {
  const { user } = useAuth()
  const [deletingId, setDeletingId] = useState('')
  const [error, setError] = useState('')

  const nameOf = (person) => (person.id === user.id ? `${person.name} (you)` : person.name)

  async function handleDelete({ id, description, amount }) {
    // The buttons are not disabled while deleting, because that would lose keyboard focus.
    if (deletingId || !window.confirm(`Delete "${description}" (${formatRupees(amount)})?`)) {
      return
    }

    setError('')
    setDeletingId(id)

    try {
      await deleteExpense(groupId, id)
      await onDeleted()
    } catch (err) {
      setError(readError(err).message)
    } finally {
      setDeletingId('')
    }
  }

  return (
    <>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <ul className="expense-list">
        {expenses.map((expense) => (
          <li key={expense.id}>
            <div className="split-row">
              <strong>{expense.description}</strong>
              <strong>{formatRupees(expense.amount)}</strong>
            </div>
            <p className="muted">
              Paid by {nameOf(expense.paidBy)} on {dateFormat.format(new Date(expense.createdAt))}
            </p>
            <ul className="share-list" aria-label={`Shares of ${expense.description}`}>
              {expense.splits.map((split) => (
                <li key={split.user.id} className="split-row">
                  <span>{nameOf(split.user)}</span>
                  <span>{formatRupees(split.share)}</span>
                </li>
              ))}
            </ul>
            {expense.createdBy === user.id && (
              <button
                type="button"
                className="button button-secondary button-danger"
                aria-label={`Delete ${expense.description}`}
                onClick={() => handleDelete(expense)}
              >
                {deletingId === expense.id ? 'Deleting...' : 'Delete'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

export default ExpenseList
