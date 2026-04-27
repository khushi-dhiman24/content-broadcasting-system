'use strict';

// Scheduling / rotation engine.
//
// For each subject we treat the configured durations as a continuous loop:
//   total = Σ duration_i  (in seconds)
//   active_offset = unix_epoch_seconds mod total
// Walking the sorted items, the one whose [start_offset, start_offset+duration)
// contains active_offset is "currently live".
//
// Using the unix epoch as the anchor means every server agrees on the same
// active item for the same instant, with no per-request state, which is the
// behaviour the assignment describes. (The cycle starts deterministically.)
//
// We additionally enforce each item's own teacher-defined start_time/end_time
// before considering it for rotation.

const { prisma } = require('../config/db');
const cache = require('./cache');
const env = require('../config/env');
const { presentContent } = require('./contentService');

const isWithinWindow = (now, content) => {
  // If a window is missing on either side we treat it as "not scheduled".
  if (!content.startTime || !content.endTime) return false;
  return content.startTime <= now && now <= content.endTime;
};

// Pick the active item from a sorted list of {durationMinutes, ...} items.
const pickActive = (items, now) => {
  if (!items.length) return null;
  const totalSeconds = items.reduce(
    (s, it) => s + Math.max(1, it.durationMinutes) * 60,
    0,
  );
  if (totalSeconds <= 0) return items[0];

  const epochSec = Math.floor(now.getTime() / 1000);
  let offset = epochSec % totalSeconds;

  for (const it of items) {
    const dur = Math.max(1, it.durationMinutes) * 60;
    if (offset < dur) {
      return {
        item: it,
        secondsIntoItem: offset,
        secondsRemaining: dur - offset,
      };
    }
    offset -= dur;
  }
  return { item: items[items.length - 1], secondsIntoItem: 0, secondsRemaining: 0 };
};

// Sort key: rotation_order asc, then created_at asc.
const cmp = (a, b) => {
  if (a.rotationOrder !== b.rotationOrder) {
    return a.rotationOrder - b.rotationOrder;
  }
  return new Date(a.createdAt) - new Date(b.createdAt);
};

// Internal: run the engine for a `where` clause. Returns active items per subject.
const computeActive = async (where, now = new Date()) => {
  const schedules = await prisma.contentSchedule.findMany({
    where: {
      content: {
        status: 'APPROVED',
        ...where,
      },
    },
    include: {
      content: {
        include: { uploadedBy: true, approvedBy: true, schedules: true },
      },
    },
  });

  // Filter to items currently within their own teacher-defined window.
  const live = schedules.filter((s) => isWithinWindow(now, s.content));

  // Group by subject so each subject loops independently.
  const bySubject = new Map();
  for (const s of live) {
    const key = s.content.subject;
    if (!bySubject.has(key)) bySubject.set(key, []);
    bySubject.get(key).push(s);
  }

  const active = [];
  for (const [subject, list] of bySubject.entries()) {
    list.sort(cmp);
    const picked = pickActive(list, now);
    if (!picked) continue;
    active.push({
      subject,
      content: presentContent(picked.item.content),
      rotation: {
        order: picked.item.rotationOrder,
        durationMinutes: picked.item.durationMinutes,
        secondsIntoItem: picked.secondsIntoItem,
        secondsRemaining: picked.secondsRemaining,
        cycleSizeSeconds: list.reduce(
          (s, it) => s + Math.max(1, it.durationMinutes) * 60,
          0,
        ),
        positionInCycle: list.findIndex((it) => it.id === picked.item.id) + 1,
        cycleLength: list.length,
      },
    });
  }
  return active;
};

const liveForTeacher = async (teacherId) => {
  const tid = Number(teacherId);
  if (!Number.isInteger(tid) || tid <= 0) return [];

  const cacheKey = `broadcast:teacher:${tid}:live`;
  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  const result = await computeActive({ uploadedById: tid });

  // Short TTL keeps the API snappy under burst load while staying fresh enough
  // for rotation transitions (most durations are minutes).
  await cache.set(cacheKey, result, env.cache.ttlSeconds);
  return result;
};

const liveForSubject = async (subject) => {
  const key = String(subject || '').trim().toLowerCase();
  if (!key) return [];

  const cacheKey = `broadcast:subject:${key}:live`;
  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  const result = await computeActive({ subject: key });
  await cache.set(cacheKey, result, env.cache.ttlSeconds);
  return result;
};

module.exports = { liveForTeacher, liveForSubject, computeActive };
