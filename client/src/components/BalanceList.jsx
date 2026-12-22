import { useAuth } from '../context/useAuth'
import { displayName } from '../utils/format'
import { formatRupees } from '../utils/money'

// Words as well as colours, so the meaning does not depend on seeing the colour.
function describeNet(net) {
  if (net > 0) {
    return { text: `gets back ${formatRupees(net)}`, className: 'net-positive' }
  }
  if (net < 0) {
    return { text: `owes ${formatRupees(-net)}`, className: 'net-negative' }
  }
  return { text: 'settled up', className: 'muted' }
}

function BalanceList({ balances }) {
  const { user } = useAuth()

  return (
    <ul className="balance-list">
      {balances.map(({ user: member, net }) => {
        const { text, className } = describeNet(net)
        return (
          <li key={member.id} className="split-row">
            <span>{displayName(member, user)}</span>
            <strong className={className}>{text}</strong>
          </li>
        )
      })}
    </ul>
  )
}

export default BalanceList
