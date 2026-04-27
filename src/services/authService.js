'use strict';

const bcrypt = require('bcryptjs');
const { prisma } = require('../config/db');
const env = require('../config/env');
const { sign } = require('../utils/jwt');
const ApiError = require('../utils/ApiError');

const sanitize = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

const issueToken = (user) =>
  sign({ sub: user.id, role: user.role, email: user.email });

const register = async ({ name, email, password, role }) => {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw ApiError.conflict('Email already registered');

  const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
  const user = await prisma.user.create({
    data: { name, email, passwordHash, role },
  });

  return { user: sanitize(user), token: issueToken(user) };
};

const login = async ({ email, password }) => {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw ApiError.unauthorized('Invalid credentials');

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw ApiError.unauthorized('Invalid credentials');

  return { user: sanitize(user), token: issueToken(user) };
};

const me = async (userId) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw ApiError.notFound('User not found');
  return sanitize(user);
};

module.exports = { register, login, me, sanitize };
