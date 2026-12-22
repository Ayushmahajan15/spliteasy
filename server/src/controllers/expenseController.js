const Expense = require('../models/Expense');
const { splitEqually, splitCustom } = require('../services/splitService');
const AppError = require('../utils/AppError');

// Replaces these stored user IDs with the users themselves in the response.
const PEOPLE = ['paidBy', 'splits.user'];

async function addExpense(req, res) {
  const { description, amount, paidBy, splitType, participants, splits } = req.body;

  const expense = await Expense.create({
    group: req.group.id,
    description,
    amount,
    paidBy,
    splitType,
    splits:
      splitType === 'equal' ? splitEqually(amount, participants) : splitCustom(amount, splits),
    createdBy: req.user.id,
  });

  await expense.populate(PEOPLE);
  res.status(201).json({ expense });
}

async function listExpenses(req, res) {
  const expenses = await Expense.find({ group: req.group.id })
    // _id settles the order of expenses saved in the same millisecond.
    .sort({ createdAt: -1, _id: -1 })
    .populate(PEOPLE);

  res.json({ expenses });
}

async function deleteExpense(req, res) {
  // Searching by group too means an expense cannot be reached through another group.
  const expense = await Expense.findOne({ _id: req.params.expenseId, group: req.group.id });

  if (!expense) {
    throw new AppError('Expense not found', 404);
  }

  if (!expense.createdBy.equals(req.user.id)) {
    throw new AppError('Only the person who added this expense can delete it', 403);
  }

  await expense.deleteOne();
  res.status(204).end();
}

module.exports = { addExpense, listExpenses, deleteExpense };
