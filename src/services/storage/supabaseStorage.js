'use strict';

const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { createClient } = require('@supabase/supabase-js');

const env = require('../../config/env');
const logger = require('../../utils/logger');

const cfg = env.storage.supabase;

const supabase = createClient(cfg.url, cfg.serviceRoleKey, {
  auth: { persistSession: false },
});

const buildKey = (originalName) => {
  const ext = path.extname(originalName).toLowerCase();
  return `content/${Date.now()}-${uuidv4()}${ext}`;
};

const supabaseStorage = {
  driver: 'supabase',

  async upload({ buffer, originalName, mimeType }) {
    const key = buildKey(originalName);
    const { error } = await supabase.storage.from(cfg.bucket).upload(key, buffer, {
      contentType: mimeType,
      upsert: false,
    });
    if (error) {
      throw new Error(`Supabase storage upload failed: ${error.message}`);
    }

    const { data } = supabase.storage.from(cfg.bucket).getPublicUrl(key);
    return {
      provider: 'supabase',
      key,
      path: key,
      url: data?.publicUrl || '',
      mimeType,
      size: buffer.length,
    };
  },

  async remove(key) {
    if (!key) return;
    try {
      await supabase.storage.from(cfg.bucket).remove([key]);
    } catch (e) {
      logger.warn('supabase.remove failed', { key, err: e.message });
    }
  },
};

module.exports = supabaseStorage;
