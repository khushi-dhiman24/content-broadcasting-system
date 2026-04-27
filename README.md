# Content Broadcasting System (Backend)

A Node.js + Express backend that lets teachers upload subject-based content
(images), routes it through a principal-approval workflow, and broadcasts
the currently-active item per teacher / per subject through a public API
with subject-independent rotation.

> Built for the **Backend Developer Technical Assignment**. Database is
> **Supabase Postgres** via Prisma. S3, Supabase Storage, and Redis are
> auto-detected from env — when their config is missing the system falls
> back to **local filesystem** + **in-memory cache** so the app runs
> anywhere with zero extra setup.

---

## Tech stack

| Layer              | Choice                                                  |
| ------------------ | ------------------------------------------------------- |
| Runtime            | Node.js 18+                                             |
| Framework          | Express 4                                               |
| Database           | Supabase Postgres (any Postgres works)                  |
| ORM                | Prisma                                                  |
| Auth               | JWT (HS256) + bcryptjs                                  |
| Validation         | Joi                                                     |
| Uploads            | Multer (memory) → pluggable storage driver              |
| Storage drivers    | local fs (default) · AWS S3 · Supabase Storage          |
| Cache drivers      | in-memory map (default) · Redis (ioredis)               |
| Rate limiting      | express-rate-limit                                      |
| Security           | helmet, cors, compression, body-size limits             |

---

## Quick start

```bash
# 1. install
npm install

# 2. configure
cp .env.example .env   # then edit DATABASE_URL + DIRECT_URL + JWT_SECRET

# 3. push schema & seed (creates a principal + a teacher + 3 sample contents)
npm run prisma:generate
npm run prisma:migrate -- --name init   # or: npm run db:push
npm run seed

# 4. run
npm run dev
# → http://localhost:4000
```

### Default seed credentials

| Role      | Email                  | Password      |
| --------- | ---------------------- | ------------- |
| Principal | principal@school.test  | principal123  |
| Teacher   | teacher@school.test    | teacher123    |

> Override these with `SEED_PRINCIPAL_*` / `SEED_TEACHER_*` env vars.

After seeding, the public broadcast endpoint already returns rotating
content for the seeded teacher:

```bash
curl http://localhost:4000/content/live/<teacherId>
```

---

## Storage & cache fallback

The app inspects the environment at startup:

- **Storage** picks the **first** of these that has full config; otherwise
  it uses the **local filesystem** (`uploads/`):

  | Provider          | Required env                                                                |
  | ----------------- | --------------------------------------------------------------------------- |
  | AWS S3            | `S3_BUCKET`, `S3_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`      |
  | Supabase Storage  | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`      |
  | Local             | `LOCAL_UPLOAD_DIR` (default `uploads`)                                      |

- **Cache** uses Redis if `REDIS_URL` is set, otherwise an in-memory TTL
  map. Redis failures at runtime degrade gracefully (treated as cache
  misses, never a 500).

The `/api/health` endpoint shows the active drivers:

```json
{ "success": true,
  "data": { "status": "ok", "storage": "local", "cache": "memory", "time": "..." } }
```

---

## API reference

Base URLs:

- `http://localhost:4000/api/...`        — authenticated/admin API
- `http://localhost:4000/content/...`    — public broadcast API

All authenticated endpoints expect `Authorization: Bearer <jwt>`.

### Auth

| Method | Path                | Who         | Body / Notes                                                              |
| ------ | ------------------- | ----------- | ------------------------------------------------------------------------- |
| POST   | `/api/auth/register`| Anyone      | `{ name, email, password, role: "PRINCIPAL" \| "TEACHER" }`               |
| POST   | `/api/auth/login`   | Anyone      | `{ email, password }` → `{ token, user }`                                 |
| GET    | `/api/auth/me`      | Authed      | returns the current user                                                  |

### Content (Teacher)

| Method | Path                  | Who      | Notes                                                                              |
| ------ | --------------------- | -------- | ---------------------------------------------------------------------------------- |
| POST   | `/api/content/upload` | Teacher  | `multipart/form-data` — field `file` + body fields below                          |
| GET    | `/api/content/mine`   | Teacher  | filters: `status`, `subject`, `page`, `limit`                                      |
| GET    | `/api/content/:id`    | Authed   | teachers can only fetch their own; principal can fetch any                         |
| DELETE | `/api/content/:id`    | Authed   | teachers can delete their own; principal can delete any                            |

Upload body fields:

| Field                     | Required | Notes                                                            |
| ------------------------- | -------- | ---------------------------------------------------------------- |
| `file`                    | yes      | jpg / png / gif (≤ 10 MB by default)                             |
| `title`                   | yes      |                                                                  |
| `subject`                 | yes      | e.g. `maths`, `science` — case-insensitive                       |
| `description`             | no       |                                                                  |
| `startTime`               | no       | ISO timestamp; required to be visible on the broadcast endpoint  |
| `endTime`                 | no       | ISO timestamp; must be ≥ `startTime`                             |
| `rotationDurationMinutes` | no       | integer minutes (default 5)                                      |

### Approval (Principal)

| Method | Path                          | Body                  |
| ------ | ----------------------------- | --------------------- |
| GET    | `/api/approvals/pending`      | filters: subject, teacherId, page, limit |
| POST   | `/api/approvals/:id/approve`  | —                     |
| POST   | `/api/approvals/:id/reject`   | `{ reason: "..." }`   |

### Listing (Principal)

| Method | Path            | Notes                                            |
| ------ | --------------- | ------------------------------------------------ |
| GET    | `/api/content`  | filters: `status`, `subject`, `teacherId`, page, limit |

### Analytics (Principal, bonus)

| Method | Path                         | Returns                                       |
| ------ | ---------------------------- | --------------------------------------------- |
| GET    | `/api/analytics/overview`    | totals across users / content / approved      |
| GET    | `/api/analytics/subjects`    | per-subject counts + most-active subject      |
| GET    | `/api/analytics/teachers`    | per-teacher counts                            |

### Public broadcast

| Method | Path                                        | Notes                                              |
| ------ | ------------------------------------------- | -------------------------------------------------- |
| GET    | `/content/live/:teacherId`                  | rotating active content for that teacher           |
| GET    | `/content/live/by-subject/:subject`         | rotating active content for that subject globally  |

The broadcast response shape always succeeds with `200 OK` (per spec edge
cases). Empty result is **not** an error:

```jsonc
// nothing live right now
{ "success": true,
  "data": {
    "message": "No content available",
    "teacherId": 1,
    "content": [],
    "generatedAt": "2026-04-27T05:30:00.000Z"
  } }

// live
{ "success": true,
  "data": {
    "teacherId": 1,
    "content": [
      {
        "subject": "maths",
        "content": { "id": 12, "title": "Algebra Worksheet A", "fileUrl": "...", ... },
        "rotation": {
          "order": 1, "durationMinutes": 5,
          "secondsIntoItem": 41, "secondsRemaining": 259,
          "cycleSizeSeconds": 900, "positionInCycle": 1, "cycleLength": 3
        }
      }
    ],
    "generatedAt": "..."
  } }
```

A Postman collection with every endpoint and example payloads is included:
**`postman_collection.json`** (import → set `{{baseUrl}}` and `{{token}}`
variables).

---

## Edge cases (assignment §4 covered)

- **No approved content** → `200` + `"No content available"` + empty array.
- **Approved but unscheduled** (no start/end) → excluded from rotation.
- **Approved but outside time window** → excluded from rotation.
- **Invalid subject / teacherId** → `200` + empty array (never an error).
- **Rejected content** → never appears in broadcast; rejection reason is
  visible to the teacher via `/api/content/:id`.

---

## Project layout

```
src/
  app.js            wire-up
  server.js         listen + graceful shutdown
  seed.js           default principal/teacher + samples
  config/           env, prisma client
  controllers/      auth, content, approval, broadcast, analytics
  middlewares/      auth (JWT), rbac, upload (multer), validate, errorHandler, rateLimit
  routes/           one router per module + index
  services/
    authService.js
    contentService.js
    schedulingService.js
    analyticsService.js
    storage/        index (driver selector) + local / s3 / supabase
    cache/          index (driver selector) + memory / redis
  utils/            ApiError, asyncHandler, jwt, logger, response
  validators/       Joi schemas
prisma/
  schema.prisma
uploads/            local file store (created on demand)
architecture-notes.txt   ← required by the assignment
postman_collection.json  ← API documentation
```

Detailed reasoning for every architectural decision lives in
**[`architecture-notes.txt`](./architecture-notes.txt)** (rotation algorithm,
DB indexing, fallback strategy, scalability notes).

---

## Scripts

```bash
npm run dev                # nodemon
npm start                  # production start
npm run prisma:migrate     # create + apply a migration
npm run db:push            # push schema without a migration (dev)
npm run prisma:studio      # GUI for the DB
npm run seed               # seed default users + sample content
```

---

## Bonus features status

| Bonus                          | Status | Notes                                                       |
| ------------------------------ | ------ | ----------------------------------------------------------- |
| Redis caching of `/content/live` | ✅   | auto-detected via `REDIS_URL`, otherwise in-memory          |
| Rate limiting on public API    | ✅     | `express-rate-limit`, configurable per env                  |
| S3 upload                      | ✅     | auto-detected via `S3_*` env; signed-URL mode optional      |
| Supabase Storage upload        | ✅     | auto-detected via `SUPABASE_*` env                          |
| Pagination & filters           | ✅     | every list endpoint                                         |
| Subject-wise analytics         | ✅     | `/api/analytics/subjects` + `/teachers` + `/overview`        |

---

## License

MIT — for the assignment evaluator's convenience.
