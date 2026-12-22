// Set before app.js is loaded. The tests never read server/.env.
process.env.JWT_SECRET = 'test-secret-used-only-by-automated-tests';

const request = require('supertest');
const app = require('../../src/app');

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

const del = (user, path) =>
  request(app).delete(path).set('Authorization', `Bearer ${user.token}`);

async function createGroup(user, name = 'Goa trip') {
  const res = await post(user, '/api/groups', { name });
  return res.body.group;
}

const addMember = (user, groupId, email) =>
  post(user, `/api/groups/${groupId}/members`, { email });

module.exports = { registerUser, get, post, del, createGroup, addMember };
