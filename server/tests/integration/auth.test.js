// Set before app.js is loaded. The tests never read server/.env.
process.env.JWT_SECRET = 'test-secret-used-only-by-automated-tests';
process.env.JWT_EXPIRES_IN = '1d';

const os = require('os');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../../src/app');
const User = require('../../src/models/User');

const amit = { name: 'Amit', email: 'amit@example.com', password: 'secret123' };

let mongo;

const register = (body) => request(app).post('/api/auth/register').send(body);
const login = (body) => request(app).post('/api/auth/login').send(body);
const getMe = (token) => request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

// The first run downloads a MongoDB binary, which can take several minutes.
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), {
    serverSelectionTimeoutMS: 5000,
    // The MongoDB driver loads `os` with a dynamic import(), which Jest blocks.
    // Without it the driver sends incomplete details and the server refuses to connect.
    runtimeAdapters: { os },
  });
  // Wait for the unique email index, which the duplicate tests depend on.
  await User.init();
}, 540000);

afterEach(async () => {
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) {
    await mongo.stop();
  }
});

describe('POST /api/auth/register', () => {
  test('creates an account and returns a token without password data', async () => {
    const res = await register(amit);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      token: expect.any(String),
      user: { id: expect.any(String), name: 'Amit', email: 'amit@example.com' },
    });
  });

  test('puts only the user ID in the token, which lasts 1 day', async () => {
    const res = await register(amit);
    const payload = jwt.decode(res.body.token);

    expect(Object.keys(payload).sort()).toEqual(['exp', 'iat', 'userId']);
    expect(payload.userId).toBe(res.body.user.id);
    expect(payload.exp - payload.iat).toBe(24 * 60 * 60);
  });

  test('stores a bcrypt hash instead of the password', async () => {
    await register(amit);
    const stored = await User.collection.findOne({ email: amit.email });

    expect(stored.passwordHash).toMatch(/^\$2[aby]\$10\$/);
    expect(JSON.stringify(stored)).not.toContain(amit.password);
  });

  test('rejects a duplicate email, even in different letter case', async () => {
    await register(amit);
    const res = await register({ ...amit, email: ' AMIT@example.com ' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ message: 'Email is already registered' });
    expect(await User.countDocuments()).toBe(1);
  });

  test('allows only one of two simultaneous registrations', async () => {
    const responses = await Promise.all([register(amit), register(amit)]);

    expect(responses.map((res) => res.status).sort()).toEqual([201, 409]);
  });

  test('reports every invalid field', async () => {
    const res = await register({ name: 'A', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      message: expect.any(String),
      errors: [
        { field: 'name', message: 'Name must be 2 to 50 characters' },
        { field: 'email', message: 'Enter a valid email' },
        { field: 'password', message: 'Password must be at least 8 characters' },
      ],
    });
  });

  test('accepts a 72 byte password and rejects a longer one', async () => {
    const tooLong = await register({ ...amit, password: 'a'.repeat(73) });
    const longest = await register({ ...amit, password: 'a'.repeat(72) });

    expect(tooLong.status).toBe(400);
    expect(longest.status).toBe(201);
  });

  test('rejects a request without a body', async () => {
    const res = await request(app).post('/api/auth/register');

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveLength(3);
  });
});

describe('GET /api/auth/me', () => {
  test('returns the current user', async () => {
    const { body } = await register(amit);
    const res = await getMe(body.token);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: body.user });
  });

  test('rejects a missing token', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: 'Please log in to continue' });
  });

  test('rejects a malformed token', async () => {
    expect((await getMe('not-a-token')).status).toBe(401);
  });

  test('rejects a token signed with another secret', async () => {
    const { body } = await register(amit);
    const forged = jwt.sign({ userId: body.user.id }, 'another-secret');

    expect((await getMe(forged)).status).toBe(401);
  });

  test('rejects an expired token', async () => {
    const { body } = await register(amit);
    const expired = jwt.sign({ userId: body.user.id }, process.env.JWT_SECRET, { expiresIn: -1 });

    expect((await getMe(expired)).status).toBe(401);
  });

  test('rejects a token whose user no longer exists', async () => {
    const { body } = await register(amit);
    await User.deleteMany({});

    expect((await getMe(body.token)).status).toBe(401);
  });
});

describe('POST /api/auth/login', () => {
  test('logs in and returns a token that works', async () => {
    await register(amit);
    const res = await login({ email: 'Amit@Example.com', password: amit.password });

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: expect.any(String), name: 'Amit', email: amit.email });
    expect((await getMe(res.body.token)).status).toBe(200);
  });

  test('gives the same answer for a wrong password and an unknown email', async () => {
    await register(amit);
    const wrongPassword = await login({ email: amit.email, password: 'wrong-password' });
    const unknownEmail = await login({ email: 'nobody@example.com', password: amit.password });

    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body).toEqual({ message: 'Invalid email or password' });
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  test('rejects an object sent as the email', async () => {
    const res = await login({ email: { $gt: '' }, password: amit.password });

    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([{ field: 'email', message: 'Email is required' }]);
  });

  // Keep this test last: it uses up the login attempts that the whole file shares.
  test('blocks further logins after too many failures', async () => {
    await register(amit);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await login({ email: amit.email, password: 'wrong-password' });
    }
    const res = await login(amit);

    expect(res.status).toBe(429);
    expect(res.body).toEqual({
      message: 'Too many login attempts. Please try again in 15 minutes',
    });
  });
});
