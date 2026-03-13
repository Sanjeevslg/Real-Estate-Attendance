# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   └── attendance-app/     # React + Vite frontend (attendance tracking)
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts (single workspace package)
│   └── src/                # Individual .ts scripts, run via `pnpm --filter @workspace/scripts run <script>`
├── pnpm-workspace.yaml     # pnpm workspace (artifacts/*, lib/*, lib/integrations/*, scripts)
├── tsconfig.base.json      # Shared TS options (composite, bundler resolution, es2022)
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## Application: AttendTrack (Real Estate Team Attendance)

### Features
- **Authentication**: Email/password login with server-side sessions (express-session)
- **Roles**: Admin (office manager) and Employee (agent/staff)
- **Smart Check-in**: GPS-based check-in via browser Geolocation API
- **Geofence**: 50m radius around office at [26.727142192199516, 88.4315087027602]
  - Within 50m: tagged as "Office"
  - Outside 50m: tagged as "Field/Outside" with required reason note
- **Anti-tamper**: Server-side timestamp (not client clock)
- **Employee Dashboard**: Monthly check-ins, summary, estimated salary
- **Admin Panel**: All attendance table, CSV export, employee management, settings

### Database Schema
- `users` table: id, name, email, password_hash, role (admin/employee), daily_rate, created_at
- `checkins` table: id, user_id, checkin_time, latitude, longitude, location_type (office/field), reason
- `settings` table: default_daily_rate, office_latitude, office_longitude, geofence_radius_meters

### API Routes
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login with email/password
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user
- `POST /api/checkins` - Create check-in (geofence check + server timestamp)
- `GET /api/checkins` - Get current user's check-ins (filtered by month/year)
- `GET /api/admin/checkins` - Get all check-ins (admin only)
- `GET /api/admin/users` - Get all users (admin only)
- `PATCH /api/admin/users/:id` - Update user (admin only)
- `GET /api/settings` - Get app settings
- `PATCH /api/settings` - Update settings (admin only)

### Frontend Pages
- `/login` - Email/password login
- `/register` - New user registration
- `/` - Employee dashboard (check-in button, monthly attendance list, salary summary)
- `/admin` - Admin panel (tabs: All Attendance, Employees, Settings)

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

- Entry: `src/index.ts` — reads `PORT`, starts Express
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, session middleware, routes at `/api`
- Routes: auth, checkins, admin, settings
- Dependencies: bcrypt (password hashing), express-session (sessions)

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL.

- `src/schema/users.ts` — users table with role enum
- `src/schema/checkins.ts` — checkins table with location_type enum
- `src/schema/settings.ts` — app settings (geofence config, daily rate)
- Run migrations: `pnpm --filter @workspace/db run push`

### `artifacts/attendance-app` (`@workspace/attendance-app`)

React + Vite frontend.

- Pages: login, register, dashboard (employee), admin
- Hooks: use-auth.ts (auth state), use-app-queries.ts (data fetching)
- Uses Framer Motion for animations, react-hook-form + zod for forms, PapaParse for CSV export

### `lib/api-spec` (`@workspace/api-spec`)

OpenAPI 3.1 spec + Orval codegen. Run: `pnpm --filter @workspace/api-spec run codegen`

## Test Accounts

- Admin: admin@realestate.com / admin123
- Employee: john@realestate.com / password123

## Session Configuration

Sessions use a secret from `SESSION_SECRET` env var (defaults to a dev key). For production, set `SESSION_SECRET` to a strong random string.
