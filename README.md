<div align="center">

<img src="frontend/src/assets/brand/raouia-mark.png" alt="" width="72" />

# Raouia Academy

**The online makeup academy of Raouia Djendi, bridal makeup artist and trainer.**
Arabic-first (Algerian Darija) with French, built for students who arrive from Instagram on a phone.

</div>

---

## What it does

**For students**
- Course pages with the lesson list, a free preview lesson, FAQ, and checkout.
- **Payment by CCP / BaridiMob.** The student sees the amount and the account, uploads a photo or PDF of the transfer receipt, and gets an order reference. The course opens as soon as the receipt is approved. Card payment (Chargily) is planned.
- **Student space:**
  - lessons grouped by module, with progress and "continue where I stopped"
  - downloadable PDFs (Raouia's guide)
  - purchase history with each order's status
  - a participation certificate (PDF) once every lesson is watched
- **Accounts:** e-mail + password or one-tap Google sign-in, and password reset by e-mail. At most **2 devices** are signed in per account.

**For Raouia's team**
- **Admin dashboard:**
  - courses, modules, lessons (video upload) and PDF supports
  - orders to review, and the CCP details shown to buyers
  - users and roles, coupons, payments report (Excel / PDF), complaints and comments, statistics
  - 2FA for admins
- **Managers:** a role that only reviews orders (receipt preview, approve or reject with a reason), on its own `/orders` page.

**Protection**
- **Videos, PDFs and receipts are never public files.** The API hands out short-lived links signed for one user and one file, and nginx streams the file through an internal location (`X-Accel-Redirect`).
- **Every video shows the student's name as a watermark.**
- **Access control** checks enrollment, ownership and roles on the server for every request. The price is always computed by the server.
- **Hardened deployment:**
  - security headers and a strict CSP
  - HttpOnly refresh cookie
  - rate limits and login lockout
  - upload validation (real file type, size, images re-encoded without metadata)
  - non-root containers, and dependencies pinned by hash

## Tech stack

| Part | Tools |
|---|---|
| Backend | Django 6, Django REST Framework, SimpleJWT, PostgreSQL 15, Gunicorn, Pillow / ReportLab (certificates, reports) |
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, shadcn/ui, i18next (Arabic RTL + French), framer-motion |
| Infrastructure | Docker Compose, nginx, Traefik (Dokploy) with Let's Encrypt |

## Repository layout

```text
backend/
  raouia_academy/     Django project: settings, URLs, WSGI/ASGI
  courses/            courses, modules, lessons, attachments, orders/payments,
                      certificates, protected media, bootstrap_academy command
  users/              accounts, Google sign-in, sessions limit, 2FA, roles
  brand/              inherited brand-request form (switched off)
  healthcheck.py      container health check
frontend/
  src/config/brand.ts brand name, contacts, social links, feature switches
  src/content/        course preview content (lessons, testimonials)
  src/i18n/           Arabic and French texts
  src/pages, components, lib
  nginx.conf          production nginx (rendered from a template at start)
docs/
  RAOUIA_REBRAND_PLAN.md   what was built, phase by phase, and why
  LAUNCH_CHECKLIST.md      step-by-step go-live guide
docker-compose.yml            production stack (db, backend, frontend)
docker-compose.standalone.yml Traefik + Let's Encrypt for servers without Dokploy
deploy.sh                     plain-VPS deployment script
```

## Run it locally

Backend (SQLite by default):

```bash
cd backend
python3 -m venv venv && . venv/bin/activate
pip install -r requirements.txt
export SECRET_KEY=$(python3 -c "import secrets; print(secrets.token_urlsafe(64))") DEBUG=True
python manage.py migrate
python manage.py createcachetable
python manage.py bootstrap_academy --admin-email you@example.com
python manage.py runserver
```

Frontend (Vite proxies `/api` and `/media` to `127.0.0.1:8000`):

```bash
cd frontend
npm ci
npm run dev
```

Then open the URL Vite prints. The admin signs in at `/admin-login`. Without SMTP settings, password-reset e-mails are printed in the backend console.

## Configuration

Copy `.env.example` to `.env`. The main variables:

| Variable | Purpose |
|---|---|
| `SECRET_KEY`, `DB_PASSWORD` | Required; the backend refuses to start with a weak key |
| `SITE_DOMAIN`, `BRAND_NAME` | Domain (hosts, CORS, CSRF, routing) and brand name |
| `DJANGO_ADMIN_URL` | Hard-to-guess path for the Django admin |
| `EMAIL_HOST`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` | SMTP for password reset |
| `MAX_ACTIVE_SESSIONS` | Devices signed in per account (default 2) |
| `GOOGLE_OAUTH_CLIENT_ID` / `_SECRET`, `VITE_GOOGLE_CLIENT_ID` | Optional Google sign-in |
| `VITE_META_PIXEL_ID` | Optional Meta Pixel (off when empty) |

The CCP / BaridiMob account shown to buyers is set from the admin dashboard (Orders tab), not in `.env`.

## Deploy

Follow **[docs/LAUNCH_CHECKLIST.md](docs/LAUNCH_CHECKLIST.md)**:

- **With Dokploy:** a Compose app from this repository.
- **Without Dokploy:** `sudo bash deploy.sh`.

Then run `bootstrap_academy` for the first accounts and the draft course.

## Tests

```bash
cd backend && python manage.py test     # access control, payments, receipts, accounts, sessions, certificates
cd frontend && npx tsc --noEmit -p tsconfig.app.json && npm run build && npx vitest run
```

## Main API routes

| Method | Route | Who |
|---|---|---|
| `GET` | `/api/courses/`, `/api/courses/<id>/` | Public (published courses) |
| `POST` | `/api/auth/register/`, `/api/auth/login/`, `/api/auth/google/` | Public |
| `POST` | `/api/auth/password/forgot/`, `/api/auth/password/reset/` | Public |
| `GET` | `/api/payment/ccp-details/` | Public |
| `POST` | `/api/payment/orders/` | Signed-in student (with the receipt) |
| `GET` | `/api/payment/my-payments/` | Signed-in student |
| `GET` | `/api/payment/orders/review/` | Admin, manager |
| `POST` | `/api/payment/orders/<id>/approve/`, `/reject/` | Admin, manager |
| `GET` | `/api/video-lessons/<id>/stream/`, `/api/course-attachments/<id>/download/` | Enrolled student (signed link) |
| `GET` | `/api/courses/<id>/certificate/` | Student who finished the course |

## Credits

Built by **HOUARI A. Rayen** and the **Spectra Team** (Spectra Agency, Yanova Solutions) for Raouia Academy, starting from the team's earlier e-learning platform.
Course content, images and brand belong to Raouia Academy.
