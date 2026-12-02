<p align="center">
  <img src="docs/screenshots/banner.jpg" alt="Raouia Academy — من الصفر إلى الاحتراف في عالم المكياج" width="100%">
</p>

<p align="center">
  <b>The online makeup academy of Raouia Djendi, bridal makeup artist and trainer.</b><br>
  Arabic-first (Algerian Darija) with French, designed for students arriving from Instagram on their phone.
</p>

<p align="center">
  <img alt="Django 5.2" src="https://img.shields.io/badge/Django-5.2-0C4B33?logo=django&logoColor=white">
  <img alt="React 18" src="https://img.shields.io/badge/React-18-20232A?logo=react&logoColor=61DAFB">
  <img alt="TypeScript 5" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white">
  <img alt="Tailwind CSS 3" src="https://img.shields.io/badge/Tailwind_CSS-3-0F172A?logo=tailwindcss&logoColor=38BDF8">
  <img alt="PostgreSQL 15" src="https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white">
  <img alt="Docker Compose" src="https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white">
  <img alt="Languages: Arabic and French" src="https://img.shields.io/badge/i18n-AR%20(RTL)%20%2B%20FR-5A1A2B">
</p>

<p align="center">
  <a href="#features">Features</a> &nbsp;|&nbsp;
  <a href="#funnel-and-crm">Funnel &amp; CRM</a> &nbsp;|&nbsp;
  <a href="#screenshots">Screenshots</a> &nbsp;|&nbsp;
  <a href="#how-a-purchase-works">How a purchase works</a> &nbsp;|&nbsp;
  <a href="#quick-start">Quick start</a> &nbsp;|&nbsp;
  <a href="#deployment">Deployment</a> &nbsp;|&nbsp;
  <a href="#security">Security</a>
</p>

<br>

<p align="center">
  <img src="docs/screenshots/home.jpg" alt="Raouia Academy home page" width="100%">
</p>

## Features

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>For students</h3>
      <ul>
        <li>Course page with lesson list, free preview lesson, FAQ</li>
        <li>Checkout by <b>CCP / BaridiMob</b> with receipt upload</li>
        <li>Lessons grouped by module, progress, "continue where I stopped"</li>
        <li>Downloadable PDF guide</li>
        <li>Participation certificate after the last lesson</li>
        <li>Purchase history with each order's status</li>
      </ul>
    </td>
    <td width="33%" valign="top">
      <h3>For Raouia</h3>
      <ul>
        <li>Overview: revenue, students, completion, how far students get lesson by lesson</li>
        <li><b>Messages</b>: a private thread with every student; write to anyone, answer everyone</li>
        <li>Order review: see the receipt, approve or refuse with a reason</li>
        <li>Course studio: lessons with upload progress, modules, PDF supports, price, publish</li>
        <li>Lesson questions, coupons, revenue reports (Excel, PDF)</li>
        <li><b>Manager</b> role that only reviews orders; admin 2FA, audit log</li>
      </ul>
    </td>
    <td width="33%" valign="top">
      <h3>Built in</h3>
      <ul>
        <li>Arabic RTL and French, Darija copy</li>
        <li>E-mail + password or one-tap Google sign-in</li>
        <li>Password reset by e-mail</li>
        <li>At most <b>2 devices</b> per account</li>
        <li>Watermarked, signed-link video streaming</li>
        <li>Optional Meta Pixel, SEO metadata, sitemap</li>
      </ul>
    </td>
  </tr>
</table>

## Screenshots

<p align="center">
  <img src="docs/screenshots/mobile.jpg" alt="Home, checkout and lesson player on a phone" width="100%">
  <br><sub>On a phone: home page, CCP / BaridiMob checkout with receipt upload, lesson player with modules and the PDF guide.</sub>
</p>

<p align="center">
  <img src="docs/screenshots/lessons.jpg" alt="The eight lessons of the course" width="100%">
  <br><sub>The programme section: Raouia's eight lessons with their real lengths.</sub>
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/course.jpg" alt="Course page"><p align="center"><sub>Course page and purchase card</sub></p></td>
    <td width="50%"><img src="docs/screenshots/player.jpg" alt="Student lesson player"><p align="center"><sub>Student space: lessons by module, watermark on the video</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin-overview.jpg" alt="Admin overview"><p align="center"><sub>Raouia's overview: the month at a glance and what is waiting</sub></p></td>
    <td width="50%"><img src="docs/screenshots/certificate.jpg" alt="Participation certificate"><p align="center"><sub>Generated participation certificate (Arabic and French)</sub></p></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/admin-inbox.jpg" alt="Messages between Raouia and her students" width="100%">
  <br><sub>Messages: every student has a private thread with Raouia; she can write to anyone and answer everyone.</sub>
</p>

## Funnel and CRM

Instagram and ad traffic lands on a sales page served on its own host
(`funnel.<domain>`). Visitors leave their name and phone; each lead is handed to
a **confirmatrice**, who calls, writes on WhatsApp, sends her personal checkout
link and drags the lead across the pipeline. When the order is approved, the
sale is credited to her. Raouia sees and changes everything from her dashboard;
the manager sees the whole team's numbers. Full plan:
[docs/CRM_FUNNEL_PLAN.md](docs/CRM_FUNNEL_PLAN.md).

<table>
  <tr>
    <td width="30%"><img src="docs/screenshots/funnel-hero.jpg" alt="Funnel page on a phone"><p align="center"><sub>Funnel page on a phone</sub></p></td>
    <td width="70%"><img src="docs/screenshots/crm-pipeline.jpg" alt="CRM pipeline"><p align="center"><sub>Pipeline: drag a lead to its new status (mouse, touch or keyboard)</sub></p></td>
  </tr>
  <tr>
    <td width="30%"><img src="docs/screenshots/funnel-form.jpg" alt="Funnel form"><p align="center"><sub>The form</sub></p></td>
    <td width="70%"><img src="docs/screenshots/crm-stats.jpg" alt="Team statistics"><p align="center"><sub>Team statistics: who brought who</sub></p></td>
  </tr>
</table>

| Role | Sees |
|---|---|
| Confirmatrice | `/crm`: her leads and the unassigned pool, call / WhatsApp / send link, notes, call-backs, her own numbers |
| Manager | `/crm`: every lead, reassignment, team statistics, CSV export, and CCP order review |
| Admin (Raouia) | Admin dashboard → CRM: everything above, plus team accounts, auto-assignment and the WhatsApp message |

## How a purchase works

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant W as Raouia Academy
    actor R as Admin or manager
    S->>W: Opens the course and taps "سجّلي في الدورة"
    W-->>S: Amount (computed by the server) and the CCP / BaridiMob account
    Note over S: Transfers the money by CCP or BaridiMob
    S->>W: Uploads the receipt (photo or PDF)
    W-->>S: Order reference, status "under review"
    W->>R: Order appears in the review list
    R->>W: Checks the receipt, then approves (or refuses with a reason)
    W-->>S: Course opens in her space (or she sees the reason)
```

Card payment through Chargily is planned and will plug into the same order flow.

## Architecture

```mermaid
flowchart LR
    U([Browser]) -->|HTTPS| T[Traefik<br>Let's Encrypt]
    T --> N[nginx<br>React app, security headers, rate limits]
    N -->|/api| D[Django + DRF<br>Gunicorn]
    D --> P[(PostgreSQL)]
    D -.->|X-Accel-Redirect| N
    N -->|internal location| M[(Protected media:<br>videos, PDFs, receipts)]
```

Private files are never served from a public URL. The API hands out short-lived links signed for one user and one file. nginx then streams the file from an internal location once Django has checked access.

## Quick start

<details open>
<summary><b>Backend</b> (Python 3.12, SQLite by default)</summary>

```bash
cd backend
python3 -m venv venv && . venv/bin/activate
pip install -r requirements.txt
export SECRET_KEY=$(python3 -c "import secrets; print(secrets.token_urlsafe(64))") DEBUG=True
python manage.py migrate
python manage.py createcachetable
python manage.py bootstrap_academy --admin-email you@example.com   # Raouia's admin account, draft course
python manage.py runserver
```
</details>

<details open>
<summary><b>Frontend</b> (Node 20+)</summary>

```bash
cd frontend
npm ci
npm run dev      # Vite proxies /api and /media to 127.0.0.1:8000
```
</details>

The admin signs in at `/admin-login`. Without SMTP settings, password-reset e-mails are printed in the backend console.

## Configuration

Copy `.env.example` to `.env`.

| Variable | Purpose |
|---|---|
| `SECRET_KEY`, `DB_PASSWORD` | Required. The backend refuses to start with a weak key. |
| `SITE_DOMAIN`, `BRAND_NAME` | Domain (allowed hosts, CORS, CSRF, routing) and brand name |
| `FUNNEL_DOMAIN` | Host of the sales page, e.g. `funnel.raouia.makeup` (needs its own DNS record) |
| `INSTRUCTOR_NAME` | The instructor shown on courses and certificates and as the sender of messages (default `Raouia Djendi`) |
| `DJANGO_ADMIN_URL`, `DJANGO_ADMIN_ENABLED` | The Django admin is **off** in production (it has no second factor). Set `DJANGO_ADMIN_ENABLED=True` only when needed; it then lives on the hard-to-guess path, e.g. `ra-admin-3f9c1a/` |
| `EMAIL_HOST`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` | SMTP for password reset |
| `MAX_ACTIVE_SESSIONS` | Devices signed in per account (default `2`) |
| `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `VITE_GOOGLE_CLIENT_ID` | Optional Google sign-in |
| `VITE_META_PIXEL_ID` | Optional Meta Pixel (off when empty) |

The CCP / BaridiMob account shown to buyers is set in the admin dashboard (Orders tab), not in `.env`. Brand texts, contacts and feature switches live in [`frontend/src/config/brand.ts`](frontend/src/config/brand.ts).

## Deployment

Step-by-step guide: **[docs/LAUNCH_CHECKLIST.md](docs/LAUNCH_CHECKLIST.md)**.

| Server | How |
|---|---|
| With **Dokploy** | Create a Compose app from this repository and set the variables in its Environment tab. |
| Plain VPS | `sudo bash deploy.sh`. It creates `.env` with random secrets and runs Traefik + Let's Encrypt from `docker-compose.standalone.yml`. |

Then run `docker compose exec backend python manage.py bootstrap_academy --admin-email …`, enter the CCP details, upload the lessons and publish the course.

## Security

- **Access control** is checked on the server for every request: enrollment, ownership, roles. Prices are always computed by the server.
- **Private media:** videos, PDFs and receipts go only through signed links bound to one user and one file. A visible watermark carries the student's name.
- **Accounts:**
  - an HttpOnly, Secure, SameSite=Strict refresh cookie
  - 15-minute access tokens
  - login lockout and rate limits
  - a 2-device limit
  - admin 2FA
- **Uploads:** the real file type is checked, images are re-encoded without metadata, and sizes are capped.
- **Staff accounts:** two-factor authentication (TOTP) for the admin, managers and confirmatrices; staff cannot sign in with Google, so the second factor cannot be skipped. The Django admin is off in production.
- **Funnel and CRM:** honeypot, per-IP rate limits (Django and nginx), phone validation, re-submissions that can never overwrite a lead, confirmatrices limited to their own leads, every change kept in the lead's history.
- **Web:** a strict CSP and security headers, and old Shopify links redirected.
- **Containers:**
  - backend runs as a non-root user
  - Python dependencies pinned by hash
  - health checks
  - database only on the internal network
- **Verified:** `pip-audit` and `npm audit` report no known vulnerabilities, and a production smoke test passed. Details in the launch checklist.

## Testing

```bash
cd backend && python manage.py test
cd frontend && npx tsc --noEmit -p tsconfig.app.json && npm run build && npx vitest run
```

The backend suite covers access control, payments and receipts, accounts and sessions, media access, certificates and the setup command.

<details>
<summary><b>Project structure</b></summary>

```text
backend/
  raouia_academy/        Django project: settings, URLs, WSGI/ASGI
  courses/               courses, modules, lessons, attachments, orders, coupons,
                         certificates, protected media, bootstrap_academy command
  users/                 accounts, Google sign-in, session limit, 2FA, roles
  crm/                   funnel leads, pipeline, assignment, statistics, attribution
  healthcheck.py         container health check
frontend/
  src/config/brand.ts    brand name, contacts, social links, feature switches
  src/content/           course preview content (lessons, testimonials)
  src/i18n/              Arabic and French texts
  src/admin/             Raouia's dashboard (overview, inbox, course studio, ...)
  src/crm/               CRM board, lead drawer, statistics, team (staff app at /crm)
  src/funnel/            the sales page and its form
  src/pages, components  React app
  nginx.conf             production nginx (template rendered at start)
docs/
  LAUNCH_CHECKLIST.md    go-live guide
  RAOUIA_REBRAND_PLAN.md how the platform was built, phase by phase
  screenshots/           images used in this README
docker-compose.yml             production stack (db, backend, frontend)
docker-compose.standalone.yml  Traefik + Let's Encrypt without Dokploy
deploy.sh                      plain-VPS deployment script
```
</details>

<details>
<summary><b>Main API routes</b></summary>

| Method | Route | Who |
|---|---|---|
| `GET` | `/api/courses/`, `/api/courses/<id>/` | Public (published courses) |
| `POST` | `/api/auth/register/`, `/api/auth/login/`, `/api/auth/google/` | Public |
| `POST` | `/api/auth/password/forgot/`, `/api/auth/password/reset/` | Public |
| `GET` | `/api/payment/ccp-details/` | Public |
| `POST` | `/api/payment/orders/` | Signed-in student, with the receipt |
| `GET` | `/api/payment/my-payments/` | Signed-in student |
| `GET` | `/api/payment/orders/review/` | Admin, manager |
| `POST` | `/api/payment/orders/<id>/approve/`, `/reject/` | Admin, manager |
| `GET` | `/api/video-lessons/<id>/stream/`, `/api/course-attachments/<id>/download/` | Enrolled student (signed link) |
| `GET` | `/api/courses/<id>/certificate/` | Student who finished the course |
| `GET` `POST` | `/api/inbox/` | Signed-in member: own thread with Raouia |
| `GET` | `/api/admin/inbox/`, `/api/admin/inbox/<id>/` | Admin |
| `POST` | `/api/admin/inbox/start/`, `/api/admin/inbox/<id>/send/` | Admin |
| `GET` | `/api/admin/dashboard/` | Admin |
| `POST` | `/api/funnel/leads/` | Public, rate-limited |
| `GET` `POST` | `/api/crm/leads/`, `GET` `PATCH` `DELETE` `/api/crm/leads/<id>/` | Confirmatrice (own + pool), manager, admin (delete) |
| `POST` | `/api/crm/leads/<id>/notes/`, `/api/crm/leads/<id>/assign/` | CRM roles (reassign: manager, admin) |
| `GET` | `/api/crm/stats/`, `/api/crm/export/` | CRM roles (export: manager, admin) |
| `GET` `POST` `PATCH` | `/api/crm/team/`, `/api/crm/settings/` | Manager (read), admin |
</details>

## Credits

Designed and built by **HOUARI A. Rayen** and the **Spectra Team** ([Spectra Agency](https://spectraagency.tech), Yanova Solutions) for Raouia Academy.

Course content, images, testimonials and the Raouia brand belong to Raouia Academy. All rights reserved.
