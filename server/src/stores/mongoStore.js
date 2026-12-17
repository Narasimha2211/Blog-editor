import { randomUUID } from 'crypto';

// Fields returned to clients. MongoDB's internal _id stays private, so the
// public id is a UUID and the API shape does not depend on the database.
const PROJECTION = { _id: 0 };

/**
 * Blog persistence backed by a MongoDB collection.
 * @param {import('mongodb').Db} db
 */
export function createMongoStore(db) {
  const blogs = db.collection('blogs');

  return {
    async init() {
      await blogs.createIndex({ id: 1 }, { unique: true });
      await blogs.createIndex({ status: 1, updated_at: -1 });
    },

    async list({ status } = {}) {
      const filter = status ? { status } : {};
      return blogs
        .find(filter, { projection: PROJECTION })
        .sort({ updated_at: -1 })
        .toArray();
    },

    async get(id) {
      return blogs.findOne({ id }, { projection: PROJECTION });
    },

    async create(fields) {
      const now = new Date().toISOString();
      const blog = {
        id: randomUUID(),
        title: fields.title ?? 'Untitled Blog',
        content: fields.content ?? '',
        tags: fields.tags ?? [],
        status: fields.status,
        created_at: now,
        updated_at: now,
      };
      await blogs.insertOne({ ...blog });
      return blog;
    },

    // Applies only the fields that were sent; returns null when the id is unknown.
    async update(id, fields) {
      return blogs.findOneAndUpdate(
        { id },
        { $set: { ...fields, updated_at: new Date().toISOString() } },
        { returnDocument: 'after', projection: PROJECTION },
      );
    },

    async remove(id) {
      const result = await blogs.deleteOne({ id });
      return result.deletedCount === 1;
    },
  };
}
