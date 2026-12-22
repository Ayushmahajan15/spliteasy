const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/models/User');

// These requests fail before reaching the database, so no test database is needed.

const login = () => request(app).post('/api/auth/login');

afterEach(() => jest.restoreAllMocks());

describe('bad requests', () => {
  test('returns 413 for a body over 100 KB', async () => {
    const res = await login().send({ email: 'a'.repeat(101 * 1024) });

    expect(res.status).toBe(413);
    expect(res.body).toEqual({ message: 'Request body is too large' });
  });

  test('returns 400 for a broken URL', async () => {
    const res = await request(app).get('/api/groups/%ZZ/expenses');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'The request URL or body is not valid' });
  });

  test('returns 415 for a body that is not UTF-8', async () => {
    const res = await login().set('Content-Type', 'application/json; charset=latin1').send('{}');

    expect(res.status).toBe(415);
    expect(res.body).toEqual({ message: 'Request body must be JSON in UTF-8' });
  });

  test('returns 400 for broken JSON', async () => {
    const res = await login().set('Content-Type', 'application/json').send('{"email":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'Request body is not valid JSON' });
  });
});

describe('server errors', () => {
  // The second case is an error that carries its own 5xx status.
  test.each([undefined, 503])('returns 500 without details (error status %s)', async (status) => {
    const error = Object.assign(new Error('secret database detail'), { status });
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(User, 'findOne').mockImplementation(() => {
      throw error;
    });

    const res = await login().send({ email: 'amit@example.com', password: 'secret123' });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: 'Something went wrong' });
    expect(log).toHaveBeenCalledWith(error);
  });
});
