'use strict';

const router = require('express').Router();
const broadcastController = require('../controllers/broadcastController');
const { publicLimiter } = require('../middlewares/rateLimit');

// Public endpoints — no auth.
// More specific route must be registered before the generic teacher route.
router.get(
  '/live/by-subject/:subject',
  publicLimiter,
  broadcastController.liveBySubject,
);
router.get('/live/:teacherId', publicLimiter, broadcastController.liveByTeacher);

module.exports = router;
