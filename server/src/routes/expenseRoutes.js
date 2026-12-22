const express = require('express');
const { addExpense, listExpenses, deleteExpense } = require('../controllers/expenseController');
const auth = require('../middleware/auth');
const groupMember = require('../middleware/groupMember');
const validate = require('../middleware/validate');
const { addExpenseRules, expenseIdRules } = require('../validators/expenseValidators');

// mergeParams makes :groupId, which is part of the path in app.js, available here.
const router = express.Router({ mergeParams: true });

// Every expense route is only for logged-in members of the group.
router.use(auth, groupMember);

router.get('/', listExpenses);
router.post('/', addExpenseRules, validate, addExpense);
router.delete('/:expenseId', expenseIdRules, validate, deleteExpense);

module.exports = router;
