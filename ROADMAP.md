# Ad-Dawah Ilallah → standalone EdTech platform — Roadmap

Stack: Django 5.2 + DRF backend (`ad-dawah-ilallah-backend/`), Next.js 16 + React 19 +
Tailwind v4/shadcn + Zustand + next-intl frontend (`dawah-ilallah-project-frontend/dawah-ilallah/`).

| Phase | Scope | Status |
|---|---|---|
| 1. Security & auth foundation | RBAC fixes, institution isolation, grading integrity, private files, tests | **Done** (branch `security/rbac-foundation` in both repos, uncommitted; Phase 2a is on the same branch) |
| 2. Design system + unified shell | **2a (done):** product tokens, one root layout, role-aware AppShell, TanStack Query, bn/en shell + home + states, loading/error/not-found, accessible confirm dialog, dead-code removal, SEO (metadata, sitemap, robots, OG), API filters. **2b (next):** translate & restyle the individual admin/student screens, migrate stores to TanStack Query, split 1000-line components, move landing-page data fetching to the server, retire the Cloudinary upload component | 2a done, 2b next |
| 3. Catalog, self-enroll & payments | Link `public_courses` ↔ `academics.Course`, searchable catalog, course landing pages, checkout via SSLCommerz + bKash with IPN verification → `CourseEnrollment(source="self")`, free courses, coupons, orders/invoices | |
| 4. Learning experience + exam builder | `LessonProgress` (resume, completion %), real video player, notes/bookmarks, **Google-Forms-style exam builder** (sections; MCQ/checkbox/dropdown/short/paragraph/scale/file questions; question bank & random draw; shuffle; time/attempt limits; open/close window; auto-grading + manual review; per-question analytics; live responses; shareable link), certificates (PDF + verify URL/QR) | |
| 5. Engagement | Notifications (in-app + email via Celery, optional web push), announcements, lesson Q&A, reviews & ratings, due-date reminders | |
| 6. Portals + analytics | Instructor portal (my offerings, grading queue, exam builder, roster, attendance), admin analytics (enrollments, revenue, completion, attendance, at-risk), audit log model + viewer | |
| 7. Ops hardening | Real CI health check, Sentry, Postgres backups, Redis cache, frontend CSP, email verification, optional 2FA, Arabic/RTL (stretch) | |

---

## Phase 1 — what changed

### Backend
- **RBAC resolution** (`accounts/models.py`): roles matched on immutable `code` (was display
  `name`, so `super_admin`/`student` checks never matched the seeded "SUPER ADMIN"/"Student").
  Role/permission codes cached per request (no query per check). `Role.code` no longer
  changes on rename.
- **Permission-based data scope** (`accounts/scoping.py`): every academics queryset now
  branches on `user_scope()` → all / institution (`COURSES_VIEW`) / learner
  (`LEARNER_ACCESS`). Students see only their own enrollments, sessions, attendance,
  assignments, submissions, results — and only *published* final results.
- **Seeding**: `python manage.py seed_rbac` (idempotent, also run by the Docker entrypoint).
  Roles: `super_admin`, `institution_admin`, `instructor`, `student`. New codes:
  `LEARNER_ACCESS`, `CONTENT_MANAGE`, `FORMS_VIEW`, `DEPARTMENT_MANAGE`, `VIDEO_UPLOAD`,
  `VIDEO_MANAGE`.
- **Privilege escalation closed**: public sign-up can't set institution/roles/photo/active
  (sign-ups go to `DEFAULT_SIGNUP_INSTITUTION_CODE`); only super admins grant `super_admin`;
  nobody grants roles/permissions they don't hold; no self role changes; user management
  scoped to own institution; non-super-admins can't modify super admins.
- **Self-service profile**: `PATCH /api/accounts/users/me/` (personal fields only) — the
  profile dialog previously needed `USER_MANAGEMENT`.
- **`/users/me/`** returns `role_codes`, `permission_codes`, `is_super_admin`.
- **Institution integrity** (`academics/serializers.py` `InstitutionScopedMixin`):
  institution set server-side; course/term/offering/student/enrollment references must be in
  the caller's institution; `graded_by` server-set; assessment/submission marks bounded by
  `max_marks`; assessment results must match the offering; `CourseResult` explicit fields +
  instructor check; race-safe capacity check (row lock, excludes self); late penalty exposed
  as `final_marks`/`is_late`.
- **RBAC bypasses removed**: `is_staff` no longer grants course-content or CMS access;
  news/activities/branches/public-courses need `CONTENT_MANAGE`, form responses need
  `FORMS_VIEW`; course managers confined to their institution's modules/content.
  Departments previously needed **no** permission (any logged-in user could CRUD) — now
  `DEPARTMENT_MANAGE`/`INSTITUTION_MANAGE`.
- **Private files**: assignment attachments no longer exposed via public R2 URLs;
  `GET /api/files/<id>/download/` checks access and redirects to a 5-minute signed URL.
  Upload initiation checks the caller may attach to that entity.
- **Sessions**: password change blacklists all refresh tokens; `X-Forwarded-For` only trusted
  per `TRUSTED_PROXY_COUNT`.
- **Hygiene**: CI deploys on `push` (not `pull_request`); compose requires `DB_PASSWORD`;
  tracked `__pycache__` removed from the index; custom list actions paginated.
- **Tests**: `pytest` suite in `tests/` (53 tests, SQLite, `config/settings_test.py`).

### Frontend
- Auth bootstrap uses `/users/me/` codes (no more fetching 100 roles + 500 permissions).
- `hasPermission` / admin checks use `is_super_admin` / `role_codes` — no username or
  role-name heuristics.
- Middleware is deny-by-default (public allowlist) — all dashboard routes gated.
- Single-flight token refresh (parallel 401s share one `/auth/refresh/`).
- Login loads `/me` so permission gating is correct immediately.
- Sidebar/page gates aligned with backend codes (`CONTENT_MANAGE`, `FORMS_VIEW`,
  `FUND_ACCOUNT_VIEW`); dead Payments link and `/locale` debug page removed.
- Assignment instruction "Download" button wired to the access-checked endpoint.

### Manual follow-ups (cannot be done in code)
1. **Rotate secrets** that are in git history: `SECRET_KEY`, Turnstile secret, DB password.
2. Set `TRUSTED_PROXY_COUNT` and `DEFAULT_SIGNUP_INSTITUTION_CODE` in production `.env`.
3. Run `python manage.py seed_rbac` once on existing databases, then assign the new
   `institution_admin` / `instructor` roles to staff (staff who relied on `is_staff` for
   CMS access now need `CONTENT_MANAGE`).
4. Existing assignment files stay reachable via their old public URLs until the bucket
   objects are made private — move them / disable public access on those prefixes.
5. Pre-existing, unrelated: `public_courses` has a model change without a migration
   (`makemigrations public_courses`).

---

## Phase 2a — what changed

### Structure
- **One root layout** `app/[locale]/layout.tsx`: fonts (script fonts no longer preloaded),
  theme, i18n messages, TanStack Query, confirm dialog, toasts (dashboards previously had
  no `<Toaster>`, so their toasts never showed), `notFound()` for bad locales, metadata
  template + hreflang + Open Graph.
- `(admin-dashboard)` + `(student-dashboard)` merged into **`(app)`** (URLs unchanged) with
  one AppShell. `(landing page)` layout only adds navbar/footer.

### Design system (`app/globals.css`)
- Kept the brand greens and canvas (identity). Neutrals retinted from cool zinc to the brand
  hue; sidebar gets its own second neutral layer.
- **Primary deepened 40% → 34% lightness** (light) so white button text is 4.9:1 and green
  text 4.6:1 (was 3.7:1, failing AA). Dark primary 45% with near-black text (5.7:1).
- New semantic tokens: `success / warning / info / destructive` (+ `-soft`, `-foreground`),
  a z-index scale (`--z-dropdown … --z-tooltip`), visible `:focus-visible` ring, tabular
  numerals in tables. App surfaces use one family (Figtree + Noto Sans Bengali).

### AppShell (`components/app-shell/*`, `lib/navigation/app-nav.ts`)
- Role/permission-aware sidebar (Learning / Teaching & academics / Organization / Website
  content / Finance / Administration), locale-aware links, prefix-matched active state,
  collapsible to icons with tooltips, closes on navigation on mobile, remembers state.
- Top bar: breadcrumbs, language switch (keeps query string), theme menu. Skip link.
- Role-aware home: learners get next class, course list, weekly schedule and "due soon";
  staff get live counts (courses, running offerings, pending enrollments, current term) and
  permission-filtered quick actions. Replaced the gradient/emoji banner and fake 0% progress.

### States & accessibility
- `loading.tsx`, `error.tsx` (app + public), localized `not-found.tsx` + catch-all.
- Shared `<Forbidden />` replaces 21 hard-coded English "Access Denied" blocks.
- `useConfirm()` dialog replaces all 10 `window.confirm()`; `alert()`s → toasts.
- Lesson player outline is a proper drawer below `lg` (was a fixed 300px column).

### Backend (found while building the home screen)
- Academics list endpoints ignored filter params (`?status=`, `?course_offering=`, `?term=`,
  date ranges…) and returned everything in scope. Added `academics/filters.py` FilterSets
  matching the frontend's parameter names (+ test; 54 backend tests pass).

### Removed
Old sidebar/nav components (and a second unused sidebar), the fruit-placeholder course
select, the legacy `/course-management` duplicate, the empty `/dashboard/course-content`
stub, mock data files, two unused landing components, default Next/Vercel SVGs.

### Known gaps (2b)
- Individual admin screens (tables, forms) and some student widgets are still English-only
  and use ad-hoc colors.
- Logged-out visitors on an unknown URL are sent to login (deny-by-default gate) rather
  than the 404 page; logged-in users get the 404.
- No browser screenshots were taken in this session; verify visually in both themes and on
  a phone width.

---

## Phases 2b–6 — status (2026-11-26, parallel build, stopped early at the user's request)

Backend apps added: `exams`, `gradebook`, `catalog` (manual payments only, no gateway), `learning`,
`engagement`, `analytics` (mounted at `/api/<app>/`). New permission codes: `ENROLLMENT_REVIEW`,
`CATALOG_MANAGE`, `ANNOUNCEMENTS_MANAGE`, `REVIEWS_MODERATE`, `CERTIFICATES_MANAGE`, `ANALYTICS_VIEW`
(run `seed_rbac`, then `migrate`). Backend suite: 167 passed, 2 pre-existing `videos` failures.
Frontend i18n is split: `messages/{locale}.json` + `messages/{locale}/{namespace}.json` (see `i18n/request.ts`).

| Area | State |
|---|---|
| Portal & analytics (instructor portal, grading queue, analytics, audit log, staff home) | Done |
| Engagement (notification bell/center, email prefs, announcements, lesson Q&A, reviews, due reminders) | Done |
| Learning (player with progress/notes/bookmarks, certificates + public `/verify`, learner home) | Done |
| Exams | Done: builder (`/exam-builder`, tabs, banks), SpeedGrader responses, student list/take/result |
| Gradebook | Done: `/results`, `/leaderboard`, `/gradebook` matrix, `/gradebook/assignments/[id]` grading, student `/assignments` |
| Catalog | Done: public catalog, checkout (manual payments), my enrollments, review queue, payments ledger, `/catalog-manage` |
| 2b academics admin / org admin | Mostly done. **Left:** routine planner, legacy institution detail + departments pages, `assessments-page-client.tsx` (700 lines, English). 8 unused files in `components/admin/course-offering-management/` can be deleted |

Update 2026-11-27: the "frontend errors" were empty translation files (exams, catalog, orgAdmin, gradebook) causing
MISSING_MESSAGE; all namespaces are now filled (en/bn key sets identical). Typecheck clean; backend 167 passed.
Open decision: the exam Questions tab is read-only once any student has started (the backend doesn't block edits).
Nothing has been checked in a browser yet.

## Deployment

- Backend (VPS + Docker Compose + nginx): `ad-dawah-ilallah-backend/DEPLOYMENT.md`
- Frontend (Vercel or the same VPS with PM2), plus the cross-domain cookie/CORS settings:
  `dawah-ilallah-project-frontend/dawah-ilallah/DEPLOYMENT.md`
