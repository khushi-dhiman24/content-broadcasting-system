'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const contentService = require('../services/contentService');
const ApiError = require('../utils/ApiError');

const upload = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('File is required (field "file")');
  const created = await contentService.upload({
    teacher: req.user,
    file: req.file,
    title: req.body.title,
    description: req.body.description,
    subject: req.body.subject,
    startTime: req.body.startTime,
    endTime: req.body.endTime,
    rotationDurationMinutes: req.body.rotationDurationMinutes,
  });
  return ok(res, { content: created }, 201);
});

const listMine = asyncHandler(async (req, res) => {
  const { status, subject, page, limit } = req.query;
  const result = await contentService.list({
    status,
    subject,
    page,
    limit,
    scope: 'mine',
    currentUser: req.user,
  });
  return ok(res, result);
});

const listAll = asyncHandler(async (req, res) => {
  const { status, subject, teacherId, page, limit } = req.query;
  const result = await contentService.list({
    status,
    subject,
    teacherId,
    page,
    limit,
    scope: 'all',
    currentUser: req.user,
  });
  return ok(res, result);
});

const getOne = asyncHandler(async (req, res) => {
  const content = await contentService.getById(req.params.id, {
    currentUser: req.user,
  });
  return ok(res, { content });
});

const remove = asyncHandler(async (req, res) => {
  await contentService.remove(req.params.id, req.user);
  return ok(res, { deleted: true });
});

module.exports = { upload, listMine, listAll, getOne, remove };
