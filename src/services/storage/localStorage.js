'use strict';

const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const env = require('../../config/env');

const ensureDir = async (dir) => {
  await fsp.mkdir(dir, { recursive: true });
};

const sanitize = (name) => name.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80);

const localStorage = {
  driver: 'local',

  async upload({ buffer, originalName, mimeType }) {
    const baseDir = path.resolve(process.cwd(), env.storage.localDir);
    await ensureDir(baseDir);
    const ext = path.extname(originalName) || '';
    const key = `${Date.now()}-${uuidv4()}${ext ? ext.toLowerCase() : ''}`;
    const safeKey = sanitize(key);
    const fullPath = path.join(baseDir, safeKey);
    await fsp.writeFile(fullPath, buffer);
    return {
      provider: 'local',
      key: safeKey,
      path: fullPath,
      url: `/files/${encodeURIComponent(safeKey)}`,
      mimeType,
      size: buffer.length,
    };
  },

  async remove(key) {
    if (!key) return;
    const fullPath = path.join(path.resolve(process.cwd(), env.storage.localDir), key);
    try {
      await fsp.unlink(fullPath);
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
  },

  // Used by the static-serving route to stream a file.
  resolvePath(key) {
    return path.join(path.resolve(process.cwd(), env.storage.localDir), sanitize(key));
  },

  exists(key) {
    return fs.existsSync(this.resolvePath(key));
  },
};

module.exports = localStorage;
