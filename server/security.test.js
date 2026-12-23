const test = require('node:test');
const assert = require('node:assert/strict');

// Runs without MongoDB: model calls are replaced with stubs.
const Project = require('./src/models/Project');
const Achievement = require('./src/models/Achievement');
const app = require('./src/app');

const chain = { sort() { return this; }, skip() { return this; }, limit() { return this; }, then: (ok) => ok([]) };
for (const Model of [Project, Achievement]) {
  Model.countDocuments = async () => 0;
  Model.find = () => chain;
}

let server;
let base;
test.before(() => new Promise((done) => {
  server = app.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; done(); });
}));
test.after(() => server.close());

test('special characters in filters do not break the query', async () => {
  for (const path of ['projects?category=(', 'projects?status=[', 'projects?technology=*', 'projects?search=(', 'achievements?category=(', 'achievements?search=[']) {
    const res = await fetch(`${base}/api/v1/${path}`);
    assert.equal(res.status, 200, path);
  }
});

test('only real localhost origins are allowed', async () => {
  const allowed = async (origin) => (await fetch(`${base}/api/health`, { headers: { origin } })).headers.get('access-control-allow-origin');
  assert.equal(await allowed('http://localhost:5500'), 'http://localhost:5500');
  assert.equal(await allowed('http://localhost.example.com'), null);
  assert.equal(await allowed('http://127.0.0.1.example.com'), null);
});

test('production refuses to run without JWT_SECRET', () => {
  const jwtSecret = require('./src/config/jwtSecret');
  const saved = { ...process.env };
  delete process.env.JWT_SECRET;
  process.env.NODE_ENV = 'production';
  assert.throws(jwtSecret);
  Object.assign(process.env, saved);
});
