const Expense = require('../models/Expense');
const Settlement = require('../models/Settlement');
const { calculateBalances } = require('../services/balanceService');

// Balances are calculated from the records every time and never stored,
// so they cannot go out of sync. Call this before populating group.members.
async function loadBalances(group) {
  const [expenses, settlements] = await Promise.all([
    Expense.find({ group: group.id }),
    Settlement.find({ group: group.id }),
  ]);

  return calculateBalances(group.members, expenses, settlements);
}

module.exports = loadBalances;
