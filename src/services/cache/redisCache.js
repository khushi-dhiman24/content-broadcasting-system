'use strict';

const Redis = require('ioredis');
const env = require('../../config/env');
const logger = require('../../utils/logger');

const client = new Redis(env.cache.redisUrl, {
  lazyConnect: true,
  maxRetriesPerRequest: 2,
});

let connected = false;

client.on('connect', () => {
  connected = true;
  logger.info('cache: redis connected');
});
client.on('error', (e) => {
  logger.warn('cache: redis error', { err: e.message });
});
client.on('end', () => {
  connected = false;
});

(async () => {
  try {
    await client.connect();
  } catch (e) {
    logger.warn('cache: redis initial connect failed', { err: e.message });
  }
})();

const safe = async (fn, fallback) => {
  if (!connected) return fallback;
  try {
    return await fn();
  } catch (e) {
    logger.warn('cache: redis op failed', { err: e.message });
    return fallback;
  }
};

const redisCache = {
  driver: 'redis',

  async get(key) {
    const raw = await safe(() => client.get(key), null);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  async set(key, value, ttlSeconds) {
    const payload = JSON.stringify(value);
    await safe(
      () =>
        ttlSeconds
          ? client.set(key, payload, 'EX', ttlSeconds)
          : client.set(key, payload),
      null,
    );
  },

  async del(key) {
    await safe(() => client.del(key), null);
  },

  async delByPrefix(prefix) {
    if (!connected) return;
    try {
      const stream = client.scanStream({ match: `${prefix}*`, count: 100 });
      const pipeline = client.pipeline();
      for await (const keys of stream) {
        if (keys.length) keys.forEach((k) => pipeline.del(k));
      }
      await pipeline.exec();
    } catch (e) {
      logger.warn('cache: redis delByPrefix failed', { err: e.message });
    }
  },

  async flushAll() {
    await safe(() => client.flushdb(), null);
  },
};

module.exports = redisCache;
