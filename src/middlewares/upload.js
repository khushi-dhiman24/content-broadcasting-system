'use strict';

const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

// Buffer the file in memory; the storage abstraction decides where it lands.
const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  if (!env.upload.allowedMimeTypes.includes(file.mimetype)) {
    return cb(
      ApiError.badRequest(
        `Unsupported file type "${file.mimetype}". Allowed: ${env.upload.allowedMimeTypes.join(', ')}`,
      ),
      false,
    );
  }
  cb(null, true);
};

const uploader = multer({
  storage,
  fileFilter,
  limits: { fileSize: env.upload.maxSizeMb * 1024 * 1024 },
});

// Wrapped to translate multer errors into ApiError before reaching errorHandler.
const single = (field) => (req, res, next) => {
  uploader.single(field)(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          ApiError.tooLarge(
            `File too large. Max ${env.upload.maxSizeMb}MB allowed.`,
          ),
        );
      }
      return next(ApiError.badRequest(err.message));
    }
    return next(err);
  });
};

module.exports = { single };
