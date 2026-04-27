'use strict';

const router = require('express').Router();
const contentController = require('../controllers/contentController');
const validate = require('../middlewares/validate');
const { requireAuth } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');
const upload = require('../middlewares/upload');
const {
  uploadSchema,
  listQuerySchema,
  idParamSchema,
} = require('../validators/contentValidators');

// All endpoints require authentication.
router.use(requireAuth);

// ─── Teacher endpoints ───────────────────────────────────────────────
router.post(
  '/upload',
  requireRole('TEACHER'),
  upload.single('file'),
  validate(uploadSchema),
  contentController.upload,
);

router.get(
  '/mine',
  requireRole('TEACHER'),
  validate(listQuerySchema, 'query'),
  contentController.listMine,
);

// ─── Shared ──────────────────────────────────────────────────────────
router.get(
  '/',
  requireRole('PRINCIPAL'),
  validate(listQuerySchema, 'query'),
  contentController.listAll,
);

router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  contentController.getOne,
);

router.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  contentController.remove,
);

module.exports = router;
