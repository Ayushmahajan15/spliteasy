const mongoose = require('mongoose');
const { calculateBalances } = require('../../src/services/balanceService');
const { splitEqually } = require('../../src/services/splitService');
const { MAX_EXPENSE_AMOUNT } = require('../../src/utils/money');

const members = ['amit', 'bina', 'chirag'];

const equalExpense = (paidBy, share) => ({
  paidBy,
  amount: share * members.length,
  splits: members.map((user) => ({ user, share })),
});

const goaTrip = [equalExpense('amit', 100000), equalExpense('bina', 20000)];

const totalOf = (balances) => balances.reduce((sum, { net }) => sum + net, 0);

describe('calculateBalances', () => {
  test('matches the Goa trip example', () => {
    expect(calculateBalances(members, goaTrip, [])).toEqual([
      { user: 'amit', net: 180000 },
      { user: 'bina', net: -60000 },
      { user: 'chirag', net: -120000 },
    ]);
  });

  test('includes payments already made', () => {
    const settlements = [{ from: 'chirag', to: 'amit', amount: 50000 }];

    expect(calculateBalances(members, goaTrip, settlements)).toEqual([
      { user: 'amit', net: 130000 },
      { user: 'bina', net: -60000 },
      { user: 'chirag', net: -70000 },
    ]);
  });

  test('gives everyone 0 when there are no expenses', () => {
    expect(calculateBalances(members, [], [])).toEqual(
      members.map((user) => ({ user, net: 0 }))
    );
  });

  test('handles a payer who does not share the cost', () => {
    const expense = { paidBy: 'amit', amount: 500, splits: [{ user: 'bina', share: 500 }] };

    expect(calculateBalances(members, [expense], [])).toEqual([
      { user: 'amit', net: 500 },
      { user: 'bina', net: -500 },
      { user: 'chirag', net: 0 },
    ]);
  });

  test('always adds up to 0, even with uneven shares', () => {
    const uneven = {
      paidBy: 'chirag',
      amount: 10000,
      splits: [
        { user: 'amit', share: 3334 },
        { user: 'bina', share: 3333 },
        { user: 'chirag', share: 3333 },
      ],
    };
    const settlements = [{ from: 'bina', to: 'amit', amount: 777 }];

    expect(totalOf(calculateBalances(members, [...goaTrip, uneven], settlements))).toBe(0);
  });

  test('treats an ObjectId and the same ID as text as one person', () => {
    const amit = new mongoose.Types.ObjectId();
    const bina = new mongoose.Types.ObjectId();
    const expense = {
      paidBy: String(amit),
      amount: 1000,
      splits: [
        { user: amit, share: 500 },
        { user: String(bina), share: 500 },
      ],
    };
    const settlements = [{ from: bina, to: String(amit), amount: 200 }];

    expect(calculateBalances([amit, bina], [expense], settlements)).toEqual([
      { user: String(amit), net: 300 },
      { user: String(bina), net: -300 },
    ]);
  });

  test('owes money back to someone who paid for an expense that was then deleted', () => {
    const settlements = [{ from: 'bina', to: 'amit', amount: 10000 }];

    expect(calculateBalances(members, [], settlements)).toEqual([
      { user: 'amit', net: -10000 },
      { user: 'bina', net: 10000 },
      { user: 'chirag', net: 0 },
    ]);
  });

  test('gives 0 to the only member of a group, whatever they spend', () => {
    const expense = { paidBy: 'amit', amount: 999, splits: [{ user: 'amit', share: 999 }] };

    expect(calculateBalances(['amit'], [expense], [])).toEqual([{ user: 'amit', net: 0 }]);
  });

  test('handles 1 paisa split between 3 people', () => {
    const expense = { paidBy: 'chirag', amount: 1, splits: splitEqually(1, members) };

    expect(calculateBalances(members, [expense], [])).toEqual([
      { user: 'amit', net: -1 },
      { user: 'bina', net: 0 },
      { user: 'chirag', net: 1 },
    ]);
  });

  test('stays exact for 10,000 expenses of the maximum amount', () => {
    const expense = {
      paidBy: 'amit',
      amount: MAX_EXPENSE_AMOUNT,
      splits: splitEqually(MAX_EXPENSE_AMOUNT, members),
    };

    // Each time, Amit pays 1000000000 and his own share is 333333334.
    expect(calculateBalances(members, Array(10000).fill(expense), [])).toEqual([
      { user: 'amit', net: 6666666660000 },
      { user: 'bina', net: -3333333330000 },
      { user: 'chirag', net: -3333333330000 },
    ]);
  });

  test('does not depend on the order of records or change them', () => {
    const settlements = [
      { from: 'chirag', to: 'amit', amount: 50000 },
      { from: 'bina', to: 'amit', amount: 777 },
    ];
    const before = JSON.stringify([members, goaTrip, settlements]);
    const balances = calculateBalances(members, goaTrip, settlements);

    expect(
      calculateBalances(members, [...goaTrip].reverse(), [...settlements].reverse())
    ).toEqual(balances);
    expect(JSON.stringify([members, goaTrip, settlements])).toBe(before);
  });
});
