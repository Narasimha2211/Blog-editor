import serverless from 'serverless-http';
import { createApp } from './src/app.js';
import { connectStore } from './src/db.js';

// AWS Lambda entry point. The MongoDB connection is created once per
// container and reused across invocations instead of reconnecting each time.
let handlerPromise;

const getHandler = async () => {
  const { store } = await connectStore();
  const app = createApp({ store, corsOrigin: process.env.CORS_ORIGIN || '*' });
  return serverless(app);
};

export const handler = async (event, context) => {
  handlerPromise ??= getHandler().catch((err) => {
    handlerPromise = undefined; // retry the connection on the next invocation
    throw err;
  });
  const run = await handlerPromise;
  return run(event, context);
};
