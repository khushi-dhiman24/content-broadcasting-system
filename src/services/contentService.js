'use strict';

const { prisma } = require('../config/db');
const ApiError = require('../utils/ApiError');
const storage = require('./storage');
const cache = require('./cache');
const env = require('../config/env');

const normalizeSubject = (subject) => String(subject).trim().toLowerCase();

const ensureSlot = async (tx, subject) => {
  const key = normalizeSubject(subject);
  const existing = await tx.contentSlot.findUnique({ where: { subject: key } });
  if (existing) return existing;
  return tx.contentSlot.create({ data: { subject: key } });
};

// Invalidate any cached broadcast results for the given uploader.
const invalidateBroadcastCache = async (teacherId) => {
  await cache.delByPrefix(`broadcast:teacher:${teacherId}:`);
  await cache.delByPrefix('broadcast:subject:');
};

const buildPublicUrl = (content, req) => {
  if (content.fileUrl && /^https?:\/\//i.test(content.fileUrl)) return content.fileUrl;
  if (content.fileUrl && content.fileUrl.startsWith('/')) {
    const base = (req && `${req.protocol}://${req.get('host')}`) || env.appBaseUrl;
    return `${base}${content.fileUrl}`;
  }
  return content.fileUrl || null;
};

const presentContent = (content, req) => ({
  id: content.id,
  title: content.title,
  description: content.description,
  subject: content.subject,
  fileUrl: buildPublicUrl(content, req),
  filePath: content.filePath,
  fileType: content.fileType,
  fileSize: content.fileSize,
  storageProvider: content.storageProvider,
  status: content.status,
  rejectionReason: content.rejectionReason,
  startTime: content.startTime,
  endTime: content.endTime,
  rotationDurationMinutes:
    content.schedules && content.schedules[0]
      ? content.schedules[0].durationMinutes
      : null,
  uploadedBy: content.uploadedBy
    ? {
        id: content.uploadedBy.id,
        name: content.uploadedBy.name,
        email: content.uploadedBy.email,
      }
    : { id: content.uploadedById },
  approvedBy: content.approvedBy
    ? { id: content.approvedBy.id, name: content.approvedBy.name }
    : null,
  approvedAt: content.approvedAt,
  createdAt: content.createdAt,
});

const upload = async ({
  teacher,
  file,
  title,
  description,
  subject,
  startTime,
  endTime,
  rotationDurationMinutes,
}) => {
  if (!file) throw ApiError.badRequest('File is required');

  // Persist the file to whichever storage backend is active.
  const stored = await storage.upload({
    buffer: file.buffer,
    originalName: file.originalname,
    mimeType: file.mimetype,
  });

  // Wrap DB writes so the slot + content + schedule are atomic.
  try {
    const created = await prisma.$transaction(async (tx) => {
      const slot = await ensureSlot(tx, subject);

      const content = await tx.content.create({
        data: {
          title,
          description: description || null,
          subject: normalizeSubject(subject),
          filePath: stored.path,
          fileUrl: stored.url,
          fileType: stored.mimeType,
          fileSize: stored.size,
          storageProvider: stored.provider,
          uploadedById: teacher.id,
          status: 'PENDING',
          startTime: startTime ? new Date(startTime) : null,
          endTime: endTime ? new Date(endTime) : null,
        },
      });

      // rotation_order is dense per slot.
      const last = await tx.contentSchedule.findFirst({
        where: { slotId: slot.id },
        orderBy: { rotationOrder: 'desc' },
      });

      await tx.contentSchedule.create({
        data: {
          contentId: content.id,
          slotId: slot.id,
          rotationOrder: (last?.rotationOrder ?? 0) + 1,
          durationMinutes: rotationDurationMinutes || 5,
        },
      });

      return content.id;
    });

    const full = await prisma.content.findUnique({
      where: { id: created },
      include: { uploadedBy: true, approvedBy: true, schedules: true },
    });

    await invalidateBroadcastCache(teacher.id);
    return presentContent(full);
  } catch (e) {
    // If the DB write fails, delete the orphaned object.
    await storage.remove(stored.key).catch(() => {});
    throw e;
  }
};

// Filters: status, subject, teacherId; pagination via page/limit.
const list = async ({
  status,
  subject,
  teacherId,
  page = 1,
  limit = 20,
  scope = 'all', // 'all' | 'mine'
  currentUser,
}) => {
  const where = {};
  if (status) where.status = status;
  if (subject) where.subject = normalizeSubject(subject);
  if (teacherId) where.uploadedById = Number(teacherId);
  if (scope === 'mine' && currentUser) where.uploadedById = currentUser.id;

  const [items, total] = await Promise.all([
    prisma.content.findMany({
      where,
      include: { uploadedBy: true, approvedBy: true, schedules: true },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.content.count({ where }),
  ]);

  return {
    items: items.map((c) => presentContent(c)),
    pagination: {
      page,
      limit,
      total,
      pages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

const getById = async (id, { currentUser } = {}) => {
  const content = await prisma.content.findUnique({
    where: { id: Number(id) },
    include: { uploadedBy: true, approvedBy: true, schedules: true },
  });
  if (!content) throw ApiError.notFound('Content not found');

  // Teachers can only see their own content via this route.
  if (currentUser?.role === 'TEACHER' && content.uploadedById !== currentUser.id) {
    throw ApiError.forbidden('You can only view your own content');
  }
  return presentContent(content);
};

const approve = async (id, principal) => {
  const content = await prisma.content.findUnique({ where: { id: Number(id) } });
  if (!content) throw ApiError.notFound('Content not found');
  if (content.status === 'APPROVED') throw ApiError.conflict('Already approved');
  if (content.status === 'REJECTED') {
    throw ApiError.conflict('Rejected content cannot be approved');
  }

  const updated = await prisma.content.update({
    where: { id: content.id },
    data: {
      status: 'APPROVED',
      approvedById: principal.id,
      approvedAt: new Date(),
      rejectionReason: null,
    },
    include: { uploadedBy: true, approvedBy: true, schedules: true },
  });

  await invalidateBroadcastCache(updated.uploadedById);
  return presentContent(updated);
};

const reject = async (id, principal, reason) => {
  if (!reason || !reason.trim()) {
    throw ApiError.badRequest('Rejection reason is required');
  }
  const content = await prisma.content.findUnique({ where: { id: Number(id) } });
  if (!content) throw ApiError.notFound('Content not found');
  if (content.status === 'REJECTED') throw ApiError.conflict('Already rejected');

  const updated = await prisma.content.update({
    where: { id: content.id },
    data: {
      status: 'REJECTED',
      approvedById: principal.id,
      approvedAt: new Date(),
      rejectionReason: reason.trim(),
    },
    include: { uploadedBy: true, approvedBy: true, schedules: true },
  });

  await invalidateBroadcastCache(updated.uploadedById);
  return presentContent(updated);
};

const remove = async (id, currentUser) => {
  const content = await prisma.content.findUnique({ where: { id: Number(id) } });
  if (!content) throw ApiError.notFound('Content not found');

  // Teachers can only delete their own content; principal can delete any.
  if (
    currentUser.role === 'TEACHER' &&
    content.uploadedById !== currentUser.id
  ) {
    throw ApiError.forbidden('You can only delete your own content');
  }

  await prisma.content.delete({ where: { id: content.id } });
  await storage.remove(content.filePath || '').catch(() => {});
  await invalidateBroadcastCache(content.uploadedById);
};

module.exports = {
  upload,
  list,
  getById,
  approve,
  reject,
  remove,
  presentContent,
  buildPublicUrl,
};
