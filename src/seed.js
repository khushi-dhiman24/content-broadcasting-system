'use strict';

// Seeds a Principal and a Teacher, plus a couple of approved content items
// (no real file payload — just metadata) so the broadcast endpoint has
// something to return immediately.

const bcrypt = require('bcryptjs');
const { prisma, disconnectPrisma } = require('./config/db');
const env = require('./config/env');
const logger = require('./utils/logger');

const PLACEHOLDER_FILE = '/files/seed-placeholder.png';

const upsertUser = async ({ name, email, password, role }) => {
  const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
  return prisma.user.upsert({
    where: { email },
    create: { name, email, passwordHash, role },
    update: { name, role, passwordHash },
  });
};

const ensureSlot = (subject) =>
  prisma.contentSlot.upsert({
    where: { subject },
    create: { subject },
    update: {},
  });

const main = async () => {
  const principal = await upsertUser({
    name: 'Default Principal',
    email: env.seed.principalEmail,
    password: env.seed.principalPassword,
    role: 'PRINCIPAL',
  });

  const teacher = await upsertUser({
    name: 'Default Teacher',
    email: env.seed.teacherEmail,
    password: env.seed.teacherPassword,
    role: 'TEACHER',
  });

  const now = new Date();
  const inOneHour = new Date(now.getTime() + 60 * 60 * 1000);

  const samples = [
    {
      title: 'Algebra Worksheet A',
      subject: 'maths',
      durationMinutes: 5,
    },
    {
      title: 'Algebra Worksheet B',
      subject: 'maths',
      durationMinutes: 5,
    },
    {
      title: 'Physics Concept Sheet',
      subject: 'science',
      durationMinutes: 5,
    },
  ];

  for (const sample of samples) {
    const slot = await ensureSlot(sample.subject);
    const existing = await prisma.content.findFirst({
      where: { title: sample.title, uploadedById: teacher.id },
    });
    if (existing) continue;

    await prisma.$transaction(async (tx) => {
      const content = await tx.content.create({
        data: {
          title: sample.title,
          description: `${sample.subject} sample (seed)`,
          subject: sample.subject,
          filePath: 'seed-placeholder.png',
          fileUrl: PLACEHOLDER_FILE,
          fileType: 'image/png',
          fileSize: 1024,
          storageProvider: 'local',
          uploadedById: teacher.id,
          status: 'APPROVED',
          approvedById: principal.id,
          approvedAt: new Date(),
          startTime: now,
          endTime: inOneHour,
        },
      });

      const last = await tx.contentSchedule.findFirst({
        where: { slotId: slot.id },
        orderBy: { rotationOrder: 'desc' },
      });

      await tx.contentSchedule.create({
        data: {
          contentId: content.id,
          slotId: slot.id,
          rotationOrder: (last?.rotationOrder ?? 0) + 1,
          durationMinutes: sample.durationMinutes,
        },
      });
    });
  }

  logger.info('seed: complete', {
    principal: principal.email,
    teacherId: teacher.id,
    note: `Try GET /content/live/${teacher.id}`,
  });
};

main()
  .catch((e) => {
    logger.error('seed: failed', { err: e.message });
    process.exit(1);
  })
  .finally(async () => {
    await disconnectPrisma();
  });
