'use strict';

// Simple TTL-based in-memory cache.
// Adequate fallback when REDIS_URL is not provided.

const store = new Map(); // key -> { value, expiresAt }

const now = () => Date.now();

const memoryCache = {
  driver: 'memory',

  async get(key) {
    const e = store.get(key);
    if (!e) return null;
    if (e.expiresAt && e.expiresAt < now()) {
      store.delete(key);
      return null;
    }
    return e.value;
  },

  async set(key, value, ttlSeconds) {
    const expiresAt = ttlSeconds ? now() + ttlSeconds * 1000 : 0;
    store.set(key, { value, expiresAt });
  },

  async del(key) {
    store.delete(key);
  },

  async delByPrefix(prefix) {
    for (const k of store.keys()) {
      if (k.startsWith(prefix)) store.delete(k);
    }
  },

  async flushAll() {
    store.clear();
  },
};

module.exports = memoryCache;
