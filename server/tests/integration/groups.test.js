// Set before app.js is loaded. The tests never read server/.env.
process.env.JWT_SECRET = 'test-secret-used-only-by-automated-tests';

const request = require('supertest');
const app = require('../../src/app');
const Group = require('../../src/models/Group');
const { START_TIMEOUT_MS, connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/db');

let amit;
let bina;
let chirag;

async function registerUser(name) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email: `${name.toLowerCase()}@example.com`, password: 'secret123' });

  return { ...res.body.user, token: res.body.token };
}

const get = (user, path) =>
  request(app).get(path).set('Authorization', `Bearer ${user.token}`);

const post = (user, path, body) =>
  request(app).post(path).set('Authorization', `Bearer ${user.token}`).send(body);

async function createGroup(user, name = 'Goa trip') {
  const res = await post(user, '/api/groups', { name });
  return res.body.group;
}

const addMember = (user, groupId, email) =>
  post(user, `/api/groups/${groupId}/members`, { email });

beforeAll(connectTestDB, START_TIMEOUT_MS);

beforeEach(async () => {
  [amit, bina, chirag] = await Promise.all(['Amit', 'Bina', 'Chirag'].map(registerUser));
});

afterEach(clearTestDB);
afterAll(disconnectTestDB);

describe('POST /api/groups', () => {
  test('creates a group with the creator as its first member', async () => {
    const res = await post(amit, '/api/groups', { name: '  Goa trip  ' });

    expect(res.status).toBe(201);
    expect(res.body.group).toEqual({
      id: expect.any(String),
      name: 'Goa trip',
      createdBy: amit.id,
      members: [{ id: amit.id, name: 'Amit', email: 'amit@example.com' }],
      createdAt: expect.any(String),
    });
  });

  test('ignores a creator or members sent by the client', async () => {
    const res = await post(amit, '/api/groups', {
      name: 'Goa trip',
      createdBy: bina.id,
      members: [bina.id, chirag.id],
    });

    expect(res.body.group.createdBy).toBe(amit.id);
    expect(res.body.group.members.map((member) => member.id)).toEqual([amit.id]);
  });

  test.each([undefined, '', ' A ', 'a'.repeat(61), { $gt: '' }])(
    'rejects the invalid name %j',
    async (name) => {
      const res = await post(amit, '/api/groups', { name });

      expect(res.status).toBe(400);
      expect(res.body.errors[0].field).toBe('name');
      expect(await Group.countDocuments()).toBe(0);
    }
  );

  test('rejects a request without a token', async () => {
    const res = await request(app).post('/api/groups').send({ name: 'Goa trip' });

    expect(res.status).toBe(401);
  });
});

describe('GET /api/groups', () => {
  test('lists only my groups, newest first', async () => {
    await createGroup(amit, 'Hostel room');
    await createGroup(amit, 'Goa trip');
    await createGroup(bina, 'Private group');

    const res = await get(amit, '/api/groups');

    expect(res.status).toBe(200);
    expect(res.body.groups.map((group) => group.name)).toEqual(['Goa trip', 'Hostel room']);
  });

  test('includes groups that someone else added me to', async () => {
    const group = await createGroup(amit);
    await addMember(amit, group.id, bina.email);

    const res = await get(bina, '/api/groups');

    expect(res.body.groups.map((item) => item.id)).toEqual([group.id]);
  });

  test('returns an empty list for a user with no groups', async () => {
    const res = await get(amit, '/api/groups');

    expect(res.body).toEqual({ groups: [] });
  });
});

describe('GET /api/groups/:groupId', () => {
  test('returns the group and its members to a member', async () => {
    const group = await createGroup(amit);
    await addMember(amit, group.id, bina.email);

    const res = await get(bina, `/api/groups/${group.id}`);

    expect(res.status).toBe(200);
    expect(res.body.group.members.map((member) => member.name)).toEqual(['Amit', 'Bina']);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  test('blocks a non-member', async () => {
    const group = await createGroup(amit);
    const res = await get(bina, `/api/groups/${group.id}`);

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ message: 'You are not a member of this group' });
  });

  test('returns 404 for a group that does not exist', async () => {
    expect((await get(amit, '/api/groups/507f1f77bcf86cd799439011')).status).toBe(404);
  });

  test('returns 400 for an invalid ID', async () => {
    expect((await get(amit, '/api/groups/not-an-id')).status).toBe(400);
  });
});

describe('POST /api/groups/:groupId/members', () => {
  test('lets the creator add a registered user, ignoring letter case', async () => {
    const group = await createGroup(amit);
    const res = await addMember(amit, group.id, 'BINA@example.com');

    expect(res.status).toBe(200);
    expect(res.body.group.members.map((member) => member.id)).toEqual([amit.id, bina.id]);
  });

  test('blocks a member who is not the creator', async () => {
    const group = await createGroup(amit);
    await addMember(amit, group.id, bina.email);
    const res = await addMember(bina, group.id, chirag.email);

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ message: 'Only the group creator can add members' });
  });

  test('blocks a non-member', async () => {
    const group = await createGroup(amit);

    expect((await addMember(bina, group.id, bina.email)).status).toBe(403);
  });

  test('rejects someone who is already a member', async () => {
    const group = await createGroup(amit);
    await addMember(amit, group.id, bina.email);
    const res = await addMember(amit, group.id, bina.email);

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ message: 'This person is already in the group' });
  });

  test('adds a person only once when two requests arrive together', async () => {
    const group = await createGroup(amit);
    const responses = await Promise.all([
      addMember(amit, group.id, bina.email),
      addMember(amit, group.id, bina.email),
    ]);

    expect(responses.map((res) => res.status).sort()).toEqual([200, 409]);
    expect((await Group.findById(group.id)).members).toHaveLength(2);
  });

  test('returns 404 for an email without an account', async () => {
    const group = await createGroup(amit);

    expect((await addMember(amit, group.id, 'nobody@example.com')).status).toBe(404);
  });

  test('rejects an invalid email', async () => {
    const group = await createGroup(amit);

    expect((await addMember(amit, group.id, 'not-an-email')).status).toBe(400);
  });
});
