'use strict';

const router = require('express').Router();
const analyticsController = require('../controllers/analyticsController');
const { requireAuth } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');

router.use(requireAuth, requireRole('PRINCIPAL'));

router.get('/overview', analyticsController.overview);
router.get('/subjects', analyticsController.subjects);
router.get('/teachers', analyticsController.teachers);

module.exports = router;
