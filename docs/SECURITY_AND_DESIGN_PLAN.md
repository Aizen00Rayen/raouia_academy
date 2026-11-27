# theBequer — Security Hardening, Bug Fix & Design Plan

Audit date: 2026-11-20 · Scope: full repository (`backend/` Django + DRF, `frontend/` React + Vite, `nginx.conf`, Docker, `deploy.sh`).

Severity: **P0** = exploitable now, gives away paid content or admin access. **P1** = serious, fix in the same release. **P2** = defense in depth / hygiene.

---

## 0. How the content was obtained for free (root causes)

Several independent holes each give away paid content. All of them work with only `curl` and a normal account.

| # | Hole | Where | Effect |
|---|------|-------|--------|
| A | **Self-promotion to admin.** `UserSerializer` only marks `is_approved` read-only, so `role` is writable. `PATCH /api/users/me/ {"role":"admin"}` works for any logged-in student. | `backend/users/serializers.py:8-11`, `users/views.py` `UserMeView` | Full admin: stream every video, download every book, `POST /api/enrollments/grant/`, read all payments and users, create 100% coupons. |
| B | **Payment not bound to the invitation or amount.** `verify_payment` only asks Paypart "is `redirectionTag` paid?". The `InvitationUuid` in the redirect URL is client-controlled. Start a checkout for an expensive course, swap the `InvitationUuid` for a 1000 DZD book invitation, pay 1000 DZD, and the course is granted. | `courses/payment_views.py:137-156, 258-296` | Any course or book for the minimum price. |
| C | **Any approved teacher can edit any course or video.** `TrainingViewSet` and `VideoLessonViewSet` give teachers `IsAuthenticated` for writes, with no ownership check. `status`, `is_free_preview`, `teacher` and `price_dzd` are all writable. | `courses/views.py:125-203`, `serializers.py` (`fields='__all__'`) | A teacher can flag every video of every course `is_free_preview=true`, which makes it stream to anyone without a token. They can also self-approve courses, set prices to 0, and delete other teachers' videos. |
| D | **Public data leaks.** `GET /api/enrollments/` is readable by anyone (all students' emails and courses). `GET /api/users/pending/` is open to any logged-in user. `GET /api/teachers/<id>/` returns **all** courses, including pending, rejected and draft ones. | `courses/views.py:285-292`, `users/views.py:277-283, 432-448` | PII leak; unreleased content exposed. |
| E | **Committed secrets.** `deploy.sh` contains the real `DB_PASSWORD` and `SECRET_KEY`. `settings.py` and `docker-compose.yml` fall back to known insecure keys. With the `SECRET_KEY`, anyone can **forge JWTs for any user id, including admin**. | `deploy.sh:47-53`, `settings.py:17`, `docker-compose.yml:29` | Full takeover if this repository was ever public or shared. |

**Do this first, today, before any code ships:**
1. Rotate `SECRET_KEY` (this logs everyone out, which is intended), the Postgres password, `PAYPART_TOKEN` and the Google client secret.
2. Check in the DB: `SELECT id, username, role FROM users_customuser WHERE role='admin';` Demote any admin you don't recognise.
3. Look at `Enrollment` and `BookPurchase` rows that have no matching `Payment(status='paid')` and weren't granted by you, then revoke them.
4. Look at `VideoLesson.is_free_preview=true` (it should be at most 1 per course) and at `Coupon` (any unknown or 100% coupons).

---

## Phase 1 status: implemented (branch `claude/setup-bequer-hosting-9S0B6`)

Done and covered by `backend/courses/tests.py` (39 tests, one per attack path), plus an end-to-end run through the real `nginx.conf` and a browser:
- 1.1 access control: shared `courses/permissions.py`; admin-only fields (role, approvals, status, free preview, admin discount) can't be set by non-admins; ownership on courses, videos, comments, conversations and complaints; admin-only enrollment and user endpoints; public teacher page lists only that teacher's published courses.
- 1.2 payments: one `compute_price()` (now includes the admin discount); Paypart transaction must match our invitation UUID (buyer free-text fields ignored); atomic grant-once; coupon counted only when paid; approved courses only; no re-buying; CSPRNG tags; server-side coupon preview price.
- 1.3 media: `?token=<JWT>` removed. The API returns root-relative URLs signed for one user and one file (6 h), and nginx streams the file via `X-Accel-Redirect` to an `internal` location. Range requests are handled by nginx.
- 1.4 secrets: no secrets in `deploy.sh`, compose or settings; the backend refuses to start without a strong `SECRET_KEY`; leftover test scripts deleted.
- Also: stored XSS via teacher links fixed (server and client), footer credit added.

Deliberately not done in Phase 1:
- Editing an approved course does **not** send it back to review. The teacher already can't change status, price-related admin fields or ownership, and re-review on every typo would hide live courses.
- Teacher email and phone remain on public profiles (they look intended for contact; there is no opt-out field yet). This is a product decision.
- PDF watermarking, and a Paypart webhook (no public docs for it).
- Git history purge: it needs a force-push and is pointless until the secrets are rotated. Rotate first.

### Deployment checklist (in this order)
1. Generate new secrets and put them in the server's `.env` / Dokploy env: `SECRET_KEY` (50+ random chars), `DB_PASSWORD`. Compose now **refuses to start** without both.
2. Postgres keeps its old password until changed inside the DB:
   `docker compose exec db psql -U bequer_user -d bequer_db -c "ALTER USER bequer_user WITH PASSWORD '<new>';"`, then update `DB_PASSWORD` and redeploy.
3. Rotate `PAYPART_TOKEN` and `GOOGLE_OAUTH_CLIENT_SECRET` at the providers.
4. Deploy (migration `0021_payment_coupon` runs automatically). Every user is logged out because of the new key; that is expected.
5. Run the section 0 DB checks (rogue admins, unpaid enrollments and purchases, free previews, coupons).
6. **Paypart check:** make one real low-price purchase. If the success page says "Paiement en cours de vérification", grep the backend logs for `SECURITY payment verification refused` and share that line, so the exact field Paypart uses for the invitation can be pinned. Until then, held payments can be granted from the admin dashboard (course grant). Setting `PAYPART_STRICT_VERIFICATION=False` restores auto-granting, but only blocks swaps when Paypart reports the invitation.

## Phase 2 status: implemented

51 backend tests (`courses/tests.py` + `courses/tests_phase2.py`), plus a production-mode run (gunicorn with `DEBUG=False` behind the real nginx config) and a browser pass over every page as anonymous, student and admin: **0 CSP violations**, and only Google's own script calls a third-party origin.

- 2.1 Settings: secure cookies, `SECURE_PROXY_SSL_HEADER` (nginx now forwards Traefik's `X-Forwarded-Proto`, so API-built URLs are `https://`), CSRF trusted origins, CORS limited to production origins (dev origins only with `DEBUG`), 10 MB body cap (was 500 MB in RAM), Argon2 hashing, JSON-only API (no browsable API), env-driven `ALLOWED_HOSTS` (adds `www.`).
- 2.2 Auth: 15-minute access tokens, 7-day rotating refresh tokens, blacklisting after rotation, a real `POST /api/auth/logout/`. The frontend `lib/auth.ts` refreshes tokens transparently, so no page code changed. django-axes locks a username+IP after 5 failed logins (1 h). DRF throttles: login, Google auth, refresh, coupons, payments, brand form, comments and messages.
- 2.3 Uploads: extension allowlist plus magic-byte check plus size cap for videos (600 MB) and PDFs (100 MB). Images are decoded and re-encoded (EXIF/GPS and polyglot payloads stripped, decompression bombs refused). Every stored file gets a random name. Excel export is protected against formula injection.
- 2.4 nginx: an enforced CSP; HSTS, COOP, CORP and Permissions-Policy; no duplicate headers from Django; real client IP from Traefik (`real_ip`); per-IP rate limits (API, auth, payment, admin); large bodies allowed only on the upload routes; dotfiles denied; `index.html` revalidated and hashed assets cached for a year; a sandboxing CSP on public media. Fonts are self-hosted, so Google Fonts is gone.
- 2.5 Dependencies: `requirements.txt` went from 80 packages to the 31 actually needed (incl. sub-dependencies), **hash-pinned** and generated from `requirements.in`. Upgraded Django 5.2.19, DRF 3.18.3, Pillow 13, requests 2.34 and others. `pip-audit` finds **no known vulnerabilities**; Bandit finds no medium or high issues. npm: non-breaking `audit fix`, React Router 6 → 7 (open-redirect fix), stale `bun.lockb` removed. CI workflow `.github/workflows/security.yml` runs tests, pip-audit, bandit, npm audit and gitleaks.
- 2.6 Containers: the backend runs as an unprivileged user (the entrypoint fixes old root-owned volumes, then drops privileges), has no compiler in the image, installs hash-verified, and has healthchecks. Postgres and the backend are off the shared Dokploy network. `no-new-privileges` is set. Media is mounted read-only in nginx. Node 22 with `npm ci --ignore-scripts`. An append-only `AuditLog` (read-only in Django admin) records grants, approvals, deletions, coupon changes and refused payments, with the client IP.

Deliberately not done / accepted for now:
- Refresh token still in `localStorage` (not an HttpOnly cookie). Mitigated by 15-min access tokens, rotation and blacklisting, and the strict CSP. Moving it to a cookie needs CSRF handling across all forms, so it's planned with the Phase 4 frontend refactor.
- Admin 2FA (TOTP) is not added yet. Admin login is protected by lockout plus rate limiting. Recommended next.
- `zod` 3 advisory (memory use when validating huge inputs in the user's own browser): low impact. The zod 4 migration goes with the forms refactor.
- HSTS without `preload`: add it and submit to hstspreload.org once HTTPS is confirmed on every subdomain.
- gitleaks (CI) will flag the secrets that were committed in `deploy.sh` history until history is rewritten. After rotating them, either purge the history or add their fingerprints to `.gitleaksignore`.
- Postgres backups: schedule them in Dokploy (or `pg_dump` via cron) and test a restore.

### Phase 2 deployment notes (in addition to the Phase 1 checklist)
- Deploy Phase 1 and Phase 2 together, with the `SECRET_KEY` rotation. Rotating the key also invalidates the old 7-day access tokens immediately.
- Optional: set `DJANGO_ADMIN_URL=bq-admin-<random>/` to move Django admin off `/admin/` (nginx already proxies both forms).
- The first start runs `createcachetable` (rate-limit/lockout storage) and the `token_blacklist`, `axes` and `0022_auditlog` migrations automatically.
- Dokploy: only the `frontend` service stays on `dokploy-network` (Traefik routes to it). `backend` and `db` are now internal-only.
- After deploy, check https://securityheaders.com and https://observatory.mozilla.org for thebequer.tech; expected grade A/A+.
- Google sign-in can't be exercised locally (no client ID or network). Test "Se connecter avec Google" once on production. The CSP already allows Google Identity Services (`accounts.google.com/gsi/*`).

## 1. Phase 1 — Stop the bleeding (P0, backend)

### 1.1 Authorization model (OWASP A01 Broken Access Control)
- Make `role`, `is_approved`, `is_staff`, `is_superuser`, `google_sub` and `date_joined` **read-only** in `UserSerializer`. Use a separate `MeUpdateSerializer` that whitelists only `full_name`, `phone` and `certificate_name`. Changing `username` or `email` should need re-verification.
- Write a shared `permissions.py` with `IsAdmin`, `IsApprovedTeacher`, `IsCourseOwnerOrAdmin`, `IsCommentAuthorOrAdmin`, `IsConversationParticipant` and `IsComplaintOwnerOrAdmin`. Remove the copies of `IsAdminUser`/`IsRoleAdmin` and the inline `if role != 'admin'` checks.
- **Courses:** teachers may only create, update or delete where `submitted_by == user or teacher == user`. Split serializers so teachers can never write `status`, `teacher`, `submitted_by`, `admin_discount_percent`, `reviewed_at` or `rejection_reason`. A teacher edit to an approved course sends it back to `pending`.
- **Videos:** writes only for the course owner or an admin. `status` and `is_free_preview` are admin-only. `reorder` checks ownership of every id. `GET /api/video-lessons/` is filtered the same way as `TrainingSerializer.get_videos` (approved only for the public).
- **Enrollments:** list and retrieve for admins only. Remove the generic `update`/`destroy` from non-admins. Students use `mine`. Decide whether `POST /enrollments/` (a pending enrollment) is needed at all; if not, remove it.
- **Comments:** edit and delete only by the author or an admin. `is_read` and `user` are read-only. Validate that `parent.course == course`.
- **Conversations:** use `http_method_names = ['get','post']`. `student`, `teacher` and `access_expires_at` are read-only after creation, so participants can't be reassigned.
- **Complaints:** students cannot `PATCH`/`DELETE`. `is_resolved` is admin-only.
- **PendingUsersView:** admin only. **PublicTeacherProfileView:** `Training.objects.filter(teacher=teacher, status='approved')`. Stop exposing `email` and `phone` on public profiles unless the teacher opts in.
- **VideoProgress.toggle:** require an approved enrollment in the video's course.
- **BrandRequestListView:** return 403 for non-admins, not an empty list.

### 1.2 Payment integrity (A04 Insecure Design, A08 Integrity)
- In `verify_payment`, check that the Paypart transaction's **invitation UUID == `payment.paypart_invitation_uuid`** and that the **amount paid ≥ `payment.amount`**. Check the transaction state is a final "paid" state. Reject otherwise and log it as fraud.
- Don't put the `InvitationUuid` in a URL the client can edit if Paypart supports a server-side checkout session. If it doesn't, the check above is mandatory.
- Wrap grant-on-verify in `transaction.atomic()` + `select_for_update()` on `Payment`, so access is granted exactly once.
- Only allow buying `Training.status == approved` courses. Block buying something the user already owns.
- Use the **same price formula everywhere** (expert + admin discount + coupon). Today `initiate_payment` ignores `admin_discount_percent`, so the price charged differs from the price shown (a bug). Store `original_price`, `discount_breakdown` and `coupon` on `Payment`.
- Increment `Coupon.used_count` only when the payment is **paid**, using an `F()` expression inside the transaction. Enforce `max_uses` atomically. Add per-user coupon limits.
- Generate `redirection_tag` with `secrets.token_urlsafe(16)`, not `random.choices`.
- `validate_coupon`: compute the price from `item_id` on the server and ignore the client's `original_price`. Rate-limit it (see 2.2).
- Optional, recommended: a Paypart **webhook** with signature verification as the source of truth, plus a periodic reconciliation job.

### 1.3 Protected content delivery (videos and PDFs)
- Stop sending the 7-day JWT in `?token=` (it leaks into nginx logs, browser history and `Referer`). Instead:
  - `POST /api/video-lessons/<id>/play-token/` returns a **signed, 5-minute, single-resource URL** (`django.core.signing.TimestampSigner` over `user_id:video_id:exp`). The same applies to `/books/<id>/download/`.
  - Django checks the signature and access, then answers with **`X-Accel-Redirect`** to an nginx `internal` location. nginx streams the file with correct Range handling. This removes the hand-written range parser, which today accepts `first_byte > size` and produces negative lengths.
- Add `Cache-Control: private, no-store`, `Content-Disposition: inline`, `X-Content-Type-Options: nosniff` and `Cross-Origin-Resource-Policy: same-origin` on protected media.
- Watermark PDFs per buyer (name, email, purchase id) when downloaded. Optionally overlay the student's email on the video player. Note that no website can fully stop a paying user from screen-recording. Watermarking deters leaks and traces them.
- Longer term: HLS segments with AES-128 keys served from an authorised key endpoint.

### 1.4 Secrets and config (A02, A05)
- Remove the secrets from `deploy.sh`; generate `.env` interactively or from the host's secret store. Purge them from git history (`git filter-repo`) **after** rotating them.
- `settings.py`: **fail to start** if `SECRET_KEY` is missing in production (no fallback). The same for the compose file.
- Delete `backend/test_api.py`, `test_role.py`, `test_paypart.py`, `response.json`, `backfill_conversations.py` (or move it to a management command), `replace_urls.py`, `file_tree.txt` and the root `new_logo.png`. Check whether the `admin_new` / `TestPassword123!` account exists in production and delete it.

---

## 2. Phase 2 — Platform hardening (P1)

### 2.1 Django security settings
```python
DEBUG = False
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 31536000; SECURE_HSTS_INCLUDE_SUBDOMAINS = True; SECURE_HSTS_PRELOAD = True
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = True
SESSION_COOKIE_HTTPONLY = True; SESSION_COOKIE_SAMESITE = "Lax"
CSRF_TRUSTED_ORIGINS = ["https://thebequer.tech", "https://www.thebequer.tech"]
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin-allow-popups"  # Google popup login
X_FRAME_OPTIONS = "DENY"
ALLOWED_HOSTS = env list (drop the raw IP; add www.)
CORS_ALLOWED_ORIGINS = prod origins only (dev origins only when DEBUG)
DATA_UPLOAD_MAX_MEMORY_SIZE = 10 MB   # today 500 MB in RAM, a memory-exhaustion DoS
FILE_UPLOAD_MAX_MEMORY_SIZE = 5 MB    # larger files stream to disk
PASSWORD_HASHERS = [Argon2 first]
LOGGING = structured security log (auth failures, 403s, payment anomalies)
```
- Move `/admin/` (Django admin) to a secret path, restrict it by IP in nginx, or disable it.

### 2.2 Authentication and sessions (A07)
- JWT: access token **10–15 min**, refresh token 7 days, `ROTATE_REFRESH_TOKENS` + **`BLACKLIST_AFTER_ROTATION=True`** (add `token_blacklist`), and a real logout endpoint that blacklists. Add `iss`/`aud` claims.
- Better: keep the refresh token in an **HttpOnly, Secure, SameSite=Strict cookie** and the access token in memory only (not `localStorage`). An XSS bug then can't steal long-lived tokens.
- Invalidate tokens on role or approval change: check `user.role` from the DB on every request. Never trust the `role` claim.
- **Rate limiting** (DRF `ScopedRateThrottle` + nginx `limit_req`): login 5/min/IP, google auth 10/min, coupon validate 10/min/user, payment initiate 10/hour/user, brand requests 3/hour/IP, comments and messages 30/min.
- Admin login: lock out after N failures (`django-axes`), and add TOTP 2FA for admins (`django-otp`).
- Google OAuth: add a `timeout=10` to `requests.post`. Don't auto-link an existing account by email unless that account has a verified email. Validate `hd`/`azp` if relevant.

### 2.3 Input validation and injection (A03)
- No raw SQL anywhere (good). Keep it that way.
- Validate every serializer field: max lengths on `body`, `content`, `reason` and `description` (for example 5,000 chars); strip control characters; integer ids through `PrimaryKeyRelatedField`/`IntegerField` instead of `request.data.get` + ORM. Validate `status` query params against the choices.
- **Stored XSS:** the teacher `linkedin`/`website` fields are plain `CharField`s and are rendered as `<a href>` on the public profile (`TeacherProfile.tsx:146,151`). `javascript:alert(document.cookie)` runs there. Fix both ends: `URLField` with an `https?` scheme allowlist on the server, and a `safeUrl()` helper on the client.
- File uploads: allowlist extensions **and** magic bytes (`video/mp4`, `video/webm`, `application/pdf`, `image/jpeg|png|webp`). Re-encode images with Pillow to strip EXIF and polyglots. Use random UUID filenames. Set size caps per type. Never allow SVG or HTML. Serve `/media/` with `nosniff` and a `default-src 'none'` CSP.
- Comments and messages: React escapes them by default (no `dangerouslySetInnerHTML` was found, which is good). Keep it that way and add an ESLint rule that forbids it.
- Excel export: prefix cells that start with `= + - @` with `'` to prevent CSV/formula injection (usernames and titles come from users).
- The certificate generator uses Pillow drawing (no markup injection), which is fine. Cap name length.

### 2.4 HTTP security headers (nginx and Traefik)
```nginx
add_header Content-Security-Policy "default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' https://accounts.google.com; frame-src https://accounts.google.com; object-src 'none'; base-uri 'self'; form-action 'self' https://paypart.dz; frame-ancestors 'none'; upgrade-insecure-requests" always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
add_header X-Frame-Options "DENY" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" always;
add_header Cross-Origin-Opener-Policy "same-origin-allow-popups" always;
add_header Cross-Origin-Resource-Policy "same-origin" always;
```
- Roll the CSP out in `Content-Security-Policy-Report-Only` first, check the console on every page (Google login, Paypart redirect, fonts), then enforce it. `style-src 'unsafe-inline'` is needed for framer-motion and Radix inline styles. Scripts stay strict.
- Self-host the Google Fonts to drop two third-party origins.
- nginx: `limit_req_zone` for `/api/auth/`, `/api/payment/` and `/api/brand/`; `client_max_body_size 500M` **only** on the video upload route (2M elsewhere); deny dotfiles (`location ~ /\. { deny all; }`); serve `index.html` with `Cache-Control: no-cache` and hashed assets as `immutable`; use the `internal` location for `X-Accel-Redirect`.
- Add the `www → apex` redirect and HTTP → HTTPS at Traefik.

### 2.5 Dependencies and supply chain (A06)
- `requirements.txt` is a desktop dump: Flask, SQLAlchemy, pyinstaller, pywin32-ctypes, customtkinter, tk, matplotlib, pandas, numpy, daphne, channels, chargily_pay and others are unused. Cut it to what is imported, pin it with hashes (`pip-compile --generate-hashes`), and **upgrade Django 5.2.1 → latest 5.2.x** (several security releases since) and `requests 2.31.0 → ≥2.32` (CVE-2024-35195).
- Frontend: `npm audit`, update Vite and React Router to patched versions, remove unused shadcn components, and commit one lockfile (delete `bun.lockb` or `package-lock.json`).
- Add Dependabot or Renovate, plus `pip-audit`, `npm audit`, `bandit` and `semgrep` in CI. Run `gitleaks` in CI and as a pre-commit hook.

### 2.6 Containers and infrastructure (A05)
- Backend image: run as a non-root user, use a multi-stage build without `build-essential` in the final image, and add a `HEALTHCHECK`. Tune gunicorn `--timeout`, `--max-requests` and `--forwarded-allow-ips`.
- Frontend build: `node:18` is EOL, so use `node:22-alpine` with `npm ci`. Use an nginx-unprivileged image.
- Postgres: no default password fallback in compose. It shouldn't join `dokploy-network` (only the frontend needs to be routable). Schedule backups.
- Logging and monitoring: centralise logs and alert on 403 spikes, admin logins, role changes and payment verification mismatches. Add an audit-log table for admin actions (grants, approvals, coupon CRUD, deletions).

### 2.7 OWASP Top 10 (2021) coverage map
| OWASP | Covered by |
|---|---|
| A01 Broken Access Control | 1.1, 1.3 |
| A02 Cryptographic Failures | 1.4, 2.1, 2.2 |
| A03 Injection / XSS | 2.3, 2.4 (CSP) |
| A04 Insecure Design | 1.2 (payments), 1.3 |
| A05 Security Misconfiguration | 1.4, 2.1, 2.4, 2.6 |
| A06 Vulnerable Components | 2.5 |
| A07 Identification & Auth Failures | 2.2 |
| A08 Software & Data Integrity | 1.2 (Paypart verification), 2.5 (hash pinning) |
| A09 Logging & Monitoring Failures | 2.6 |
| A10 SSRF | Only fixed outbound hosts (Paypart, Google), no user-supplied URLs fetched. Keep it so. |

---

## 3. Bugs found (functional): all fixed

| Bug | Fix | Phase |
|---|---|---|
| Price charged ≠ price shown (admin discount ignored at checkout) | One `courses/pricing.py::compute_price` used for display **and** charging | 1 + 3 |
| Items below 1000 DZD silently charged 1000 (Paypart minimum) | Prices below 1000 DZD are refused when an item is created or edited; discounted prices are shown with the 1000 DZD floor, so the page always shows what's charged | 3 |
| Coupon uses counted when checkout starts | Counted only once the payment is paid | 1 |
| **Homepage "Acheter" button called a non-existent `/api/payment/checkout/`**, so every click failed | Now opens the course page, where the real checkout is | 3 |
| Homepage cards and the course page buy button showed the base price, not the discounted price | Show the charged price (original price struck through) | 3 |
| Teacher's own chat messages shown as received (`user_id` never stored) | `currentUserId()` from the token, used in both dashboards (the student side guessed from names) | 3 |
| Comment and message sending failed silently (now including rate limits and length limits) | Error toast with the server's message | 3 |
| **Payment success page polled the server every 3 s forever** (stale closure in `setTimeout`) | Attempt counter in a `useRef`; stops after 5 | 3 |
| Public teacher page listed every course on the platform | Only that teacher's published courses | 1 |
| Video Range parser could produce a negative `Content-Length` | nginx serves ranges (X-Accel); Django fallback validated, 416 on bad ranges | 1 |
| `DeleteUserView` returned raw DB errors | Generic message plus server log | 1 |
| Inconsistent logout (refresh token kept / language preference wiped) | One shared `logout()` that also revokes the token on the server | 2 |
| `og-image.jpg` missing (broken share previews) | Branded 1200×630 image plus complete Open Graph and Twitter tags | 3 |
| Hero showed made-up stats (2,500+ students, 4.9/5, 180+ brands) | Live counts from `/api/public-stats/` (students, published courses, approved teachers), cached for 10 min | 3 |
| Hero buttons squashed to about 26 px (`h-13` doesn't exist in Tailwind) | `h-12` (48 px) | 3 |
| Admin dashboard: dead enrollment functions referencing missing state; missing `discounted_price` types (6 TypeScript errors) | Removed and typed. **TypeScript: 0 errors** | 3 |
| Admin "approve enrollment" never worked (`is_approved` was read-only) | Admin-only writable field | 1 |
| Certificates impossible if a course had an unapproved video | Only approved videos count | 1 |
| Identical ternary branches; `TeacherProfileSerializer` blanking names | Removed | 1 |
| Media URLs built as `http://` behind the proxies (mixed content) | Root-relative signed URLs; nginx forwards the real scheme | 1 + 2 |
| No token refresh: users silently logged out | Transparent refresh (`lib/auth.ts`) | 2 |

To check with the owner (content, not code): the three homepage testimonials ("Amina K.", "Sophie M.", "Fatou D.", all 5★). If they aren't real customers, replace them with real ones or remove them. Fake reviews are a legal and trust risk. With few students at launch, the live hero counts will be small; they hide themselves when a count is 0.

## 4. UI/UX and design improvements (senior designer review)

### Phase 4 status: first design slice implemented

Verified on the local production-mode stack with screenshots (desktop, iPhone 13, Arabic), a browser regression pass over every public page (no CSP violations, no runtime errors apart from Google's script lacking a client ID locally), and a real-video player test.

- **Prices:** discount badges and labels now come from the charged price. They were showing "-10%" for a real 15% discount, and nothing at all for admin-only discounts.
- **Warm CTA colour:** a `--cta` token (deep coral `hsl(12 80% 45%)`, 4.9:1 contrast with white, WCAG AA) on every purchase button. The brand blue stays for navigation and secondary actions. Change it in one place: `src/index.css`.
- **Course page:** a buy bar slides in once the purchase card scrolls away and hides at the footer. The "sticky" card never actually stuck. Added a secure-payment note, removed the duplicated "Accès illimité" line and the second lock icon, and made the duration pills readable.
- **Learning:** the course reopens on the first unfinished lesson, playback resumes at the saved position, a lesson auto-completes at 90% watched (not only on "ended"), and lessons are numbered from 1 (they showed "0.").
- **Accessibility:** visible keyboard focus everywhere, a "skip to content" link, `<main>` landmarks, reduced-motion support (CSS and framer-motion), footer contrast raised to AA, `lang` attribute kept in sync.
- **RTL:** directional arrows mirror in Arabic; icon margins use logical properties.
- **Footer and legal:** a "Légal" column, plus pages for terms of sale (`/cgv`), privacy (`/confidentialite`) and legal notice (`/mentions-legales`), written for Algerian law 18-05 and 18-07. The company details (RC, NIF, address, host) go in `src/lib/legal.ts` and are shown only once filled in. **Have the texts reviewed by a lawyer.**
- **Performance and SEO:** every route is lazy-loaded, so the initial JS drops from 1,493 KB to 613 KB (gzip 416 → 198 KB). Each page has its own title; course and book pages use the item name.
- **Content honesty:** removed a second made-up figure ("plus de 2 500 femmes") from the CTA text in FR and AR.

### Phase 4 status: second slice implemented

- **Refresh token in an HttpOnly cookie** (`bq_refresh`, `Secure`, `SameSite=Strict`, path `/api/auth/`). It is never in a response body or `localStorage`, so an XSS bug can no longer steal a long-lived session. Rotation and blacklisting are unchanged. Sessions created before this change migrate automatically on their next refresh.
- **Admin two-factor authentication (TOTP).** Standard-library RFC 6238 implementation, checked against the RFC test vectors. Codes are single-use (no replay within their 30 s window). Admins enable it from a card on the dashboard overview: the QR code is rendered locally, enabling needs a valid code, disabling needs a valid code, and both are written to the audit log. Once enabled, password login asks for the 6-digit code.
- **zod 3 → 4** (with `@hookform/resolvers` 5). `npm audit --omit=dev`: **0 vulnerabilities**.
- **Course FAQ** (FR/AR) covering access, payment, access duration, certificate, contacting the teacher and problems/refunds (links to the terms of sale).
- **Dashboards:** every section has its own URL (`/admin-dashboard/payments`, `/student-dashboard/messages`, …), so refresh, back button and bookmarks work. The 2,231-line `AdminDashboard.tsx` is split into a 233-line shell, `admin/useAdminDashboard.tsx` (state and actions shared through context), `admin/shared.tsx` (types and helpers) and one file per section in `admin/tabs/` (12 files). All 12 sections and a write action were verified in the browser.
- **Shared API client** `lib/api.ts` for new code (used by the 2FA card).
- **Route-level error boundary:** a crash in one page now shows a "reload" message instead of blanking the whole site.

Deployment note: `VITE_GOOGLE_CLIENT_ID` **must** be set when the frontend is built. Without it, Google's script breaks the login and register pages (they now show the error message instead of a blank page).

Still open:
- Teacher and student dashboards (about 1,100 lines each): same extraction as the admin one when they next change. URL tabs are already done.
- Migrating existing `fetch` calls to `lib/api.ts`, gradually.
- Real photography and course covers; real testimonials and reviews (owner content).


### 4.1 Structure and code health (it affects UX consistency)
- `AdminDashboard.tsx` (2,231 lines), `StudentDashboard.tsx` (1,160) and `TeacherDashboard.tsx` (1,095) are too large to keep consistent. Split them into routed sub-pages (`/admin/courses`, `/admin/payments`…) so each view gets its own URL, back-button support and deep links.
- Add one **API client** (`lib/api.ts`) with auth, refresh, error toasts and typed responses. Use React Query, which is already installed but mostly unused, for caching and loading states.
- Add a **route guard** component instead of per-page `localStorage` role checks.

### 4.2 Visual design
- Keep the deep-blue identity (`--primary 224 65% 33%`) but add a **warm accent** (a soft rose or peach suited to cosmetics) for CTAs and badges. Today everything is blue-on-blue and the "buy" actions don't stand out.
- Set a type scale: Montserrat for headings and a readable body face (Inter, or Montserrat at 400 with 1.6 line-height), with Tajawal in the Arabic locale. Check `dir="rtl"` mirroring everywhere: icons, arrows (`ArrowRight` should flip), padding.
- Hero: lighter overlay, a real product or lab photo, one primary CTA ("Voir les formations") and one secondary CTA, and real social proof (testimonials with photos, partner brands).
- Course and book cards: a consistent 16:9 or 3:4 ratio, price with a struck-through original and a discount badge, duration, number of lessons, teacher avatar, rating (when real), and a clear "Owned" state for purchased items.

### 4.3 Conversion and trust
- Course detail: a sticky purchase card (price, what's included, guarantee, secure-payment badges for Paypart/CIB/Edahabia), a curriculum accordion with locked and unlocked icons, a free-preview lesson highlighted, a teacher bio block, FAQ and reviews.
- Checkout: show the **final price breakdown** (base → discounts → coupon → total) before redirecting to Paypart. Explain the redirect. After payment, poll with a progress state and land the user directly on the purchased content.
- Empty, loading and error states everywhere (skeletons instead of spinners). Show toasts in the user's language.

### 4.4 Learning experience
- Student player: resume where they left off, auto-mark complete at 90% watched (instead of a manual toggle), a progress ring per course, next-lesson autoplay, keyboard shortcuts, and a certificate CTA once 100% is reached.
- Teacher dashboard: upload progress bar and resumable uploads for large videos, a course status timeline (draft → pending → approved/rejected with reason).

### 4.5 Accessibility (WCAG 2.2 AA)
- Check contrast (`text-primary-foreground/40` in the footer is below 4.5:1 on dark), visible focus rings, `alt` text on all images (the hero image has `alt=""`, which is fine because it's decorative), labelled form fields, skip-to-content, `prefers-reduced-motion` for framer-motion, and 44px touch targets.

### 4.6 Performance and SEO
- Lazy-load routes (`React.lazy`) since the dashboards are large; compress `hero-bg.jpg` to WebP/AVIF with `srcset`; self-host fonts.
- Per-page `<title>`/meta (react-helmet-async), Open Graph image, `sitemap.xml`, JSON-LD `Course` and `Book` schema, `hreflang` for fr/ar.

### 4.7 Footer
- Reorganise into: brand + tagline · Formations · Services · Légal (CGV, confidentialité, mentions légales, which are missing and needed for paid content) · Contact and socials. Add a language switcher and payment badges.
- Last line of the footer, below the copyright:
  **"Done by HOUARI A. Rayen and Spectra Team"** (optionally with `spectra-logo.png`, which is already in `public/`).

---

## 5. Execution order and verification

| Step | Content | Est. |
|---|---|---|
| 0 | Rotate secrets, clean up the DB (section 0) | ½ day, **today** |
| 1 | Phase 1: access control, payment binding, signed media URLs, secrets cleanup | 2–3 days |
| 2 | Phase 2: settings, JWT and cookies, throttling, validation, headers/CSP (report-only, then enforce), deps, Docker | 3–4 days |
| 3 | Bug fixes (section 3) | 1 day |
| 4 | Footer credit + design and UX improvements (section 4), in slices | 1–2 weeks |

**Verification for each step:**
- An **automated security test suite** (`backend/*/tests.py` is empty today): one test per hole in section 0 asserting 403 or 400. Examples: student `PATCH role=admin` is ignored; teacher `PATCH` on another teacher's course gets 403; anonymous `GET /enrollments/` gets 401; a swapped invitation UUID doesn't grant access; an expired signed media URL gets 403.
- A `curl` replay script of the original attack paths, run against staging.
- `securityheaders.com` / Mozilla Observatory target: **A+**. SSL Labs: **A+**.
- OWASP ZAP baseline scan in CI.
- `pip-audit`, `npm audit`, `bandit`, `gitleaks`: zero high findings.
