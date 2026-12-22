const { suggestSettlements } = require('../../src/services/settlementService');

const toBalances = (nets) => Object.entries(nets).map(([user, net]) => ({ user, net }));

// Makes every suggested payment and returns what is left of each balance.
function pay(nets, suggestions) {
  const left = { ...nets };
  for (const { from, to, amount } of suggestions) {
    left[from] += amount;
    left[to] -= amount;
  }
  return Object.values(left);
}

describe('suggestSettlements', () => {
  test('matches the Goa trip example', () => {
    const nets = { amit: 180000, bina: -60000, chirag: -120000 };

    expect(suggestSettlements(toBalances(nets))).toEqual([
      { from: 'chirag', to: 'amit', amount: 120000 },
      { from: 'bina', to: 'amit', amount: 60000 },
    ]);
  });

  test('turns A owes B and B owes C into one payment from A to C', () => {
    // B owes 500 and is owed 500, so B's net balance is 0.
    expect(suggestSettlements(toBalances({ a: -500, b: 0, c: 500 }))).toEqual([
      { from: 'a', to: 'c', amount: 500 },
    ]);
  });

  test('suggests nothing when everyone is settled', () => {
    expect(suggestSettlements(toBalances({ a: 0, b: 0 }))).toEqual([]);
    expect(suggestSettlements([])).toEqual([]);
  });

  test('does not change the balances it is given', () => {
    const balances = toBalances({ a: 500, b: -500 });
    suggestSettlements(balances);

    expect(balances).toEqual(toBalances({ a: 500, b: -500 }));
  });

  test.each([
    [{ a: 600, b: 400, c: -400, d: -300, e: -300 }],
    [{ a: 1, b: 1, c: 1, d: -3 }],
    [{ a: 100000, b: -33334, c: -33333, d: -33333 }],
  ])('clears %j in at most n - 1 payments', (nets) => {
    const suggestions = suggestSettlements(toBalances(nets));

    expect(pay(nets, suggestions).every((net) => net === 0)).toBe(true);
    expect(suggestions.length).toBeLessThanOrEqual(Object.keys(nets).length - 1);
    expect(suggestions.every(({ amount }) => amount > 0)).toBe(true);
  });

  test('is not always minimal: uses 4 payments where 3 are possible', () => {
    const balances = toBalances({ a: 600, b: 400, c: -400, d: -300, e: -300 });

    expect(suggestSettlements(balances)).toHaveLength(4);
  });

  test('uses exactly n - 1 payments when everyone owes one person', () => {
    expect(suggestSettlements(toBalances({ a: -100, b: 600, c: -200, d: -300 }))).toEqual([
      { from: 'd', to: 'b', amount: 300 },
      { from: 'c', to: 'b', amount: 200 },
      { from: 'a', to: 'b', amount: 100 },
    ]);
  });

  test('uses exactly n - 1 payments when one person owes everyone', () => {
    expect(suggestSettlements(toBalances({ a: 100, b: -600, c: 200, d: 300 }))).toEqual([
      { from: 'b', to: 'd', amount: 300 },
      { from: 'b', to: 'c', amount: 200 },
      { from: 'b', to: 'a', amount: 100 },
    ]);
  });

  test('handles ties in the order the members are listed', () => {
    expect(suggestSettlements(toBalances({ a: 100, b: 100, c: -100, d: -100 }))).toEqual([
      { from: 'c', to: 'a', amount: 100 },
      { from: 'd', to: 'b', amount: 100 },
    ]);
  });

  test('settles matching pairs with one payment each', () => {
    const nets = { a: 500, b: 300, c: 200, d: -200, e: -500, f: -300 };

    expect(suggestSettlements(toBalances(nets))).toEqual([
      { from: 'e', to: 'a', amount: 500 },
      { from: 'f', to: 'b', amount: 300 },
      { from: 'd', to: 'c', amount: 200 },
    ]);
  });

  test('does not lose a paisa next to very large amounts', () => {
    const nets = { a: 1000000000001, b: 1, c: -1000000000000, d: -2 };
    const suggestions = suggestSettlements(toBalances(nets));

    expect(pay(nets, suggestions)).toEqual([0, 0, 0, 0]);
    expect(suggestions).toHaveLength(3);
  });

  test('keeps the rest of the plan after only the first payment is made', () => {
    const nets = { a: 600, b: 400, c: -400, d: -300, e: -300 };
    const [first, ...rest] = suggestSettlements(toBalances(nets));
    const afterFirst = { ...nets };
    afterFirst[first.from] += first.amount;
    afterFirst[first.to] -= first.amount;

    expect(suggestSettlements(toBalances(afterFirst))).toEqual(rest);
    expect(pay(afterFirst, rest)).toEqual([0, 0, 0, 0, 0]);
  });
});
