'use strict';

// Cache abstraction.
// If REDIS_URL is set we try Redis; otherwise we use a simple TTL'd in-memory map.
// Redis failures at runtime degrade gracefully (treated as cache misses).

const env = require('../../config/env');
const logger = require('../../utils/logger');
const memoryCache = require('./memoryCache');

let driver = memoryCache;

if (env.cache.driver === 'redis') {
  try {
    driver = require('./redisCache');
    logger.info('cache: using Redis');
  } catch (e) {
    logger.warn('cache: Redis driver failed to load, falling back to memory', {
      err: e.message,
    });
    driver = memoryCache;
  }
} else {
  logger.info('cache: using in-memory fallback');
}

module.exports = {
  get driver() {
    return driver.driver;
  },
  get: (...args) => driver.get(...args),
  set: (...args) => driver.set(...args),
  del: (...args) => driver.del(...args),
  delByPrefix: (...args) => driver.delByPrefix(...args),
  flushAll: (...args) => driver.flushAll(...args),
};
