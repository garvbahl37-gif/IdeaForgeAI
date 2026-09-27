import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import { after, before, beforeEach, describe, test } from 'node:test';

// Configure before the app modules read process.env.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgres://localhost:5432/ideaforge_test';
process.env.JWT_SECRET = 'test-secret';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/evaluation.json', import.meta.url)));
let mlUp = true;
const stub = http.createServer((req, res) => {
  if (!mlUp) return req.socket.destroy();
  const send = (code, body) => res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  if (req.url === '/health') return send(200, { status: 'ok' });
  if (req.url === '/corpus/map') return send(200, { points: fixture.similar.map(({ id, title, source, year, x, y }) => ({ id, title, source, year, x, y })) });
  if (req.url === '/search') return send(200, { query_point: fixture.query_point, neighbors: fixture.similar });
  if (req.url === '/evaluate') return send(200, fixture);
  send(404, { detail: 'not found' });
});
await new Promise((r) => stub.listen(0, '127.0.0.1', r));
process.env.ML_URL = `http://127.0.0.1:${stub.address().port}`;

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { migrate, pool } = await import('../src/db/pool.js');
const app = createApp();

const IDEA = {
  title: 'Tractor share',
  description: 'A marketplace where small farmers rent idle tractors to neighbours by the hour.',
  category: 'startup',
};

async function signup(email = 'asha@example.com') {
  const res = await request(app).post('/api/auth/signup').send({ name: 'Asha', email, password: 'correct-horse' });
  assert.equal(res.status, 201, res.text);
  return res.body.token;
}

before(migrate);
beforeEach(async () => {
  mlUp = true;
  await pool.query('TRUNCATE ideas, users CASCADE');
});
after(async () => {
  await pool.end();
  stub.close();
});

describe('auth', () => {
  test('signup, login and me', async () => {
    const token = await signup();
    const login = await request(app).post('/api/auth/login').send({ email: 'ASHA@example.com', password: 'correct-horse' });
    assert.equal(login.status, 200);
    assert.ok(login.body.token);
    assert.equal(login.body.user.password_hash, undefined);
    const me = await request(app).get('/api/auth/me').set('authorization', `Bearer ${token}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, 'asha@example.com');
  });

  test('duplicate email is a 409', async () => {
    await signup();
    const res = await request(app).post('/api/auth/signup').send({ name: 'A', email: 'Asha@example.com', password: 'another-pass' });
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'An account with this email already exists.');
  });

  test('wrong password is a 401', async () => {
    await signup();
    const res = await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'nope-nope' });
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'Email or password is incorrect.');
  });

  test('short password is a readable 400', async () => {
    const res = await request(app).post('/api/auth/signup').send({ name: 'A', email: 'a@b.co', password: 'short' });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /at least 8 characters/);
  });

  test('protected routes need a token', async () => {
    const res = await request(app).get('/api/ideas');
    assert.equal(res.status, 401);
  });
});

describe('ideas', () => {
  test('create, list, get and delete', async () => {
    const token = await signup();
    const auth = { authorization: `Bearer ${token}` };
    const created = await request(app).post('/api/ideas').set(auth).send(IDEA);
    assert.equal(created.status, 201, created.text);
    assert.equal(typeof created.body.innovation_score, 'number');
    assert.equal(created.body.innovation_score, fixture.innovation_score);
    assert.equal(created.body.evaluation.insights.headline, fixture.insights.headline);

    const list = await request(app).get('/api/ideas').set(auth);
    assert.equal(list.body.ideas.length, 1);
    assert.equal(list.body.ideas[0].evaluation, undefined);
    assert.equal(typeof list.body.ideas[0].originality, 'number');

    const one = await request(app).get(`/api/ideas/${created.body.id}`).set(auth);
    assert.equal(one.status, 200);
    assert.equal(one.body.description, IDEA.description);

    assert.equal((await request(app).delete(`/api/ideas/${created.body.id}`).set(auth)).status, 204);
    assert.equal((await request(app).get(`/api/ideas/${created.body.id}`).set(auth)).status, 404);
  });

  test("another user's idea is a 404", async () => {
    const a = await signup('a@example.com');
    const b = await signup('b@example.com');
    const created = await request(app).post('/api/ideas').set('authorization', `Bearer ${a}`).send(IDEA);
    const res = await request(app).get(`/api/ideas/${created.body.id}`).set('authorization', `Bearer ${b}`);
    assert.equal(res.status, 404);
    const del = await request(app).delete(`/api/ideas/${created.body.id}`).set('authorization', `Bearer ${b}`);
    assert.equal(del.status, 404);
  });

  test('validation errors are 400', async () => {
    const token = await signup();
    const res = await request(app).post('/api/ideas').set('authorization', `Bearer ${token}`).send({ ...IDEA, description: 'too short' });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /at least 20 characters/);
  });

  test('ML down is a 503 with instructions', async () => {
    const token = await signup();
    mlUp = false;
    const res = await request(app).post('/api/ideas').set('authorization', `Bearer ${token}`).send(IDEA);
    assert.equal(res.status, 503);
    assert.match(res.body.error, /ml\/run\.sh/);
  });
});

describe('public', () => {
  test('health reports both dependencies', async () => {
    const res = await request(app).get('/api/health');
    assert.deepEqual(res.body, { status: 'ok', ml: 'up', db: 'up' });
  });

  test('map and search proxy the ML service', async () => {
    const map = await request(app).get('/api/map');
    assert.equal(map.status, 200);
    assert.ok(map.body.points.length > 0);
    const search = await request(app).post('/api/search').send({ text: 'rent farm equipment between neighbours' });
    assert.equal(search.status, 200);
    assert.equal(search.body.neighbors.length, fixture.similar.length);
  });
});
