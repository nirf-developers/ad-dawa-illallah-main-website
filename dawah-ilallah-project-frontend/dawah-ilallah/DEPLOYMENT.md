# Frontend deployment — settings and options

Next.js 16 (App Router, next-intl `en`/`bn`). It needs **Node.js ≥ 20.9** and talks to the
Django API (see the backend repo's `DEPLOYMENT.md`).

The examples use `example.com` for this site and `api.example.com` for the API. **Both must be
subdomains of the same parent domain**: login uses cookies set by the API on `.example.com`
that the Next.js middleware here must be able to read.

---

## 1. Environment variables

`NEXT_PUBLIC_*` values are **inlined at build time** — change them, then rebuild/redeploy.

| Variable | Production value | Used for |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `https://api.example.com/api` | every browser request to the API |
| `API_INTERNAL_URL` | usually the same as above (see note) | server-side fetches (public course pages, news, sitemap) |
| `NEXT_PUBLIC_SITE_URL` | `https://example.com` | canonical URLs, sitemap, Open Graph, hreflang |
| `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY` | your Turnstile **site** key | login, sign-up and public forms (secret key goes in the backend `.env`) |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | only if you still use the legacy Cloudinary uploader | optional |

`API_INTERNAL_URL`: if the frontend runs on the **same VPS** as the API you may point it at
`http://127.0.0.1:8000/api` to skip the public round trip — then add `127.0.0.1` to the
backend's `ALLOWED_HOSTS`, otherwise Django answers `400`. When in doubt, use the public URL.

### Matching settings on the backend (`.env`)

| Backend variable | Value |
|---|---|
| `CORS_ALLOWED_ORIGINS` / `CSRF_TRUSTED_ORIGINS` | `https://example.com,https://www.example.com` |
| `AUTH_COOKIE_DOMAIN` | `.example.com` |
| `AUTH_COOKIE_SECURE` / `AUTH_COOKIE_SAMESITE` | `True` / `Lax` |
| `FRONTEND_URL` | `https://example.com` |
| `CLOUDFLARE_TURNSTILE_SECRET_KEY` | the secret for the site key above |

In the Cloudflare Turnstile dashboard, add `example.com` (and `www.example.com`) to the widget's
hostnames.

### Images

`next.config.ts` → `images.remotePatterns` allows `*.r2.dev`, `*.r2.cloudflarestorage.com`,
`res.cloudinary.com` and `fastly.picsum.photos`. If the backend's `AWS_S3_PUBLIC_URL` uses a
custom domain (e.g. `files.example.com`), add it there before building, or uploaded images
won't render.

---

## 2. Option A — Vercel (recommended)

1. Import the GitHub repo in Vercel. **Root directory:** the repo root (it holds `package.json`).
2. Framework preset **Next.js**; build command `next build`, install `npm ci`
   (defaults are fine). Node.js version **20.x or 22.x** (Project → Settings → General).
3. Add the environment variables from §1 for **Production** (and Preview, pointing at a
   staging API if you have one).
4. Domains: add `example.com` and `www.example.com`; choose one as primary and redirect the other.
5. Deploy. Then sign in and check that a protected page (e.g. `/en/dashboard`) stays signed in
   after a refresh — if it bounces to login, `AUTH_COOKIE_DOMAIN` on the backend is wrong.

Preview deployments get `*.vercel.app` URLs, which are **not** under your domain, so login
cookies won't work there. Use a preview domain like `preview.example.com` or test signed-in
flows on production/staging only.

## 3. Option B — same VPS as the API (Node + PM2 + nginx)

```bash
# Node 22 + PM2
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs && sudo npm i -g pm2

cd /srv/dawah
git clone https://github.com/hxn999/dawah-ilallah-project-frontend.git frontend
cd frontend
git checkout <branch-or-tag-to-deploy>

cat > .env.production.local <<'EOF'
NEXT_PUBLIC_API_URL=https://api.example.com/api
API_INTERNAL_URL=https://api.example.com/api
NEXT_PUBLIC_SITE_URL=https://example.com
NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY=your-site-key
EOF

npm ci
npm run build
pm2 start npm --name dawah-frontend -- start -- -p 3000 -H 127.0.0.1
pm2 save && pm2 startup            # run the command it prints, so it restarts on reboot
```

nginx (`/etc/nginx/sites-available/example.com`):

```nginx
server {
    listen 80;
    server_name example.com www.example.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }

    # Hashed build assets never change - let browsers cache them.
    location /_next/static/ {
        proxy_pass http://127.0.0.1:3000;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/example.com /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d example.com -d www.example.com
```

Update:

```bash
cd /srv/dawah/frontend
git pull && npm ci && npm run build && pm2 restart dawah-frontend
```

`npm run build` needs ~1.5 GB of free RAM; on a small VPS add swap
(`sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile`).

---

## 4. After deploying — smoke test

- [ ] `/` and `/bn`, `/en` load; language switch works; `/course` lists courses (server-side API fetch works).
- [ ] Sign in → `/en/dashboard`; refresh stays signed in; sign out works.
- [ ] As a student: sidebar shows only learning items; `/en/user-management` shows "You don't have access".
- [ ] Browser console: no CORS errors, no `MISSING_MESSAGE` errors.
- [ ] `https://example.com/sitemap.xml` and `/robots.txt` use the production domain.
- [ ] Response headers include `Strict-Transport-Security` and `X-Frame-Options: DENY` (from `next.config.ts`).

## 5. Notes

- **Content-Security-Policy** is drafted but commented out in `next.config.ts`; enable it only
  after testing a production build with the console open.
- The `/verify/<code>` certificate page, `/course`, news and the join/consultancy forms are public;
  everything else requires sign-in (deny-by-default in `middleware.ts`).
- Translations live in `messages/{en,bn}.json` and `messages/{en,bn}/<feature>.json`; a missing
  key shows up as a `MISSING_MESSAGE` console error and the raw key on screen.
