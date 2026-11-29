# E-Maktab — Ad-Dawah Ilallah learning platform

E-Maktab is the education platform of Ad-Dawah Ilallah: a public website plus a full learning
management system for Islamic courses, available in **Bengali and English**. Students browse the
course catalog, enroll and pay manually (bKash, Nagad, Rocket, bank or cash), learn through video
and text lessons, take timed online exams, submit assignments, and follow their grades and
leaderboard rank. Instructors and administrators run courses, grading, attendance, content and
finances from one role-aware dashboard.

| Part | Folder | Stack |
|---|---|---|
| API | [`ad-dawah-ilallah-backend/`](ad-dawah-ilallah-backend) | Django 5.2, Django REST Framework, PostgreSQL, Redis, Celery |
| Web app | [`dawah-ilallah-project-frontend/dawah-ilallah/`](dawah-ilallah-project-frontend/dawah-ilallah) | Next.js 16 (App Router), React 19, Tailwind CSS v4, shadcn/ui, TanStack Query, next-intl |

---

## Features

### For students
- **Course catalog & enrollment** — search and filter courses, course landing pages with outline,
  instructors and upcoming batches; apply with an optional coupon and submit a manual payment
  reference; track the request (applied → payment submitted → verified → enrolled) and print receipts.
- **Learning** — course player with YouTube or uploaded video, resume where you left off, progress
  per lesson, timestamped notes, bookmarks, resources and lesson Q&A.
- **Online exams** — timed, distraction-free exam screen with a server-enforced countdown, autosave,
  question palette and flagging, resume after a refresh, automatic submit when time runs out.
- **Assignments** — submit text or files before the deadline, see marks, late penalties and feedback.
- **Result board** — every exam, assignment and assessment grade per course, weighted totals,
  letter grades and class rank.
- **Leaderboard** — rankings per class, course or institution, with an option to appear anonymously.
- **Certificates** — printable certificates with a QR code that anyone can verify at `/verify/<code>`.
- **Notifications & announcements** — in-app bell plus optional email, due-date reminders.

### For instructors
- **Exam builder** — Google-Forms-style editor: sections, multiple choice, checkboxes, dropdown,
  true/false, short answer, paragraph, linear scale and file questions; question banks with random
  draw; shuffling; time windows, duration and attempt limits; publish, close and release results.
- **Grading** — one queue for everything waiting to be graded, and SpeedGrader-style screens for
  exams and assignments (keyboard navigation, feedback, bulk grading).
- **Teaching portal** — my offerings, rosters with attendance and at-risk flags, gradebook matrix
  with CSV export, attendance marking, announcements.

### For administrators
- Courses, offerings, academic terms, enrollments, weekly class routine, departments, institutions.
- Enrollment request review and manual payment verification, payments ledger, course catalog
  listings, coupons and payment instructions.
- Users and roles with a permission matrix, fund management, public website content
  (news, activities, branches, form responses).
- Analytics dashboard (enrollments, revenue, attendance, completion, at-risk students) and an audit log.

### Roles
Access is permission-based, enforced by the API and mirrored in the UI. Built-in roles
(created by `python manage.py seed_rbac`):

| Role | Can |
|---|---|
| **Student** | Learn in enrolled courses, take exams, submit assignments, see own results |
| **Instructor** | Teach assigned offerings: content, exams, grading, attendance, announcements |
| **Institution Admin** | Everything inside their institution, including users, enrollments, payments and analytics |
| **Super Admin** | Everything across all institutions |

> There is **no online payment gateway** by design: payments are entered and verified manually.

---

## Repository layout

```
.
├── ad-dawah-ilallah-backend/          Django API
│   ├── accounts/       users, roles, permissions, JWT cookie auth
│   ├── academics/      courses, offerings, terms, enrollments, routine, attendance, assignments, results
│   ├── courses/        modules and lesson content
│   ├── exams/          exam builder, attempts, grading
│   ├── gradebook/      result board, staff gradebook, leaderboard
│   ├── catalog/        course listings, coupons, enrollment requests, manual payments
│   ├── learning/       lesson progress, notes, bookmarks, certificates
│   ├── engagement/     notifications, announcements, lesson Q&A, reviews, reminders
│   ├── analytics/      instructor portal, grading queue, analytics, audit log
│   ├── funds/ news/ activities/ branches/ forms/ public_courses/ videos/ files/ institutions/
│   ├── tests/          pytest suite
│   └── DEPLOYMENT.md   VPS + Docker deployment guide
├── dawah-ilallah-project-frontend/dawah-ilallah/   Next.js app
│   ├── app/[locale]/(landing page)/   public website
│   ├── app/[locale]/(app)/            signed-in dashboard (one shell for every role)
│   ├── components/                    UI by feature
│   ├── lib/api, lib/queries           API calls and TanStack Query hooks
│   ├── messages/                      en/bn translations (one file per feature)
│   └── DEPLOYMENT.md                  frontend deployment settings
├── ROADMAP.md                         phases and status
├── *-api-contract.md                  API contracts for older modules
└── dev.ps1 / dev.cmd                  start both apps locally (Windows)
```

---

## Running locally

**Requirements:** Python 3.11+, Node.js 20.9+, PostgreSQL. Redis is optional locally (only needed
for background email sending).

### Quick start (Windows)

```powershell
copy ad-dawah-ilallah-backend\.env.example ad-dawah-ilallah-backend\.env                  # then edit DB_* and SECRET_KEY, set DEBUG=True
copy dawah-ilallah-project-frontend\dawah-ilallah\.env.local.example dawah-ilallah-project-frontend\dawah-ilallah\.env.local
.\dev.ps1 -Migrate      # creates the venv, installs deps, migrates, opens both servers
```

`dev.cmd` does the same if PowerShell scripts are blocked. Options: `-BackendOnly`, `-FrontendOnly`,
`-Reinstall`, `-SetupOnly`.

### Manual (any OS)

```bash
# Backend  -> http://localhost:8000
cd ad-dawah-ilallah-backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env                                    # set DEBUG=True, SECRET_KEY, DB_*
python manage.py migrate
python manage.py seed_rbac                              # permissions + built-in roles
python manage.py createsuperuser
python manage.py runserver

# Frontend -> http://localhost:3000
cd dawah-ilallah-project-frontend/dawah-ilallah
cp .env.local.example .env.local                        # NEXT_PUBLIC_API_URL=http://localhost:8000/api
npm install
npm run dev
```

Or run the whole backend stack (Postgres, Redis, API, Celery) with Docker:
`cd ad-dawah-ilallah-backend && docker compose up --build`.

Sign in with the superuser, create an institution, then create staff and student accounts under
**Users**. Use `bn` or `en` in the URL (`/bn/...`, `/en/...`) to switch language.

### Tests and checks

```bash
cd ad-dawah-ilallah-backend && pytest              # uses SQLite test settings (config/settings_test.py)
cd dawah-ilallah-project-frontend/dawah-ilallah && npx tsc --noEmit -p . && npm run lint
```

---

## Deployment

- **Backend:** Ubuntu VPS with Docker Compose behind nginx + HTTPS —
  [`ad-dawah-ilallah-backend/DEPLOYMENT.md`](ad-dawah-ilallah-backend/DEPLOYMENT.md)
- **Frontend:** Vercel or the same VPS with PM2 —
  [`dawah-ilallah-project-frontend/dawah-ilallah/DEPLOYMENT.md`](dawah-ilallah-project-frontend/dawah-ilallah/DEPLOYMENT.md)

The site and the API must live on subdomains of the same domain (e.g. `example.com` and
`api.example.com`) because sign-in uses cookies shared between them — both guides explain the
settings.

## Project status

Phases 1–6 of the [roadmap](ROADMAP.md) are built: security and permissions, the redesigned app,
catalog with manual payments, the learning experience and exam builder, engagement features, and
instructor/admin portals with analytics. Next up (phase 7): operations hardening — monitoring,
caching, CSP, email verification and optional two-factor sign-in.
