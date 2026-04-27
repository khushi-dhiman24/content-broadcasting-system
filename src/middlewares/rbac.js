'use strict';

const ApiError = require('../utils/ApiError');

// Strictly require one of the supplied roles.
// Use after `requireAuth`.
const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) {
    return next(ApiError.forbidden(`Requires role: ${roles.join(' or ')}`));
  }
  next();
};

module.exports = { requireRole };
