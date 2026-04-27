'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const contentService = require('../services/contentService');

const listPending = asyncHandler(async (req, res) => {
  const { subject, teacherId, page, limit } = req.query;
  const result = await contentService.list({
    status: 'PENDING',
    subject,
    teacherId,
    page,
    limit,
    scope: 'all',
    currentUser: req.user,
  });
  return ok(res, result);
});

const approve = asyncHandler(async (req, res) => {
  const updated = await contentService.approve(req.params.id, req.user);
  return ok(res, { content: updated });
});

const reject = asyncHandler(async (req, res) => {
  const updated = await contentService.reject(
    req.params.id,
    req.user,
    req.body.reason,
  );
  return ok(res, { content: updated });
});

module.exports = { listPending, approve, reject };
