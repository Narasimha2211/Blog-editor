import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectStore } from '../src/db.js';

// Integration tests: real Express routes against a real (in-memory) MongoDB.
let mongod;
let client;
let app;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  const connected = await connectStore({ uri: mongod.getUri(), dbName: 'test' });
  client = connected.client;
  app = createApp({ store: connected.store });
});

afterEach(async () => {
  await client.db('test').collection('blogs').deleteMany({});
});

afterAll(async () => {
  await client.close();
  await mongod.stop();
});

const draft = (body = {}) => request(app).post('/api/blogs/save-draft').send(body);

describe('health', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('creating blogs', () => {
  test('saves a new draft with defaults and timestamps', async () => {
    const res = await draft({ title: 'First', content: '<p>Hello</p>' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ title: 'First', content: '<p>Hello</p>', tags: [], status: 'draft' });
    expect(res.body.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body.created_at).toBe(res.body.updated_at);
    expect(res.body).not.toHaveProperty('_id');
  });

  test('defaults the title of an untitled draft', async () => {
    const res = await draft({ content: 'no title yet' });
    expect(res.body.title).toBe('Untitled Blog');
  });

  test('publishes a new blog directly', async () => {
    const res = await request(app).post('/api/blogs/publish').send({ title: 'Live', content: 'x' });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('published');
  });

  test('refuses to publish without a title', async () => {
    const res = await request(app).post('/api/blogs/publish').send({ title: '   ', content: 'x' });
    expect(res.status).toBe(400);
  });

  test('cannot set status or id from the request body', async () => {
    const res = await draft({ title: 'x', status: 'published', id: 'chosen-id' });
    expect(res.body.status).toBe('draft');
    expect(res.body.id).not.toBe('chosen-id');
  });

  test('rejects invalid data with 400 and the reasons', async () => {
    const res = await draft({ title: 5, tags: 'react' });
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual(['title must be a string', 'tags must be an array of strings']);
  });

  test('rejects malformed JSON with 400', async () => {
    const res = await request(app)
      .post('/api/blogs/save-draft')
      .set('Content-Type', 'application/json')
      .send('{"title": ');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Malformed JSON body');
  });
});

describe('reading blogs', () => {
  test('lists all blogs, most recently updated first', async () => {
    const a = (await draft({ title: 'A' })).body;
    await draft({ title: 'B' });
    await request(app).post(`/api/blogs/${a.id}/save-draft`).send({ content: 'edited' });

    const res = await request(app).get('/api/blogs');
    expect(res.status).toBe(200);
    expect(res.body.map((b) => b.title)).toEqual(['A', 'B']);
  });

  test('filters by status', async () => {
    await draft({ title: 'D' });
    await request(app).post('/api/blogs/publish').send({ title: 'P' });

    const res = await request(app).get('/api/blogs?status=published');
    expect(res.body.map((b) => b.title)).toEqual(['P']);
  });

  test('rejects an unknown status filter', async () => {
    const res = await request(app).get('/api/blogs?status=archived');
    expect(res.status).toBe(400);
  });

  test('gets one blog by id', async () => {
    const created = (await draft({ title: 'One' })).body;
    const res = await request(app).get(`/api/blogs/${created.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(created);
  });

  test('returns 404 for an unknown id', async () => {
    const res = await request(app).get('/api/blogs/does-not-exist');
    expect(res.status).toBe(404);
  });
});

describe('updating blogs', () => {
  test('auto-save updates only the fields sent and bumps updated_at', async () => {
    const created = (await draft({ title: 'Keep me', content: 'old', tags: ['a'] })).body;
    await new Promise((r) => setTimeout(r, 5));

    const res = await request(app).post(`/api/blogs/${created.id}/save-draft`).send({ content: 'new' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'Keep me', content: 'new', tags: ['a'], status: 'draft' });
    expect(res.body.created_at).toBe(created.created_at);
    expect(res.body.updated_at > created.updated_at).toBe(true);
  });

  test('publishes an existing draft', async () => {
    const created = (await draft({ title: 'Ready' })).body;
    const res = await request(app).post(`/api/blogs/${created.id}/publish`).send({});
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('published');
  });

  test('saving a published blog as a draft unpublishes it', async () => {
    const created = (await request(app).post('/api/blogs/publish').send({ title: 'Live' })).body;
    const res = await request(app).post(`/api/blogs/${created.id}/save-draft`).send({});
    expect(res.body.status).toBe('draft');
  });

  test('returns 404 when updating or publishing an unknown id', async () => {
    expect((await request(app).post('/api/blogs/nope/save-draft').send({})).status).toBe(404);
    expect((await request(app).post('/api/blogs/nope/publish').send({ title: 'x' })).status).toBe(404);
  });
});

describe('deleting blogs', () => {
  test('deletes a blog, then it is gone', async () => {
    const created = (await draft({ title: 'Bye' })).body;

    const res = await request(app).delete(`/api/blogs/${created.id}`);
    expect(res.status).toBe(204);
    expect((await request(app).get(`/api/blogs/${created.id}`)).status).toBe(404);
  });

  test('returns 404 when deleting an unknown id', async () => {
    const res = await request(app).delete('/api/blogs/nope');
    expect(res.status).toBe(404);
  });
});

test('unknown API routes return JSON 404', async () => {
  const res = await request(app).get('/api/unknown');
  expect(res.status).toBe(404);
  expect(res.body).toEqual({ message: 'Not found' });
});
