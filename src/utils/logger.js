'use strict';

// Tiny structured logger to avoid pulling in winston/pino for an assignment.
// Swap with pino in production if needed.

const levels = { error: 0, warn: 1, info: 2, debug: 3 };
const current = levels[(process.env.LOG_LEVEL || 'info').toLowerCase()] ?? 2;

const log = (level, msg, meta) => {
  if ((levels[level] ?? 2) > current) return;
  const line = {
    t: new Date().toISOString(),
    level,
    msg,
    ...(meta ? { meta } : {}),
  };
  // eslint-disable-next-line no-console
  console[level === 'debug' ? 'log' : level](JSON.stringify(line));
};

module.exports = {
  error: (msg, meta) => log('error', msg, meta),
  warn: (msg, meta) => log('warn', msg, meta),
  info: (msg, meta) => log('info', msg, meta),
  debug: (msg, meta) => log('debug', msg, meta),
};
