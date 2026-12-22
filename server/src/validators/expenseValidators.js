const { body, param } = require('express-validator');
const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const { MAX_EXPENSE_AMOUNT, MAX_EXPENSE_MESSAGE } = require('../utils/money');

const MAX_DESCRIPTION_LENGTH = 100;

// Only real JSON numbers pass, so text such as "100" cannot reach the calculations.
const isPositivePaise = (value) => Number.isSafeInteger(value) && value > 0;

// Expense routes run groupMember first, which sets req.group.
const isGroupMember = (userId, { req }) =>
  req.group.members.some((memberId) => memberId.equals(userId));

const isEqualSplit = (_, { req }) => req.body.splitType === 'equal';
const isCustomSplit = (_, { req }) => req.body.splitType === 'custom';

const memberRule = (chain, notMemberMessage) =>
  chain
    .isString()
    .withMessage('Choose a valid person')
    .bail()
    // The same ID can be written in upper or lower case. Using one form means
    // that splitService notices when a person is repeated.
    .toLowerCase()
    .isMongoId()
    .withMessage('Choose a valid person')
    .bail()
    .custom(isGroupMember)
    .withMessage(notMemberMessage);

// The `*` rules below compare every item with every other item, so a list of
// thousands would keep the server busy. A valid split never exceeds the group size.
function limitSplitSize(req, res, next) {
  for (const field of ['participants', 'splits']) {
    const list = req.body?.[field];

    // Object.keys also counts plain objects, which the `*` rules would go through too.
    if (typeof list === 'object' && Object.keys(list ?? {}).length > req.group.members.length) {
      throw new AppError('A split cannot have more people than the group', 400);
    }
  }

  next();
}

const addExpenseRules = [
  limitSplitSize,
  body('description')
    .isString()
    .withMessage('Description is required')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Description is required')
    .bail()
    // Not isLength, which counts an emoji as 1 character while Mongoose counts 2.
    .custom((description) => description.length <= MAX_DESCRIPTION_LENGTH)
    .withMessage(`Description must be at most ${MAX_DESCRIPTION_LENGTH} characters`),
  body('amount')
    .custom(isPositivePaise)
    .withMessage('Amount must be a whole number of paise above 0')
    .bail()
    .custom((amount) => amount <= MAX_EXPENSE_AMOUNT)
    .withMessage(MAX_EXPENSE_MESSAGE),
  memberRule(body('paidBy'), 'The payer must be a member of the group'),
  body('splitType')
    .custom((splitType) => splitType === 'equal' || splitType === 'custom')
    .withMessage('Split type must be equal or custom'),

  // Equal splits send a list of people.
  body('participants')
    .if(isEqualSplit)
    .isArray({ min: 1 })
    .withMessage('Choose at least one participant'),
  memberRule(
    body('participants.*').if(isEqualSplit),
    'Every participant must be a member of the group'
  ),

  // Custom splits send a list of people with their shares.
  body('splits')
    .if(isCustomSplit)
    .isArray({ min: 1 })
    .withMessage('Choose at least one participant'),
  memberRule(
    body('splits.*.user').if(isCustomSplit),
    'Every participant must be a member of the group'
  ),
  body('splits.*.share')
    .if(isCustomSplit)
    .custom(isPositivePaise)
    .withMessage('Each share must be a whole number of paise above 0'),
];

const expenseIdRules = [
  param('expenseId')
    // Not isMongoId, which accepts IDs starting with 0x that Mongoose cannot read.
    .custom((expenseId) => mongoose.isObjectIdOrHexString(expenseId))
    .withMessage('Invalid expense ID'),
];

module.exports = { isPositivePaise, memberRule, addExpenseRules, expenseIdRules };
