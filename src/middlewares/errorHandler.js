'use strict';

const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { fail } = require('../utils/response');

// 404 fallback for unknown routes.
const notFound = (req, _res, next) =>
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));

// Centralised error handler. Translates Prisma/JWT errors into clean responses.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  if (err instanceof ApiError) {
    return fail(res, err.statusCode, err.message, err.details);
  }

  // Prisma known errors
  if (err && err.code && typeof err.code === 'string' && err.code.startsWith('P')) {
    if (err.code === 'P2002') {
      return fail(res, 409, 'A record with this value already exists', err.meta);
    }
    if (err.code === 'P2025') {
      return fail(res, 404, 'Record not found', err.meta);
    }
  }

  if (err && err.type === 'entity.too.large') {
    return fail(res, 413, 'Payload too large');
  }

  logger.error('unhandled error', {
    msg: err && err.message,
    stack: err && err.stack,
    path: req.originalUrl,
  });

  return fail(
    res,
    500,
    process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err && err.message
        ? err.message
        : 'Internal server error',
  );
};

module.exports = { notFound, errorHandler };
