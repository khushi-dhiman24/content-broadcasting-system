'use strict';

const rateLimit = require('express-rate-limit');
const env = require('../config/env');

// Public broadcast endpoint: protects against scraping/abuse.
const publicLimiter = rateLimit({
  windowMs: env.rateLimit.publicWindowMs,
  max: env.rateLimit.publicMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { message: 'Too many requests, slow down.' } },
});

// Auth endpoints: tighter to slow down credential stuffing.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { message: 'Too many auth attempts, try again later.' },
  },
});

module.exports = { publicLimiter, authLimiter };
