const Settlement = require('../models/Settlement');
const AppError = require('../utils/AppError');
const loadBalances = require('../utils/loadBalances');

// Replaces these stored user IDs with the users themselves in the response.
const PEOPLE = ['from', 'to'];

function checkPayment(balances, { from, to, amount }) {
  const netOf = (userId) => balances.find((balance) => balance.user === userId).net;
  const owes = -netOf(from);
  const isOwed = netOf(to);

  if (owes <= 0) {
    throw new AppError('The payer does not owe any money', 400);
  }
  if (isOwed <= 0) {
    throw new AppError('The receiver is not owed any money', 400);
  }
  if (amount > owes) {
    throw new AppError('Amount is more than the payer owes', 400);
  }
  if (amount > isOwed) {
    throw new AppError('Amount is more than the receiver is owed', 400);
  }
}

async function addSettlement(req, res) {
  const { from, to, amount } = req.body;

  if (req.user.id !== from && req.user.id !== to) {
    throw new AppError('Only the payer or the receiver can record a payment', 403);
  }

  checkPayment(await loadBalances(req.group), { from, to, amount });

  const settlement = await Settlement.create({
    group: req.group.id,
    from,
    to,
    amount,
    createdBy: req.user.id,
  });

  await settlement.populate(PEOPLE);
  res.status(201).json({ settlement });
}

async function listSettlements(req, res) {
  const settlements = await Settlement.find({ group: req.group.id })
    .sort({ createdAt: -1, _id: -1 })
    .populate(PEOPLE);

  res.json({ settlements });
}

module.exports = { addSettlement, listSettlements };
