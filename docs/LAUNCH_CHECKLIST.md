# Raouia Academy — Launch checklist

## 1. Server (Algerian VPS)
- **With Dokploy:** create a Compose app from `github.com/Aizen00Rayen/raouia_academy` (branch `main`), add the variables from `.env.example` in its Environment tab, and add the domain.
- **Without Dokploy:** `sudo bash deploy.sh`. It creates `.env` with random secrets, and starts Traefik + Let's Encrypt from `docker-compose.standalone.yml` (set `ACME_EMAIL` first).

## 2. `.env` values to fill in
- **Required:** `SITE_DOMAIN`, `DB_PASSWORD` and `SECRET_KEY` (deploy.sh generates these two), and a random `DJANGO_ADMIN_URL`.
- **SMTP (needed for password reset):** `EMAIL_HOST`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL`.
- **Optional:** `GOOGLE_OAUTH_CLIENT_ID` / `_SECRET` and `VITE_GOOGLE_CLIENT_ID` (add the domain to the Google client's JavaScript origins), and `VITE_META_PIXEL_ID`.
- **Rotate theBequer's secrets.** The old theBequer history contains a real DB password and SECRET_KEY: change them anywhere they are still used.

## 2b. Arabic font (licensed, not in git)
- The site's Arabic typeface is **Tajarib Taweel** (Ahmed Elgharib, Harf Library: "All Rights Reserved"). Confirm the web licence with Harf Library before launch.
- The five `.woff2` files (`tajarib-taweel-{light,regular,medium,bold,black}.woff2`) are **ignored by git** (the repository is public). Upload them once to the server, outside the checkout:
  ```bash
  ssh root@SERVER "mkdir -p /opt/raouia-academy-assets/fonts/tajarib"
  scp frontend/public/fonts/tajarib/*.woff2 root@SERVER:/opt/raouia-academy-assets/fonts/tajarib/
  ```
  `deploy.sh` copies them into `frontend/public/fonts/tajarib/` before every build (another folder: `FONT_DIR=...`), and warns when they are missing.
- **With Dokploy** (it builds from its own checkout): before each deploy, copy them into the app's `frontend/public/fonts/tajarib/`, or add that copy as a pre-deploy command.
- Without them the site still works and falls back to Tajawal / El Messiri.

## 3. First run
```bash
docker compose exec backend python manage.py bootstrap_academy --admin-email <your e-mail> --price <DZD>
```
Then, in `/admin-login` → admin dashboard:
1. Enable 2FA (Settings). Ask the manager and each confirmatrice to enable it too (Security, in their space).
2. In the Orders tab, enter Raouia's CCP / BaridiMob details.
3. In Course, open the draft course, upload the 8 lessons (assign their modules) and the PDF book, check the three offers (course 15,000 / + book 18,000 / + book and one month of follow-up 25,000 DA; an empty price takes an offer off sale), keep it featured, then publish.
4. Optionally make one or more managers in the Users tab.
5. Messages are on: students write to Raouia from their space ("رسائلي"), and she answers from the dashboard's Messages section.
6. Copy Raouia's stamp to `backend/courses/certificate_assets/stamp.png` and redeploy.

## 4. Funnel page and CRM
- DNS: an `A` record for `FUNNEL_DOMAIN` (default `funnel.raouia.makeup`) to the same server. Traefik serves it from the same container and issues its certificate.
- Admin dashboard → CRM → Team: create one account per confirmatrice (they sign in at `/login` and only see the CRM). Make the manager's account a manager in Students.
- Team → settings: check auto-assignment and edit the WhatsApp message (`{name}`, `{agent}`, `{link}`).
- Point the Instagram bio and ads at `https://funnel.raouia.makeup/?utm_source=instagram&utm_campaign=<name>`: the source and campaign show in the CRM statistics.
- Smoke test: fill the form from a phone → the lead appears for a confirmatrice → "Send link" opens WhatsApp with the checkout link → order with that link → approve → the lead shows "paid" and counts for her.

## 5. Domain cut-over from Shopify
- Point DNS for `academy.raouia.makeup` (and `www`) to the server and wait for HTTPS.
- Old links (`/products/...`, `/collections/...`) already redirect to `/courses`. Update `nginx.conf` to point them at `/courses/<id>` once the course id is known.

## 6. Smoke test after deploy
- Pages: home, course, about, FAQ, contact (AR + FR, phone).
- Accounts: sign up, log in, forgot password (an e-mail arrives).
- One real order: CCP transfer → receipt upload → approve → lessons play with the watermark → PDF opens → certificate.
- `curl -I https://<domain>/` shows the security headers. `/media/payment_receipts/x` returns 404.

## 7. Security status (27/11/2026, updated 02/12/2026)
- **Hardening pass (02/12/2026):** 2FA for every staff role and on the normal login page; Google sign-in refused for staff (it would skip the second factor); the Django admin off unless `DJANGO_ADMIN_ENABLED=True`; funnel re-submissions only fill empty fields (a stranger who knows a phone number cannot rewrite that lead); CRM statistics capped to one year per request; notes rate-limited; pool claims locked against races.
- `pip-audit` and `npm audit` (including build tools, after upgrading Vite 6 and Vitest 4): no known vulnerabilities (02/12/2026).
- `manage.py check --deploy`: only HSTS and the HTTPS redirect are flagged. Both are handled by nginx (HSTS header) and Traefik (redirect).
- 129 backend tests cover access control, payments, receipts, accounts, sessions, the inbox, the dashboard, the CRM (permissions, de-duplication, assignment, history, statistics, attribution) and the setup command.
- **Hardening pass (01/12/2026):**
  - DRF denies by default: every public endpoint opts in with `AllowAny`.
  - API responses are sent with `Cache-Control: no-store`.
  - Public course data no longer carries account usernames or review fields.
  - Course comments are readable and writable only by people with access to the course, and show display names.
  - A draft course's free preview video is private until the course is published.
  - Pre-registration takeover is closed: when a verified Google account links to an existing password account, that password is removed and every device is signed out.
  - nginx accepts PDF guide uploads up to 100 MB, on that route only.
  - No raw SQL, shell, `eval` or HTML-injection sinks were found in the backend or the frontend.
- **Production smoke test (28/11/2026), local Docker Compose with the real images, DEBUG off, gunicorn behind nginx:**
  - **Boot:** clean first boot from empty volumes (no restart), both containers healthy, `bootstrap_academy` run twice.
  - **Pages and API:** all pages answer 200; API through nginx; the draft course stays hidden.
  - **Old Shopify links:** redirect to a relative `/courses`.
  - **Blocked:** private media paths, dotfiles and the default `/admin/` return 404; a foreign Host header gets 400; all 4 security headers are on every route; the refresh cookie is `HttpOnly; Secure; SameSite=Strict`.
  - **Full order:** sign-up → login by e-mail → order with a photo receipt → receipt served back through `X-Accel-Redirect` (refused without the signed token) → approval → enrollment.
- **Fixed by that test:**
  - A first-boot crash: nginx's mount reset the empty static volume's owner, so `collectstatic` failed once. Fixed by creating the mount points with uid 1000 in the nginx image.
  - Missing container health checks: OCI image exports drop `HEALTHCHECK`. Now declared in compose, using `backend/healthcheck.py`.
  - The gunicorn control-socket error: `/app` is now owned by `app`.
  - The nginx resolver was hard-coded to Docker's `127.0.0.11`. It is now taken from the container's DNS, so it also works on Podman.
  - Redirects were built as absolute `http://` URLs behind Traefik: `absolute_redirect off`.
- **Still to do on the server:** backups (Postgres volume + `media_volume`).
