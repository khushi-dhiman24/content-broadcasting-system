'use strict';

// Storage abstraction.
// Selection priority (auto-detected from env): S3 > Supabase Storage > Local.
// If a remote provider is configured but the SDK fails to load, we transparently
// fall back to local storage so the app keeps working.

const env = require('../../config/env');
const logger = require('../../utils/logger');
const localStorage = require('./localStorage');

let activeDriver = localStorage;

if (env.storage.driver === 's3') {
  try {
    activeDriver = require('./s3Storage');
    logger.info('storage: using S3', { bucket: env.storage.s3.bucket });
  } catch (e) {
    logger.warn('storage: S3 driver failed to initialize, falling back to local', {
      err: e.message,
    });
    activeDriver = localStorage;
  }
} else if (env.storage.driver === 'supabase') {
  try {
    activeDriver = require('./supabaseStorage');
    logger.info('storage: using Supabase Storage', {
      bucket: env.storage.supabase.bucket,
    });
  } catch (e) {
    logger.warn(
      'storage: Supabase Storage driver failed to initialize, falling back to local',
      { err: e.message },
    );
    activeDriver = localStorage;
  }
} else {
  logger.info('storage: using local filesystem', { dir: env.storage.localDir });
}

module.exports = {
  driver: activeDriver.driver,
  upload: (...args) => activeDriver.upload(...args),
  remove: (...args) => activeDriver.remove(...args),
  // local-only helpers
  resolvePath: (key) =>
    activeDriver.resolvePath ? activeDriver.resolvePath(key) : null,
  exists: (key) => (activeDriver.exists ? activeDriver.exists(key) : false),
  isLocal: activeDriver.driver === 'local',
};
