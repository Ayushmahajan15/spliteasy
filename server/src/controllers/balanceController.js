const { suggestSettlements } = require('../services/settlementService');
const loadBalances = require('../utils/loadBalances');

async function getBalances(req, res) {
  const balances = await loadBalances(req.group);
  await req.group.populate('members');

  // The services work with user IDs. Add the names back for the response.
  const people = new Map(req.group.members.map(({ id, name }) => [id, { id, name }]));

  res.json({
    balances: balances.map(({ user, net }) => ({ user: people.get(user), net })),
    suggestions: suggestSettlements(balances).map(({ from, to, amount }) => ({
      from: people.get(from),
      to: people.get(to),
      amount,
    })),
  });
}

module.exports = { getBalances };
