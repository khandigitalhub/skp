import { createApp } from './app.js';
import { bootstrap } from './services/bootstrap.js';
import { config } from './config.js';
import { startPersistence, stopPersistence, persistenceStatus } from './services/persistence.js';

bootstrap();
startPersistence();
console.log('[skp] storage:', JSON.stringify(persistenceStatus()));

const app = createApp();
const server = app.listen(config.port, '0.0.0.0', () => {
  console.log(`[skp] listening on http://0.0.0.0:${config.port} (${config.isProduction ? 'production' : 'development'})`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log(`[skp] ${signal} received, shutting down`);
    // Save the final snapshot before the container disappears.
    stopPersistence()
      .catch(() => {})
      .finally(() => {
        server.close(() => process.exit(0));
        setTimeout(() => process.exit(0), 5000).unref();
      });
  });
}
