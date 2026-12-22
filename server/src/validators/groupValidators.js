const { body } = require('express-validator');
const { emailRule } = require('./authValidators');

const createGroupRules = [
  body('name')
    .isString()
    .withMessage('Group name is required')
    .bail()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage('Group name must be 2 to 60 characters'),
];

const addMemberRules = [emailRule()];

module.exports = { createGroupRules, addMemberRules };
