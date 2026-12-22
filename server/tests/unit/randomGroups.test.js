const { calculateBalances } = require('../../src/services/balanceService');
const { suggestSettlements } = require('../../src/services/settlementService');
const { splitEqually, splitCustom } = require('../../src/services/splitService');
const { MAX_EXPENSE_AMOUNT } = require('../../src/utils/money');

const SEED = 20261222;
const GROUP_COUNT = 1000;

// Math.random cannot be given a seed. This small generator (mulberry32) gives the
// same numbers on every run, so a failing group can always be reproduced.
function createRandom(seed) {
  let state = seed;

  return function randomInt(min, max) {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    const fraction = ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
    return min + Math.floor(fraction * (max - min + 1));
  };
}

function pickPeople(randomInt, members, count) {
  const remaining = [...members];
  return Array.from(
    { length: count },
    () => remaining.splice(randomInt(0, remaining.length - 1), 1)[0]
  );
}

function randomCustomSplits(randomInt, amount, people) {
  let left = amount;

  return people.map((user, index) => {
    const peopleAfter = people.length - 1 - index;
    // Leave at least 1 paisa for everyone who is still to come.
    const share = peopleAfter === 0 ? left : randomInt(1, left - peopleAfter);
    left -= share;
    return { user, share };
  });
}

function randomExpense(randomInt, members, maxAmount) {
  const amount = randomInt(1, maxAmount);
  const [paidBy] = pickPeople(randomInt, members, 1);

  if (randomInt(0, 1) === 0) {
    const people = pickPeople(randomInt, members, randomInt(1, members.length));
    return { paidBy, amount, splits: splitEqually(amount, people) };
  }

  // Every custom share is at least 1 paisa, so there cannot be more people than paise.
  const people = pickPeople(randomInt, members, randomInt(1, Math.min(members.length, amount)));
  return {
    paidBy,
    amount,
    splits: splitCustom(amount, randomCustomSplits(randomInt, amount, people)),
  };
}

function randomGroup(randomInt) {
  const members = Array.from({ length: randomInt(1, 12) }, (_, index) => `m${index + 1}`);
  // Tiny amounts force uneven splits and ties. Large ones test exactness.
  const maxAmount = [5, 1000, MAX_EXPENSE_AMOUNT][randomInt(0, 2)];

  const expenses = Array.from({ length: randomInt(0, 30) }, () =>
    randomExpense(randomInt, members, maxAmount)
  );
  // Payments can be larger than the debt, as happens when an expense is deleted later.
  const settlements = Array.from({ length: members.length > 1 ? randomInt(0, 5) : 0 }, () => {
    const [from, to] = pickPeople(randomInt, members, 2);
    return { from, to, amount: randomInt(1, maxAmount) };
  });

  return { members, expenses, settlements };
}

// The formula from the spec, written differently from balanceService on purpose:
// one person at a time and with BigInt, which is exact at any size.
function expectedNet(user, { expenses, settlements }) {
  const total = (amounts) => amounts.reduce((sum, amount) => sum + BigInt(amount), 0n);

  const paid = expenses.filter((expense) => expense.paidBy === user);
  const shares = expenses.flatMap((expense) => expense.splits).filter((split) => split.user === user);
  const sent = settlements.filter((settlement) => settlement.from === user);
  const received = settlements.filter((settlement) => settlement.to === user);

  return (
    total(paid.map(({ amount }) => amount)) -
    total(shares.map(({ share }) => share)) +
    total(sent.map(({ amount }) => amount)) -
    total(received.map(({ amount }) => amount))
  );
}

// Returns a description of every rule that is broken, so [] means the group is correct.
function findProblems(group, balances, suggestions) {
  const { members, expenses, settlements } = group;
  const problems = [];
  const check = (isCorrect, problem) => {
    if (!isCorrect) {
      problems.push(problem);
    }
  };

  check(balances.reduce((sum, { net }) => sum + net, 0) === 0, 'balances do not add up to 0');
  check(
    balances.length === members.length &&
      balances.every(
        ({ user, net }) => Number.isSafeInteger(net) && BigInt(net) === expectedNet(user, group)
      ),
    'a balance is wrong'
  );

  const after = calculateBalances(members, expenses, [...settlements, ...suggestions]);
  check(after.every(({ net }) => net === 0), 'someone is not at 0 after paying');
  check(suggestions.length <= members.length - 1, 'more than n - 1 payments');

  const left = new Map(balances.map(({ user, net }) => [user, net]));
  for (const { from, to, amount } of suggestions) {
    check(from !== to, 'someone pays themselves');
    check(Number.isSafeInteger(amount) && amount > 0, 'an amount is not a positive whole number');
    // The settlement rule in the spec. It also means the API would accept the payment.
    check(
      amount <= -left.get(from) && amount <= left.get(to),
      'a payment is more than what is owed'
    );
    left.set(from, left.get(from) + amount);
    left.set(to, left.get(to) - amount);
  }

  return problems;
}

describe('random groups', () => {
  test(`${GROUP_COUNT} random groups follow every balance and settlement rule`, () => {
    const randomInt = createRandom(SEED);
    let groupsWithPayments = 0;

    for (let number = 1; number <= GROUP_COUNT; number += 1) {
      const group = randomGroup(randomInt);
      const balances = calculateBalances(group.members, group.expenses, group.settlements);
      const suggestions = suggestSettlements(balances);
      const problems = findProblems(group, balances, suggestions);

      if (problems.length > 0) {
        throw new Error(
          `Group ${number} (seed ${SEED}): ${problems.join('; ')}\n` +
            JSON.stringify({ group, balances, suggestions }, null, 2)
        );
      }
      groupsWithPayments += suggestions.length > 0 ? 1 : 0;
    }

    // Guards against a generator that only makes groups with nothing to settle.
    expect(groupsWithPayments).toBeGreaterThan(GROUP_COUNT / 2);
  });
});

// If findProblems missed mistakes, the test above would pass without proving anything.
describe('findProblems', () => {
  const group = {
    members: ['a', 'b', 'c'],
    expenses: [{ paidBy: 'a', amount: 300, splits: splitEqually(300, ['a', 'b', 'c']) }],
    settlements: [],
  };
  const balances = [
    { user: 'a', net: 200 },
    { user: 'b', net: -100 },
    { user: 'c', net: -100 },
  ];
  const bPays = { from: 'b', to: 'a', amount: 100 };
  const cPays = { from: 'c', to: 'a', amount: 100 };

  test('accepts correct balances and suggestions', () => {
    expect(findProblems(group, balances, [bPays, cPays])).toEqual([]);
  });

  test.each([
    ['someone pays themselves', [bPays, { from: 'a', to: 'a', amount: 100 }]],
    ['an amount is not a positive whole number', [bPays, { ...cPays, amount: 0 }]],
    ['an amount is not a positive whole number', [bPays, { ...cPays, amount: 99.5 }]],
    ['someone is not at 0 after paying', [bPays]],
    ['more than n - 1 payments', [bPays, { ...cPays, amount: 50 }, { ...cPays, amount: 50 }]],
    ['a payment is more than what is owed', [bPays, { ...cPays, amount: 101 }]],
    ['a payment is more than what is owed', [bPays, { from: 'a', to: 'c', amount: 100 }]],
  ])('reports "%s" for %j', (problem, suggestions) => {
    expect(findProblems(group, balances, suggestions)).toContain(problem);
  });

  test('reports wrong balances', () => {
    const wrongTotal = [{ user: 'a', net: 201 }, ...balances.slice(1)];
    // These add up to 0, so only the separate calculation can notice them.
    const wrongPeople = [
      { user: 'a', net: 200 },
      { user: 'b', net: -150 },
      { user: 'c', net: -50 },
    ];

    expect(findProblems(group, wrongTotal, [bPays, cPays])).toContain('balances do not add up to 0');
    expect(findProblems(group, wrongPeople, [bPays, cPays])).toContain('a balance is wrong');
  });
});
