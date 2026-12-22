const { calculateBalances } = require('../../src/services/balanceService');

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
});
