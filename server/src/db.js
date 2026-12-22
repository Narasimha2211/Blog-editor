import { MongoClient } from 'mongodb';
import { createMongoStore } from './stores/mongoStore.js';

/**
 * Connects to MongoDB and returns a ready store plus the client (to close it).
 * Reads MONGODB_URI and MONGODB_DB from the environment by default.
 */
export async function connectStore({
  uri = process.env.MONGODB_URI,
  dbName = process.env.MONGODB_DB || 'blog_editor',
} = {}) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set. Copy server/.env.example to server/.env and fill it in.');
  }
  const client = new MongoClient(uri);
  await client.connect();
  const store = createMongoStore(client.db(dbName));
  await store.init();
  return { client, store };
}
