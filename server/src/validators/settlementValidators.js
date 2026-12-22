const { body } = require('express-validator');
const { isPositivePaise, memberRule } = require('./expenseValidators');

const addSettlementRules = [
  memberRule(body('from'), 'The payer must be a member of the group'),
  memberRule(body('to'), 'The receiver must be a member of the group')
    .bail()
    .custom((to, { req }) => to !== req.body.from)
    .withMessage('The payer and receiver must be different people'),
  // No fixed maximum is needed: a payment can never be more than the balance.
  body('amount')
    .custom(isPositivePaise)
    .withMessage('Amount must be a whole number of paise above 0'),
];

module.exports = { addSettlementRules };
