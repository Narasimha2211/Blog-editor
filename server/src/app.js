import express from 'express';
import cors from 'cors';
import { validateBlogInput, STATUSES } from './validation.js';

// Wraps async route handlers so rejected promises reach the error handler.
const route = (handler) => (req, res, next) => handler(req, res, next).catch(next);

/**
 * Builds the Express app. The store is injected so tests can run the real
 * routes against an in-memory MongoDB.
 */
export function createApp({ store, corsOrigin = '*' }) {
  const app = express();

  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '1mb' }));

  const checkBody = (req, res) => {
    const { value, errors } = validateBlogInput(req.body);
    if (errors.length) {
      res.status(400).json({ message: 'Invalid blog data', errors });
      return null;
    }
    return value;
  };

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/blogs', route(async (req, res) => {
    const { status } = req.query;
    if (status !== undefined && !STATUSES.includes(status)) {
      return res.status(400).json({ message: `status must be one of: ${STATUSES.join(', ')}` });
    }
    res.json(await store.list({ status }));
  }));

  app.get('/api/blogs/:id', route(async (req, res) => {
    const blog = await store.get(req.params.id);
    if (!blog) return res.status(404).json({ message: 'Blog not found' });
    res.json(blog);
  }));

  // Create a new blog with the given status.
  const createWithStatus = (status) => route(async (req, res) => {
    const fields = checkBody(req, res);
    if (!fields) return;
    if (status === 'published' && !fields.title) {
      return res.status(400).json({ message: 'A title is required to publish' });
    }
    res.status(201).json(await store.create({ ...fields, status }));
  });

  // Update an existing blog and set its status.
  const updateWithStatus = (status) => route(async (req, res) => {
    const fields = checkBody(req, res);
    if (!fields) return;
    if (status === 'published') {
      const existing = await store.get(req.params.id);
      if (!existing) return res.status(404).json({ message: 'Blog not found' });
      if (!(fields.title ?? existing.title)) {
        return res.status(400).json({ message: 'A title is required to publish' });
      }
    }
    const blog = await store.update(req.params.id, { ...fields, status });
    if (!blog) return res.status(404).json({ message: 'Blog not found' });
    res.json(blog);
  });

  app.post('/api/blogs/save-draft', createWithStatus('draft'));
  app.post('/api/blogs/publish', createWithStatus('published'));
  app.post('/api/blogs/:id/save-draft', updateWithStatus('draft'));
  app.post('/api/blogs/:id/publish', updateWithStatus('published'));

  app.delete('/api/blogs/:id', route(async (req, res) => {
    const deleted = await store.remove(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Blog not found' });
    res.status(204).end();
  }));

  app.use('/api', (req, res) => {
    res.status(404).json({ message: 'Not found' });
  });

  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'Malformed JSON body' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ message: 'Request body too large' });
    }
    console.error(err);
    res.status(500).json({ message: 'Internal server error' });
  });

  return app;
}
