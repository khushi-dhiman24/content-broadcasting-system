'use strict';

const app = require('./app');
const env = require('./config/env');
const logger = require('./utils/logger');
const { disconnectPrisma } = require('./config/db');

const server = app.listen(env.port, () => {
  logger.info(`Content Broadcasting System listening on :${env.port}`, {
    env: env.nodeEnv,
    storage: require('./services/storage').driver,
    cache: require('./services/cache').driver,
  });
});

const shutdown = (signal) => async () => {
  logger.info(`${signal} received, shutting down...`);
  server.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on('SIGINT', shutdown('SIGINT'));
process.on('SIGTERM', shutdown('SIGTERM'));

process.on('unhandledRejection', (err) => {
  logger.error('unhandledRejection', { msg: err && err.message });
});
process.on('uncaughtException', (err) => {
  logger.error('uncaughtException', { msg: err && err.message });
});
