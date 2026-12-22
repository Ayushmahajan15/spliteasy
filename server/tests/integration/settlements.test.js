const request = require('supertest');
const { registerUser, get, post, createGroup, addMember } = require('../helpers/api');
const app = require('../../src/app');
const Settlement = require('../../src/models/Settlement');
const { START_TIMEOUT_MS, connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/db');

let amit;
let bina;
let chirag;
let outsider;
let groupUrl;

const person = ({ id, name }) => ({ id, name });

const addEqualExpense = (user, amount) =>
  post(user, `${groupUrl}/expenses`, {
    description: 'Shared cost',
    amount,
    paidBy: user.id,
    splitType: 'equal',
    participants: [amit.id, bina.id, chirag.id],
  });

const settle = (user, from, to, amount) =>
  post(user, `${groupUrl}/settlements`, { from: from.id, to: to.id, amount });

const getBalances = async () => (await get(amit, `${groupUrl}/balances`)).body;

beforeAll(connectTestDB, START_TIMEOUT_MS);

// Every test starts with the Goa trip: Amit +1800, Bina -600, Chirag -1200 rupees.
beforeEach(async () => {
  [amit, bina, chirag, outsider] = await Promise.all(
    ['Amit', 'Bina', 'Chirag', 'Outsider'].map(registerUser)
  );
  const group = await createGroup(amit);
  groupUrl = `/api/groups/${group.id}`;
  await addMember(amit, group.id, bina.email);
  await addMember(amit, group.id, chirag.email);
  await addEqualExpense(amit, 300000);
  await addEqualExpense(bina, 60000);
});

afterEach(clearTestDB);
afterAll(disconnectTestDB);

describe('GET /api/groups/:groupId/balances', () => {
  test('returns the Goa trip balances and suggestions', async () => {
    const res = await get(chirag, `${groupUrl}/balances`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      balances: [
        { user: person(amit), net: 180000 },
        { user: person(bina), net: -60000 },
        { user: person(chirag), net: -120000 },
      ],
      suggestions: [
        { from: person(chirag), to: person(amit), amount: 120000 },
        { from: person(bina), to: person(amit), amount: 60000 },
      ],
    });
  });

  test('ignores records of other groups', async () => {
    const other = await createGroup(amit, 'Hostel room');
    const res = await get(amit, `/api/groups/${other.id}/balances`);

    expect(res.body).toEqual({ balances: [{ user: person(amit), net: 0 }], suggestions: [] });
  });
});

describe('POST /api/groups/:groupId/settlements', () => {
  test('brings every balance to 0 when all suggestions are paid', async () => {
    const first = await settle(chirag, chirag, amit, 120000);
    // The receiver can record a payment too.
    const second = await settle(amit, bina, amit, 60000);

    expect([first.status, second.status]).toEqual([201, 201]);
    expect(first.body.settlement).toMatchObject({
      from: person(chirag),
      to: person(amit),
      amount: 120000,
      createdBy: chirag.id,
    });

    const { balances, suggestions } = await getBalances();
    expect(balances.map(({ net }) => net)).toEqual([0, 0, 0]);
    expect(suggestions).toEqual([]);
  });

  test('accepts a part payment', async () => {
    await settle(chirag, chirag, amit, 50000);

    const { balances } = await getBalances();
    expect(balances.map(({ net }) => net)).toEqual([130000, -60000, -70000]);
  });

  test('blocks a member who is neither the payer nor the receiver', async () => {
    const res = await settle(bina, chirag, amit, 120000);

    expect(res.status).toBe(403);
    expect(await Settlement.countDocuments()).toBe(0);
  });

  test('rejects payments that do not match the balances', async () => {
    const tooMuch = await settle(bina, bina, amit, 60001);
    const payerOwesNothing = await settle(amit, amit, bina, 100);
    const receiverOwedNothing = await settle(bina, bina, chirag, 100);

    expect([tooMuch, payerOwesNothing, receiverOwedNothing].map((res) => res.status)).toEqual([
      400, 400, 400,
    ]);
    expect(tooMuch.body).toEqual({ message: 'Amount is more than the payer owes' });
    expect(payerOwesNothing.body).toEqual({ message: 'The payer does not owe any money' });
    expect(receiverOwedNothing.body).toEqual({ message: 'The receiver is not owed any money' });
    expect(await Settlement.countDocuments()).toBe(0);
  });

  test('rejects more than the receiver is owed', async () => {
    // Amit pays 900 for Bina only, then Chirag pays 300 for Bina only, in a new group.
    const group = await createGroup(amit, 'Dinner');
    await addMember(amit, group.id, bina.email);
    await addMember(amit, group.id, chirag.email);
    for (const [payer, amount] of [[amit, 900], [chirag, 300]]) {
      await post(payer, `/api/groups/${group.id}/expenses`, {
        description: 'Dinner',
        amount,
        paidBy: payer.id,
        splitType: 'equal',
        participants: [bina.id],
      });
    }

    const res = await post(bina, `/api/groups/${group.id}/settlements`, {
      from: bina.id,
      to: chirag.id,
      amount: 301,
    });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'Amount is more than the receiver is owed' });
  });

  test('rejects the same person as payer and receiver', async () => {
    const res = await settle(bina, bina, bina, 100);

    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([
      { field: 'to', message: 'The payer and receiver must be different people' },
    ]);
  });

  test('rejects a receiver outside the group', async () => {
    const res = await settle(bina, bina, outsider, 100);

    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe('to');
  });

  test.each([undefined, 0, -100, 1.5, '100'])('rejects the amount %j', async (amount) => {
    const res = await settle(bina, bina, amit, amount);

    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe('amount');
  });
});

describe('GET /api/groups/:groupId/settlements', () => {
  test('lists payments, newest first', async () => {
    await settle(chirag, chirag, amit, 120000);
    await settle(bina, bina, amit, 60000);

    const res = await get(chirag, `${groupUrl}/settlements`);

    expect(res.status).toBe(200);
    expect(res.body.settlements.map(({ from, amount }) => [from.name, amount])).toEqual([
      ['Bina', 60000],
      ['Chirag', 120000],
    ]);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });
});

describe('access to balance and settlement routes', () => {
  test('blocks non-members and missing tokens', async () => {
    const forbidden = [
      await get(outsider, `${groupUrl}/balances`),
      await get(outsider, `${groupUrl}/settlements`),
      await settle(outsider, bina, amit, 100),
    ];
    const notLoggedIn = [
      await request(app).get(`${groupUrl}/balances`),
      await request(app).get(`${groupUrl}/settlements`),
      await request(app).post(`${groupUrl}/settlements`),
    ];

    expect(forbidden.map((res) => res.status)).toEqual([403, 403, 403]);
    expect(notLoggedIn.map((res) => res.status)).toEqual([401, 401, 401]);
  });
});
