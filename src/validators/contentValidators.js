'use strict';

const Joi = require('joi');

const uploadSchema = Joi.object({
  title: Joi.string().min(1).max(200).required(),
  description: Joi.string().max(2000).allow('', null),
  subject: Joi.string().min(1).max(80).required(),
  startTime: Joi.date().iso().optional(),
  endTime: Joi.date().iso().min(Joi.ref('startTime')).optional(),
  rotationDurationMinutes: Joi.number().integer().min(1).max(24 * 60).optional(),
});

const listQuerySchema = Joi.object({
  status: Joi.string().valid('UPLOADED', 'PENDING', 'APPROVED', 'REJECTED').optional(),
  subject: Joi.string().max(80).optional(),
  teacherId: Joi.number().integer().min(1).optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

const idParamSchema = Joi.object({
  id: Joi.number().integer().min(1).required(),
});

const rejectSchema = Joi.object({
  reason: Joi.string().min(1).max(500).required(),
});

module.exports = { uploadSchema, listQuerySchema, idParamSchema, rejectSchema };
