'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const scheduling = require('../services/schedulingService');

// Public endpoint. Returns currently-active content for a teacher.
// Per-spec edge cases:
//   - No approved content   → empty `content` + "No content available" message
//   - Approved but unscheduled or out of window → empty `content` + same message
//   - Invalid teacher id → empty `content` + same message (no error response)
const liveByTeacher = asyncHandler(async (req, res) => {
  const teacherId = req.params.teacherId;
  const numeric = Number(String(teacherId).replace(/^teacher-/, ''));

  const active = await scheduling.liveForTeacher(numeric);

  if (!active.length) {
    return ok(res, {
      message: 'No content available',
      teacherId: numeric,
      content: [],
      generatedAt: new Date().toISOString(),
    });
  }

  return ok(res, {
    teacherId: numeric,
    content: active,
    generatedAt: new Date().toISOString(),
  });
});

const liveBySubject = asyncHandler(async (req, res) => {
  const subject = req.params.subject;
  const active = await scheduling.liveForSubject(subject);

  if (!active.length) {
    return ok(res, {
      message: 'No content available',
      subject,
      content: [],
      generatedAt: new Date().toISOString(),
    });
  }

  return ok(res, {
    subject,
    content: active,
    generatedAt: new Date().toISOString(),
  });
});

module.exports = { liveByTeacher, liveBySubject };
