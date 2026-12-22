const findLargest = (people) =>
  people.reduce((largest, person) => (person.left > largest.left ? person : largest));

// Repeatedly matches the person who owes the most with the person who is owed the most.
// Every payment settles at least one of them, so n members need at most n - 1 payments.
// This keeps the list short, but it is not always the smallest possible number.
function suggestSettlements(balances) {
  // `left` is how much each person still has to receive or pay.
  let creditors = balances
    .filter(({ net }) => net > 0)
    .map(({ user, net }) => ({ user, left: net }));
  let debtors = balances
    .filter(({ net }) => net < 0)
    .map(({ user, net }) => ({ user, left: -net }));

  const suggestions = [];

  while (creditors.length > 0 && debtors.length > 0) {
    const creditor = findLargest(creditors);
    const debtor = findLargest(debtors);
    const amount = Math.min(creditor.left, debtor.left);

    suggestions.push({ from: debtor.user, to: creditor.user, amount });

    creditor.left -= amount;
    debtor.left -= amount;
    creditors = creditors.filter(({ left }) => left > 0);
    debtors = debtors.filter(({ left }) => left > 0);
  }

  return suggestions;
}

module.exports = { suggestSettlements };
