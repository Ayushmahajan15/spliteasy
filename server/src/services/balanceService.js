// net = total paid - total share + settlements sent - settlements received
// Positive: the member gets money back. Negative: the member owes money.
// All amounts are whole paise, so the results are exact and always add up to 0.
function calculateBalances(memberIds, expenses, settlements) {
  const netByUser = new Map(memberIds.map((id) => [String(id), 0]));

  const add = (userId, amount) => {
    const key = String(userId);
    netByUser.set(key, netByUser.get(key) + amount);
  };

  for (const expense of expenses) {
    add(expense.paidBy, expense.amount);
    for (const split of expense.splits) {
      add(split.user, -split.share);
    }
  }

  for (const settlement of settlements) {
    add(settlement.from, settlement.amount);
    add(settlement.to, -settlement.amount);
  }

  return [...netByUser].map(([user, net]) => ({ user, net }));
}

module.exports = { calculateBalances };
