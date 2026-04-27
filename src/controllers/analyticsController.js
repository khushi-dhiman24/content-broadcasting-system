'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const analyticsService = require('../services/analyticsService');

const overview = asyncHandler(async (_req, res) => {
  const data = await analyticsService.overview();
  return ok(res, data);
});

const subjects = asyncHandler(async (_req, res) => {
  const data = await analyticsService.subjectStats();
  return ok(res, data);
});

const teachers = asyncHandler(async (_req, res) => {
  const data = await analyticsService.teacherStats();
  return ok(res, data);
});

module.exports = { overview, subjects, teachers };
