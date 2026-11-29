# Deployment TODO — items that need you

Everything in this file requires a human: a secret to generate, a dashboard to log
into, a domain decision, or a command that touches live infrastructure. The code
changes around them are already done.

Work top to bottom — items in §1 are blocking and time-sensitive.

---

## 1. Rotate the leaked credentials — do this first

### 1.1 Cloudflare Turnstile secret key — LEAKED, must be rotated

A previously exposed secret key was hardcoded in
`ad-dawah-ilallah-backend/utils/turnstile.py` and is **committed in git history**
(commit `9668e1f`). Removing it from the working tree does not un-leak it — anyone
with repo access, past or present, can read it.

1. Cloudflare dashboard → Turnstile → your widget → **Rotate secret key**.
2. Put the new value in the backend `.env` as `CLOUDFLARE_TURNSTILE_SECRET_KEY`.
3. While you're there, confirm the widget's **allowed hostnames** include your
   production domain — the site key is bound to specific hosts and will fail
   validation on a domain it doesn't list.
4. Copy the **site key** (public, safe to expose) into the frontend env as
   `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY`.

> If this repo has ever been public, or has collaborators who shouldn't have prod
> access, treat the R2 credentials and DB password in `.env` as suspect too and
> rotate them as well. `.env` itself is correctly gitignored — I checked, it is
> not tracked — but verify no one has committed it on a branch:
> `git log --all --full-history -- .env`

### 1.2 Django SECRET_KEY

`config/settings.py` previously shipped the `django-insecure-…` startproject
default, committed to git. It is now read from the environment with no fallback —
the process will refuse to boot without it.

Your local `.env` held the `django-insecure-` default; I replaced it with a freshly
generated key so local dev is clean. That one is for **local only** — generate a
separate key for production and set it in the deploy environment, never in a file:

```bash
python -c "from django.core.management.utils import get_random_secret_key as k; print(k())"
```

Set it as `SECRET_KEY` in the production environment. Rotating this invalidates all
existing sessions and password-reset links — fine for a first deploy, worth
announcing later.

---

## 2. Decide the domain topology — this determines whether login works at all

The API delivers its JWT in an HttpOnly cookie. Whether the browser will send that
cookie depends entirely on how the two apps are hosted. Pick one:

**Option A — same registrable domain (recommended)**
`app.dawahilallah.com` (frontend) + `api.dawahilallah.com` (backend)

```
AUTH_COOKIE_SAMESITE=Lax
AUTH_COOKIE_SECURE=True
AUTH_COOKIE_DOMAIN=.dawahilallah.com     # leading dot — both subdomains see it
```

**Option B — different sites** (e.g. frontend on Vercel, API elsewhere)

```
AUTH_COOKIE_SAMESITE=None
AUTH_COOKIE_SECURE=True                  # mandatory with SameSite=None
AUTH_COOKIE_DOMAIN=
```

Option B removes SameSite as a CSRF defence. A `CsrfProtectedIfCookieAuth`
permission class has been added at `accounts/csrf.py` for exactly this case — if
you choose B, it **must** be wired into `REST_FRAMEWORK["DEFAULT_PERMISSION_CLASSES"]`.
See §5.

Once chosen, fill in on the backend:

```
ALLOWED_HOSTS=api.dawahilallah.com
CORS_ALLOWED_ORIGINS=https://app.dawahilallah.com
FRONTEND_URL=https://app.dawahilallah.com
```

and on the frontend:

```
NEXT_PUBLIC_API_URL=https://api.dawahilallah.com/api
```

---

## 3. Provision the infrastructure

- [ ] **Postgres** — connection details into `DB_*`. Set `DB_SSLMODE=require` for a
      managed provider (Neon/RDS/Azure); `prefer` or `disable` for a plain container,
      which will otherwise refuse the connection.
- [ ] **Redis** — required. Celery is not optional: the `videos` upload pipeline
      depends on it, and password-reset email now dispatches through it. Set
      `CELERY_BROKER_URL` / `CELERY_RESULT_BACKEND`.
- [ ] **Cloudflare R2** — the bucket, an API token, and a public read URL (custom
      domain or the `*.r2.dev` subdomain) into the `AWS_S3_*` variables. If your R2
      public host is a custom domain, add its hostname to `remotePatterns` in the
      frontend `next.config.ts` or Next.js will refuse to optimise those images.
- [ ] **SMTP** — password reset is dead without it. Gmail needs an App Password,
      not your account password. Set `EMAIL_HOST_USER` / `EMAIL_HOST_PASSWORD` /
      `DEFAULT_FROM_EMAIL`.
- [ ] **TLS certificate + reverse proxy.** Settings now assume a TLS terminator in
      front (`SECURE_PROXY_SSL_HEADER`, `SECURE_SSL_REDIRECT`, HSTS are on when
      `DEBUG=False`). If you deploy without one, the redirect loop will take the
      site down — set `SECURE_SSL_REDIRECT=False` and `SECURE_PROXY_SSL_HEADER=False`.

---

## 4. First-deploy commands

Run once against the production database:

```bash
python manage.py migrate            # includes the new token_blacklist tables
python manage.py collectstatic --noinput
python manage.py createsuperuser
```

Then seed the RBAC tables — **registration is broken until this is done**. Public
signup assigns the `student` role by looking it up by code, and errors clearly if
it is absent. Check what exists:

```bash
python manage.py shell -c "from accounts.models import Role, Permission; print(list(Role.objects.values_list('id','name','code'))); print(Permission.objects.count())"
```

If the `student` role is missing, create it (and the `super_admin` role) before
letting anyone sign up. Check `import_data/` for an existing seeding command first.

---

## 5. Decisions left for you in the code

- [x] ~~Wire up the CSRF protection.~~ **Done.** It ended up as middleware
      (`accounts.csrf.CsrfCookieAuthMiddleware`, already in `MIDDLEWARE`) rather
      than a permission class, because nearly every viewset here overrides
      `permission_classes` and so would not have inherited it. Verified against
      10 cases: anonymous public POSTs pass, cookie-authenticated writes from an
      untrusted or missing origin are refused, the Django admin is unaffected.
      Nothing for you to do — but if you later relax `AUTH_COOKIE_SAMESITE` to
      `None`, this is the only thing standing between you and CSRF, so don't
      remove it.

- [ ] **Seed permission codes for the content apps, or accept `is_staff` gating.**
      `news`, `branches`, `activities`, `public_courses` and the five `forms`
      viewsets still gate writes on DRF's `IsAdminUser` (i.e. `is_staff`), which
      bypasses this project's own `HasPermissionCode` RBAC. This was left as-is
      deliberately: `import_data/permissions.json` has no seeded codes for these
      domains, so switching them over would have invented codes that no role
      grants and locked your admins out of their own site. To finish the job,
      seed codes along the lines of `NEWS_MANAGE`, `BRANCH_MANAGE`,
      `ACTIVITY_MANAGE`, `PUBLIC_COURSE_MANAGE`, `PUBLIC_FORM_MANAGE`, attach them
      to the appropriate roles, then flip those viewsets over.

- [ ] **Enable the Content-Security-Policy.** A drafted policy sits commented out
      at the top of the frontend `next.config.ts`, covering Turnstile, the API
      origin, and the R2/Cloudinary image hosts. It was left disabled because a
      wrong CSP white-screens the entire site rather than degrading, and App
      Router's inline bootstrap scripts need verifying against a real production
      build. To enable: run `npm run build && npm start`, uncomment the policy,
      and walk the app with the browser console open for CSP violations. The
      other security headers (HSTS, nosniff, Referrer-Policy, X-Frame-Options,
      Permissions-Policy) are already live.
- [ ] **`payments/` and `enrollments/` apps** are dead code — commented out of
      `INSTALLED_APPS` and `urls.py`, but `payments/` still has 2 migrations and
      pulls in the `sslcommerz-lib` dependency. Decide: finish them, or delete them.
      I left them untouched rather than guess.
- [ ] **`Role.save()` recomputes `code` from `name` on every save**, so renaming the
      `student` or `super_admin` role through the admin silently changes its code —
      which would break public registration (it looks the student role up by code)
      and the bulk-delete guards that protect those two roles. Needs a model change
      plus a migration; left alone deliberately. Decide whether to make `code` write-
      once, or to protect those roles from renaming.
      Related: `User.has_role_code()` and `is_super_admin` filter on `name` while the
      rest of the codebase keys off `code`. Worth unifying, but it changes
      authorization semantics, so it wants a deliberate pass rather than a drive-by.
- [ ] **Backups.** Nothing here sets up database backups. Turn on
      point-in-time-recovery / automated snapshots at your Postgres provider before
      real data lands.
- [ ] **Error tracking.** Logging now goes to stdout with a sane format, but there
      is no Sentry or equivalent. With `DEBUG=False` an unhandled 500 leaves no
      trace beyond the container log.

---

## 6. Not done, by your instruction

**CI/CD.** `.github/workflows/deploy-dev.yml` was left as-is. Note for when you come
back to it: it triggers on `pull_request`, which means **any pull request — including
from a fork — builds that branch's code and SSHes it onto your server with production
secrets**. Change the trigger to `push` before you use it. It also references
`app_blue`/`app_green` compose services that do not exist in the committed
`docker-compose.yml`, and its health check is `sleep 15`.

---

## 7. Verify after deploying

- [ ] `curl -I https://api.example.com/api/...` returns HSTS and `X-Content-Type-Options`
- [ ] `https://api.example.com/api/schema/swagger-ui/` is **not** publicly reachable
      (it is now gated behind `EXPOSE_API_DOCS` and staff-only permissions)
- [ ] Log in on the real domain, then hard-refresh a protected route — it must stay
      logged in. This is the single most likely thing to still be broken, because it
      depends on the cookie domain decision in §2.
- [ ] Log out, then confirm the back button does not restore an authenticated view.
- [ ] Register a new account and confirm it lands with the student role, not blank.
- [ ] Trigger a password reset end to end.
- [ ] As a student account, confirm `GET /api/courses/contents/` returns only content
      for courses that account is enrolled in. This was the most serious hole found —
      it previously returned every course's content to any logged-in user.
