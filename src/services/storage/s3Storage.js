'use strict';

const path = require('path');
const { v4: uuidv4 } = require('uuid');
const {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const env = require('../../config/env');
const logger = require('../../utils/logger');

const cfg = env.storage.s3;

const client = new S3Client({
  region: cfg.region,
  credentials: {
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
  },
});

const buildKey = (originalName) => {
  const ext = path.extname(originalName).toLowerCase();
  return `content/${Date.now()}-${uuidv4()}${ext}`;
};

const buildPublicUrl = (key) =>
  `https://${cfg.bucket}.s3.${cfg.region}.amazonaws.com/${encodeURI(key)}`;

const s3Storage = {
  driver: 's3',

  async upload({ buffer, originalName, mimeType }) {
    const key = buildKey(originalName);
    await client.send(
      new PutObjectCommand({
        Bucket: cfg.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
      }),
    );

    let url;
    if (cfg.useSignedUrls) {
      url = await getSignedUrl(
        client,
        new GetObjectCommand({ Bucket: cfg.bucket, Key: key }),
        { expiresIn: 3600 },
      );
    } else {
      url = buildPublicUrl(key);
    }

    return {
      provider: 's3',
      key,
      path: key,
      url,
      mimeType,
      size: buffer.length,
    };
  },

  async remove(key) {
    if (!key) return;
    try {
      await client.send(new DeleteObjectCommand({ Bucket: cfg.bucket, Key: key }));
    } catch (e) {
      logger.warn('s3.remove failed', { key, err: e.message });
    }
  },
};

module.exports = s3Storage;
