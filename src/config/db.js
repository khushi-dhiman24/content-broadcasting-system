'use strict';

const { PrismaClient } = require('@prisma/client');
const env = require('./env');

const prisma = new PrismaClient({
  log: env.nodeEnv === 'production' ? ['error', 'warn'] : ['warn', 'error'],
});

const disconnectPrisma = async () => {
  try {
    await prisma.$disconnect();
  } catch (_) {
    // best-effort
  }
};

module.exports = { prisma, disconnectPrisma };
