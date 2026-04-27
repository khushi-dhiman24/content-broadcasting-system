'use strict';

const router = require('express').Router();
const approvalController = require('../controllers/approvalController');
const validate = require('../middlewares/validate');
const { requireAuth } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const {
  listQuerySchema,
  idParamSchema,
  rejectSchema,
} = require('../validators/contentValidators');

router.use(requireAuth, requireRole('PRINCIPAL'));

router.get('/pending', validate(listQuerySchema, 'query'), approvalController.listPending);

router.post(
  '/:id/approve',
  validate(idParamSchema, 'params'),
  approvalController.approve,
);

router.post(
  '/:id/reject',
  validate(idParamSchema, 'params'),
  validate(rejectSchema),
  approvalController.reject,
);

module.exports = router;
