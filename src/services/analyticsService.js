'use strict';

const { prisma } = require('../config/db');

// Subject-wise activity:
// - total contents per subject
// - approved/pending/rejected breakdown
// - sorted by "most active" (most approved + within window currently)
const subjectStats = async () => {
  const grouped = await prisma.content.groupBy({
    by: ['subject', 'status'],
    _count: { _all: true },
  });

  const map = new Map();
  for (const row of grouped) {
    const e = map.get(row.subject) || {
      subject: row.subject,
      total: 0,
      uploaded: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
    };
    e.total += row._count._all;
    if (row.status === 'UPLOADED') e.uploaded = row._count._all;
    if (row.status === 'PENDING') e.pending = row._count._all;
    if (row.status === 'APPROVED') e.approved = row._count._all;
    if (row.status === 'REJECTED') e.rejected = row._count._all;
    map.set(row.subject, e);
  }

  const list = [...map.values()].sort((a, b) => b.approved - a.approved);
  return { mostActiveSubject: list[0]?.subject || null, subjects: list };
};

const teacherStats = async () => {
  const rows = await prisma.content.groupBy({
    by: ['uploadedById', 'status'],
    _count: { _all: true },
  });

  const ids = [...new Set(rows.map((r) => r.uploadedById))];
  const teachers = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, email: true, role: true },
  });
  const tmap = new Map(teachers.map((t) => [t.id, t]));

  const map = new Map();
  for (const r of rows) {
    const t = tmap.get(r.uploadedById);
    if (!t) continue;
    const e = map.get(r.uploadedById) || {
      teacher: t,
      total: 0,
      uploaded: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
    };
    e.total += r._count._all;
    if (r.status === 'UPLOADED') e.uploaded = r._count._all;
    if (r.status === 'PENDING') e.pending = r._count._all;
    if (r.status === 'APPROVED') e.approved = r._count._all;
    if (r.status === 'REJECTED') e.rejected = r._count._all;
    map.set(r.uploadedById, e);
  }

  const list = [...map.values()].sort((a, b) => b.approved - a.approved);
  return { teachers: list };
};

const overview = async () => {
  const [users, content, scheduled] = await Promise.all([
    prisma.user.count(),
    prisma.content.count(),
    prisma.content.count({ where: { status: 'APPROVED' } }),
  ]);
  return { users, content, approvedContent: scheduled };
};

module.exports = { subjectStats, teacherStats, overview };
