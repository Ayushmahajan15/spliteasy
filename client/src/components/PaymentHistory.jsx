import { useAuth } from '../context/useAuth'
import { displayName, formatDate } from '../utils/format'
import { formatRupees } from '../utils/money'

// Shows the payments in the order given. The API sends the newest first.
function PaymentHistory({ settlements }) {
  const { user } = useAuth()

  if (settlements.length === 0) {
    return <p className="empty">No payments recorded yet.</p>
  }

  return (
    <ul className="payment-list">
      {settlements.map(({ id, from, to, amount, createdAt }) => (
        <li key={id} className="split-row">
          <span>
            {displayName(from, user)} paid {displayName(to, user)}
            <span className="muted"> on {formatDate(createdAt)}</span>
          </span>
          <strong>{formatRupees(amount)}</strong>
        </li>
      ))}
    </ul>
  )
}

export default PaymentHistory
