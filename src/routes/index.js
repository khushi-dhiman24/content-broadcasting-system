'use strict';

const router = require('express').Router();

router.use('/auth', require('./authRoutes'));
router.use('/content', require('./contentRoutes'));
router.use('/approvals', require('./approvalRoutes'));
router.use('/analytics', require('./analyticsRoutes'));

module.exports = router;
