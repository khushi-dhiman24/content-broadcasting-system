'use strict';

const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');

const env = require('./config/env');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const apiRouter = require('./routes');
const broadcastRouter = require('./routes/broadcastRoutes');
const storage = require('./services/storage');
const cache = require('./services/cache');

const app = express();

app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
if (env.nodeEnv !== 'test') app.use(morgan('tiny'));

// Serve locally-stored files when the local storage driver is in use.
// (For S3 / Supabase we return their URLs directly.)
if (storage.isLocal) {
  const dir = path.resolve(process.cwd(), env.storage.localDir);
  fs.mkdirSync(dir, { recursive: true });
  app.use('/files', express.static(dir, { fallthrough: true, maxAge: '1h' }));
}

app.get('/', (_req, res) =>
  res.json({
    name: 'Content Broadcasting System',
    status: 'ok',
    docs: '/api/health and /api/* — see README.md',
    storage: storage.driver,
    cache: cache.driver,
  }),
);

app.get('/api/health', (_req, res) =>
  res.json({
    success: true,
    data: {
      status: 'ok',
      time: new Date().toISOString(),
      storage: storage.driver,
      cache: cache.driver,
    },
  }),
);

// Public broadcast lives at /content/live/* per the spec.
app.use('/content', broadcastRouter);

// Authenticated/admin API.
app.use('/api', apiRouter);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
