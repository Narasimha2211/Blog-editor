import { createApp } from './src/app.js';
import { connectStore } from './src/db.js';

const PORT = process.env.PORT || 3001;

const { client, store } = await connectStore();
const app = createApp({ store, corsOrigin: process.env.CORS_ORIGIN || '*' });

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

const shutdown = () => {
  server.close(() => client.close().then(() => process.exit(0)));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
