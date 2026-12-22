import { useState } from 'react'
import { addSettlement } from '../api/settlementApi'
import { useAuth } from '../context/useAuth'
import { readError } from '../utils/errors'
import { displayName } from '../utils/format'
import { formatRupees } from '../utils/money'

// Suggested payments. The payer or the receiver can record one as paid.
function SettlementList({ groupId, suggestions, onChanged }) {
  const { user } = useAuth()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSettle({ from, to, amount }) {
    const question = `Record that ${from.name} paid ${to.name} ${formatRupees(amount)}? This cannot be undone.`
    // The buttons are not disabled while saving, because that would lose keyboard focus.
    if (saving || !window.confirm(question)) {
      return
    }

    setError('')
    setSaving(true)

    try {
      await addSettlement(groupId, { from: from.id, to: to.id, amount })
      await onChanged()
    } catch (err) {
      setError(readError(err).message)
      // The server refuses a payment when the balances have changed since this
      // page loaded, so show the current ones.
      if (err.response) {
        await onChanged()
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {suggestions.length === 0 && <p className="muted">Everyone is settled up.</p>}
      <ul className="settlement-list">
        {suggestions.map((suggestion) => {
          const { from, to, amount } = suggestion
          const canRecord = [from.id, to.id].includes(user.id)

          return (
            <li key={`${from.id}-${to.id}`}>
              <span>
                {displayName(from, user)} pays {displayName(to, user)}{' '}
                <strong>{formatRupees(amount)}</strong>
              </span>
              {canRecord && (
                <button
                  type="button"
                  className="button"
                  aria-label={`Settle up: ${from.name} pays ${to.name}`}
                  onClick={() => handleSettle(suggestion)}
                >
                  Settle up
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {suggestions.length > 0 && (
        <p className="field-hint">
          Pay each other first, then the payer or the receiver records it here. SplitEasy does not
          move money.
        </p>
      )}
    </>
  )
}

export default SettlementList
