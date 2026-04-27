'use strict';

class ApiError extends Error {
  constructor(statusCode, message, { details, code } = {}) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
    this.code = code;
    this.isOperational = true;
  }

  static badRequest(message, details) {
    return new ApiError(400, message || 'Bad request', { details, code: 'BAD_REQUEST' });
  }
  static unauthorized(message) {
    return new ApiError(401, message || 'Unauthorized', { code: 'UNAUTHORIZED' });
  }
  static forbidden(message) {
    return new ApiError(403, message || 'Forbidden', { code: 'FORBIDDEN' });
  }
  static notFound(message) {
    return new ApiError(404, message || 'Resource not found', { code: 'NOT_FOUND' });
  }
  static conflict(message) {
    return new ApiError(409, message || 'Conflict', { code: 'CONFLICT' });
  }
  static unprocessable(message, details) {
    return new ApiError(422, message || 'Unprocessable entity', {
      details,
      code: 'UNPROCESSABLE',
    });
  }
  static tooLarge(message) {
    return new ApiError(413, message || 'Payload too large', { code: 'TOO_LARGE' });
  }
}

module.exports = ApiError;
