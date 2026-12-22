// Rs 1 crore in paise. The limit catches typing mistakes and keeps the sum of
// many expenses well inside the range where JavaScript numbers are exact.
const MAX_EXPENSE_AMOUNT = 1000000000;
const MAX_EXPENSE_MESSAGE = 'Amount must be at most Rs 1 crore';

module.exports = { MAX_EXPENSE_AMOUNT, MAX_EXPENSE_MESSAGE };
