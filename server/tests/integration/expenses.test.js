const request = require('supertest');
const { registerUser, get, post, del, createGroup, addMember } = require('../helpers/api');
const app = require('../../src/app');
const Expense = require('../../src/models/Expense');
const { START_TIMEOUT_MS, connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/db');

const UNKNOWN_ID = '507f1f77bcf86cd799439011';

let amit;
let bina;
let chirag;
let outsider;
let group;
let url;

const publicUser = ({ id, name, email }) => ({ id, name, email });

const equalExpense = (changes) => ({
  description: 'Hotel',
  amount: 10000,
  paidBy: amit.id,
  splitType: 'equal',
  participants: [amit.id, bina.id, chirag.id],
  ...changes,
});

const customExpense = (changes) => ({
  description: 'Dinner',
  amount: 100000,
  paidBy: bina.id,
  splitType: 'custom',
  splits: [
    { user: amit.id, share: 60000 },
    { user: bina.id, share: 40000 },
  ],
  ...changes,
});

async function addExpense(user, body = equalExpense()) {
  const res = await post(user, url, body);
  return res.body.expense;
}

beforeAll(connectTestDB, START_TIMEOUT_MS);

beforeEach(async () => {
  [amit, bina, chirag, outsider] = await Promise.all(
    ['Amit', 'Bina', 'Chirag', 'Outsider'].map(registerUser)
  );
  group = await createGroup(amit);
  await addMember(amit, group.id, bina.email);
  await addMember(amit, group.id, chirag.email);
  url = `/api/groups/${group.id}/expenses`;
});

afterEach(clearTestDB);
afterAll(disconnectTestDB);

describe('POST /api/groups/:groupId/expenses', () => {
  test('adds an equal expense whose shares add up exactly', async () => {
    const res = await post(bina, url, equalExpense({ description: '  Hotel  ' }));

    expect(res.status).toBe(201);
    expect(res.body.expense).toEqual({
      id: expect.any(String),
      group: group.id,
      description: 'Hotel',
      amount: 10000,
      paidBy: publicUser(amit),
      splitType: 'equal',
      splits: [
        { user: publicUser(amit), share: 3334 },
        { user: publicUser(bina), share: 3333 },
        { user: publicUser(chirag), share: 3333 },
      ],
      createdBy: bina.id,
      createdAt: expect.any(String),
    });

    const stored = await Expense.findById(res.body.expense.id);
    expect(stored.splits.reduce((sum, split) => sum + split.share, 0)).toBe(stored.amount);
  });

  test('adds a custom expense', async () => {
    const res = await post(amit, url, customExpense());

    expect(res.status).toBe(201);
    expect(res.body.expense.splitType).toBe('custom');
    expect(res.body.expense.splits).toEqual([
      { user: publicUser(amit), share: 60000 },
      { user: publicUser(bina), share: 40000 },
    ]);
  });

  test('allows a payer who does not share the cost', async () => {
    const res = await post(amit, url, equalExpense({ participants: [bina.id, chirag.id] }));

    expect(res.status).toBe(201);
    expect(res.body.expense.splits.map((split) => split.share)).toEqual([5000, 5000]);
  });

  test('saves an expense with more people than paise', async () => {
    const res = await post(amit, url, equalExpense({ amount: 1 }));

    expect(res.status).toBe(201);
    expect(res.body.expense.splits.map((split) => split.share)).toEqual([1, 0, 0]);
  });

  test('accepts exactly Rs 1 crore', async () => {
    const res = await post(amit, url, equalExpense({ amount: 1000000000 }));

    expect(res.status).toBe(201);
    expect(res.body.expense.amount).toBe(1000000000);
  });

  test('rejects 1 paisa more than Rs 1 crore', async () => {
    const res = await post(amit, url, equalExpense({ amount: 1000000001 }));

    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([
      { field: 'amount', message: 'Amount must be at most Rs 1 crore' },
    ]);
    expect(await Expense.countDocuments()).toBe(0);
  });

  test('the model enforces the maximum too, without the request rules', async () => {
    // The other fields are missing, so validation always fails. Only the amount matters here.
    const amountError = async (amount) => {
      const err = await new Expense({ amount }).validate().catch((error) => error);
      return err.errors.amount;
    };

    expect(await amountError(1000000000)).toBeUndefined();
    expect((await amountError(1000000001)).message).toBe('Amount must be at most Rs 1 crore');
  });

  test('ignores a creator or group sent by the client', async () => {
    const expense = await addExpense(
      amit,
      equalExpense({ createdBy: bina.id, group: UNKNOWN_ID })
    );

    expect(expense.createdBy).toBe(amit.id);
    expect(expense.group).toBe(group.id);
  });

  test('rejects custom shares with the wrong total', async () => {
    const res = await post(amit, url, customExpense({ amount: 100001 }));

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'Shares must add up to the total amount' });
    expect(await Expense.countDocuments()).toBe(0);
  });

  test('rejects a repeated person, even with the ID in different letter case', async () => {
    const participants = [amit.id, amit.id.toUpperCase()];
    const splits = [
      { user: amit.id, share: 60000 },
      { user: amit.id.toUpperCase(), share: 40000 },
    ];
    const equal = await post(amit, url, equalExpense({ participants }));
    const custom = await post(amit, url, customExpense({ splits }));

    expect(equal.status).toBe(400);
    expect(custom.status).toBe(400);
    expect(equal.body).toEqual({ message: 'Each person can appear only once in a split' });
    expect(custom.body).toEqual(equal.body);
  });

  test('rejects a payer outside the group', async () => {
    const res = await post(amit, url, equalExpense({ paidBy: outsider.id }));

    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([
      { field: 'paidBy', message: 'The payer must be a member of the group' },
    ]);
  });

  test('rejects participants outside the group in both split types', async () => {
    const equal = await post(
      amit,
      url,
      equalExpense({ participants: [amit.id, outsider.id] })
    );
    const custom = await post(
      amit,
      url,
      customExpense({
        splits: [
          { user: amit.id, share: 60000 },
          { user: outsider.id, share: 40000 },
        ],
      })
    );
    const message = 'Every participant must be a member of the group';

    expect(equal.status).toBe(400);
    expect(equal.body.errors).toEqual([{ field: 'participants[1]', message }]);
    expect(custom.status).toBe(400);
    expect(custom.body.errors).toEqual([{ field: 'splits[1].user', message }]);
    expect(await Expense.countDocuments()).toBe(0);
  });

  test.each([
    ['description', undefined],
    ['description', '   '],
    ['description', 'a'.repeat(101)],
    // 102 characters as Mongoose counts them, although only 51 are visible.
    ['description', '🍕'.repeat(51)],
    ['amount', undefined],
    ['amount', 0],
    ['amount', -100],
    ['amount', 100.5],
    ['amount', '10000'],
    ['amount', Number.MAX_SAFE_INTEGER + 1],
    ['paidBy', undefined],
    ['paidBy', 'not-an-id'],
    ['paidBy', { $ne: null }],
    ['splitType', undefined],
    ['splitType', 'percentage'],
    ['splitType', ['equal']],
    ['participants', undefined],
    ['participants', []],
    ['participants', 'not-a-list'],
  ])('rejects %s = %j', async (field, value) => {
    const res = await post(amit, url, equalExpense({ [field]: value }));

    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe(field);
    expect(await Expense.countDocuments()).toBe(0);
  });

  test.each([undefined, [], [null], ['text'], [{}], 'not-a-list'])(
    'rejects splits = %j',
    async (splits) => {
      const res = await post(amit, url, customExpense({ splits }));

      expect(res.status).toBe(400);
      expect(res.body.errors[0].field).toMatch(/^splits/);
    }
  );

  test.each([0, -1, 0.5, '40000'])('rejects the custom share %j', async (share) => {
    const splits = [
      { user: amit.id, share: 60000 },
      { user: bina.id, share },
    ];
    const res = await post(amit, url, customExpense({ splits }));

    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe('splits[1].share');
  });

  test('rejects a split with more people than the group before checking each one', async () => {
    const longList = Array(5000).fill(0);
    const bodies = [
      equalExpense({ participants: longList }),
      customExpense({ splits: longList }),
      // The unused list is checked as well, and so is an object with many keys.
      equalExpense({ splits: { ...longList } }),
    ];

    for (const body of bodies) {
      const res = await post(amit, url, body);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ message: 'A split cannot have more people than the group' });
    }
  });

  test('rejects a request without a body', async () => {
    expect((await post(amit, url)).status).toBe(400);
  });
});

describe('GET /api/groups/:groupId/expenses', () => {
  test('lists the expenses of this group only, newest first', async () => {
    await addExpense(amit, equalExpense({ description: 'Hotel' }));
    await addExpense(bina, customExpense({ description: 'Food' }));

    const otherGroup = await createGroup(amit, 'Hostel room');
    await post(
      amit,
      `/api/groups/${otherGroup.id}/expenses`,
      equalExpense({ description: 'Rent', participants: [amit.id] })
    );

    const res = await get(chirag, url);

    expect(res.status).toBe(200);
    expect(res.body.expenses.map((expense) => expense.description)).toEqual(['Food', 'Hotel']);
    expect(res.body.expenses[0].paidBy).toEqual(publicUser(bina));
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  test('returns an empty list for a group with no expenses', async () => {
    expect((await get(amit, url)).body).toEqual({ expenses: [] });
  });
});

describe('DELETE /api/groups/:groupId/expenses/:expenseId', () => {
  test('lets the person who added an expense delete it', async () => {
    const expense = await addExpense(bina);
    const res = await del(bina, `${url}/${expense.id}`);

    expect(res.status).toBe(204);
    expect(res.body).toEqual({});
    expect(await Expense.countDocuments()).toBe(0);
  });

  test('blocks other members, including the payer and the group creator', async () => {
    // Bina records it. Amit paid for it and also created the group.
    const expense = await addExpense(bina, equalExpense({ paidBy: amit.id }));

    for (const user of [amit, chirag]) {
      const res = await del(user, `${url}/${expense.id}`);

      expect(res.status).toBe(403);
      expect(res.body).toEqual({
        message: 'Only the person who added this expense can delete it',
      });
    }
    expect(await Expense.countDocuments()).toBe(1);
  });

  test('does not delete an expense through another group', async () => {
    const expense = await addExpense(amit);
    const otherGroup = await createGroup(amit, 'Hostel room');
    const res = await del(amit, `/api/groups/${otherGroup.id}/expenses/${expense.id}`);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: 'Expense not found' });
    expect(await Expense.countDocuments()).toBe(1);
  });

  test('returns 404 for an unknown expense and 400 for an invalid ID', async () => {
    expect((await del(amit, `${url}/${UNKNOWN_ID}`)).status).toBe(404);
    expect((await del(amit, `${url}/not-an-id`)).status).toBe(400);
    expect((await del(amit, `${url}/0x1234567890abcdef123456`)).status).toBe(400);
    expect((await del(amit, `${url}/%ZZ`)).status).toBe(400);
  });
});

describe('access to expense routes', () => {
  test('blocks non-members on every route', async () => {
    const expense = await addExpense(amit);
    const responses = [
      await get(outsider, url),
      await post(outsider, url, equalExpense()),
      await del(outsider, `${url}/${expense.id}`),
    ];

    expect(responses.map((res) => res.status)).toEqual([403, 403, 403]);
    expect(await Expense.countDocuments()).toBe(1);
  });

  test('rejects a missing token on every route', async () => {
    const responses = [
      await request(app).get(url),
      await request(app).post(url).send(equalExpense()),
      await request(app).delete(`${url}/${UNKNOWN_ID}`),
    ];

    expect(responses.map((res) => res.status)).toEqual([401, 401, 401]);
  });

  test('returns 404 for a group that does not exist', async () => {
    expect((await get(amit, `/api/groups/${UNKNOWN_ID}/expenses`)).status).toBe(404);
  });
});
