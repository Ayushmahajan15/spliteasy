const { splitEqually, splitCustom } = require('../../src/services/splitService');

const sharesOf = (splits) => splits.map((split) => split.share);
const totalOf = (splits) => sharesOf(splits).reduce((sum, share) => sum + share, 0);

describe('splitEqually', () => {
  test('splits an amount that divides evenly', () => {
    expect(splitEqually(300000, ['amit', 'bina', 'chirag'])).toEqual([
      { user: 'amit', share: 100000 },
      { user: 'bina', share: 100000 },
      { user: 'chirag', share: 100000 },
    ]);
  });

  test('gives the extra paisa of Rs 100 between 3 to the first person', () => {
    const splits = splitEqually(10000, ['amit', 'bina', 'chirag']);

    expect(sharesOf(splits)).toEqual([3334, 3333, 3333]);
    expect(totalOf(splits)).toBe(10000);
  });

  test('spreads a larger remainder over the first people, 1 paisa each', () => {
    expect(sharesOf(splitEqually(11, ['amit', 'bina', 'chirag']))).toEqual([4, 4, 3]);
  });

  test('gives one participant the whole amount', () => {
    expect(splitEqually(10000, ['amit'])).toEqual([{ user: 'amit', share: 10000 }]);
  });

  test('still adds up when there are more people than paise', () => {
    expect(sharesOf(splitEqually(1, ['amit', 'bina', 'chirag']))).toEqual([1, 0, 0]);
  });

  test('rejects a repeated person', () => {
    expect(() => splitEqually(10000, ['amit', 'amit'])).toThrow(
      expect.objectContaining({
        message: 'Each person can appear only once in a split',
        statusCode: 400,
      })
    );
  });
});

describe('splitCustom', () => {
  test('accepts shares that add up to the amount', () => {
    const splits = [
      { user: 'amit', share: 60000 },
      { user: 'bina', share: 40000 },
    ];

    expect(splitCustom(100000, splits)).toEqual(splits);
  });

  test.each([
    ['1 paisa too low', 39999],
    ['1 paisa too high', 40001],
  ])('rejects a total that is %s', (_, binaShare) => {
    const splits = [
      { user: 'amit', share: 60000 },
      { user: 'bina', share: binaShare },
    ];

    expect(() => splitCustom(100000, splits)).toThrow(
      expect.objectContaining({
        message: 'Shares must add up to the total amount',
        statusCode: 400,
      })
    );
  });

  test('rejects a repeated person', () => {
    const splits = [
      { user: 'amit', share: 60000 },
      { user: 'amit', share: 40000 },
    ];

    expect(() => splitCustom(100000, splits)).toThrow('only once');
  });

  // Each pair adds up to 100, so only the share check can reject it.
  test.each([
    [0, 100],
    [-50, 150],
    [50.5, 49.5],
  ])('rejects the shares %d and %d', (amitShare, binaShare) => {
    const splits = [
      { user: 'amit', share: amitShare },
      { user: 'bina', share: binaShare },
    ];

    expect(() => splitCustom(100, splits)).toThrow('whole number of paise above 0');
  });
});
