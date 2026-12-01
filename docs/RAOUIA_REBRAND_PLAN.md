# Raouia Academy — Rebrand & Build Plan

Branch: `raouia-academy` (from `origin/claude/setup-bequer-hosting-9S0B6`).
Scope reference: Spectra offers **YNV-RA-2026-001** (e-learning platform) and **YNV-RA-2026-002** (funnel + CRM), dated 26/11/2026.
Content sources: `academy.raouia.makeup` (Shopify course pages) and `@raouia_makeup` on Instagram.

---

## 1. What we are turning theBequer into

| | theBequer (today) | Raouia Academy (target) |
|---|---|---|
| Business | Cosmetic **formulation** academy, many teachers, books store, brand-building service with Spectra | **One instructor** (Raouia Djendi, bridal MUA, 992K IG) selling **makeup courses** |
| Audience | French-first, Algerian entrepreneurs | Arabic/Darija-first Algerian women, beginners to working MUAs, arriving from Instagram/TikTok on a phone |
| Flagship product | Course catalog | "دورة راوية الاونلاين لتعليم المكياج الاحترافي": 8 lessons (7–8 h), 4 looks, the skin types most common in Algeria, free PDF guide (دليل راوية النظري), salon certificate, WhatsApp help, lifetime access |
| Payment | Paypart (CIB/Edahabia) | Paypart **+ CCP/BaridiMob with receipt upload and admin validation**; decide on cash-on-delivery activation cards (see §6) |
| Tone | Corporate, "experts scientifiques" | Warm, direct Darija ("سجّلي وابدئي", "راوية تصححلك"), proof-led |

## 2. Visual identity (foundations done in this branch)

- **Mark:** Raouia's RA monogram from the old site, trimmed and tinted in 3 versions: `assets/brand/raouia-mark.png` (ink), `-light.png` (porcelain, for dark surfaces), `-gold.png` (champagne, for certificate/details).
- **Wordmark:** "Raouia" in Playfair Display + "ACADEMY" in tracked small caps (Montserrat).
- **Palette** (in `frontend/src/index.css`, all components read it through tokens):

  | Token | Hex | Use |
  |---|---|---|
  | `--foreground` ink | `#141012` | Text, monogram |
  | `--primary` / `--cta` bordeaux | `#5A1A2B` | Buttons, links, focus rings (white text > 10:1) |
  | `--accent` rose nude | `#B4786C` | Secondary highlights (from the guide cover and brushes) |
  | `--gold` champagne | `#C9A46A` | Thin rules, stars, monogram on dark. Never body text on light |
  | `--background` porcelain | `#F7F1EE` | Page |
  | `--muted` blush | `#EFE2DD` | Surfaces, chips |
- **Type:** headings `h1/h2` → El Messiri (Arabic) / Playfair Display (Latin); text → Tajawal (Arabic) / Montserrat (Latin). Self-hosted via `@fontsource` (keeps the strict CSP). Tailwind: `font-display`.
- **Radius** 1rem, soft bordeaux-tinted shadows, dark mode is a "bordeaux night" variant.
- **Imagery:** real salon footage (lesson stills `assets/brand/lesson-01..08.jpg`, hero `hero-lesson.jpg`), the guide cover (`guide-cover.jpg`). Rule: show Raouia's hands and real clients' faces; no stock photos.
- **App icons / social:** `favicon.png/.ico`, `apple-touch-icon.png`, `icon-512.png` (porcelain RA on bordeaux), `og-image.jpg` (1200×630).
- **Brand config:** `frontend/src/config/brand.ts` holds name, domain, contacts, socials, proof numbers and default language. Backend reads `BRAND_NAME` / `SITE_DOMAIN` env vars.

**Still needed from Raouia (blocking for polish, not for building):**
1. A real portrait photo for the hero and About page (the current hero is a lesson still).
2. A vector (SVG/AI) of the RA monogram. We only have a 471 px PNG.
3. The course-support WhatsApp number (`BRAND.contact.whatsapp`).
4. Her certificate design (stamp + signature) for the new certificate template.
5. Written permission to reuse the student testimonials (WhatsApp screenshots) on the site.

## 3. Foundations shipped in this branch

- New brand assets; old Bequer logos, hero and favicon removed.
- Design tokens (light + dark), gold colour, display fonts wired into Tailwind.
- `index.html`: Arabic + RTL by default, Raouia title/description/OG/Twitter/canonical, theme colour.
- i18n: **Arabic is the default language** (`raouia_lang` storage key), French kept as the second language.
- Navbar/Footer/page titles read the brand config; footer email and Instagram point to Raouia.
- Generic strings (login, welcome, admin subtitle, video watermark, support email) renamed.
- Backend: `BRAND_NAME` + `SITE_DOMAIN` settings drive `ALLOWED_HOSTS`, CORS, CSRF, the 2FA issuer and the certificate's fallback instructor name.
- Infra: compose/Traefik/nginx/.env.example use `SITE_DOMAIN` (default `academy.raouia.makeup`) and `raouia_db`/`raouia_user`.

Not renamed on purpose: the Django package `bequer_backend` and the `bequer_*` container names in `deploy.sh`. Renaming the package touches every import, migration path and the WSGI entry for no user-visible gain. Do it last, in its own commit, if wanted (Phase 7).

## 4. Page-by-page rebrand

Legend: **R** = rewrite copy & visuals · **N** = new · **X** = remove/hide · **K** = keep, restyle only.

### Public site
| Route | Today | Action |
|---|---|---|
| `/` Home | Formulation hero, Why, Popular courses, Social proof, CTA | **R** — sections below |
| `/courses` | Multi-teacher catalog with filters | **R** — simple catalog (1–3 courses at launch); drop teacher filter |
| `/courses/:id` | Course page + FAQ | **R** — becomes the sales page: lesson list with durations (from the old site: 01 تجهيز البشرة… 1:25:33, etc.), what's inside, guide, certificate, testimonials, FAQ (the 8 Q&As from the Shopify page), sticky mobile CTA, the 2 payment options |
| `/about` | Bequer story | **R** — Raouia's story: salon, bridal specialty, trainer, 992K community, team |
| `/contact` | — | **N** — WhatsApp, email, salon address/phone, socials, simple form |
| `/faq` | only inside course page | **N** — standalone FAQ (payment, access, certificate, beginners, support) |
| `/books`, `/books/:id` | Book store | **X** (hide route + nav). The PDF guide becomes a course attachment (Phase 3) |
| `/brand` | Brand builder with Spectra | **X** — out of scope |
| `/teachers/:id` | Public teacher profile | **X** — single instructor |
| `/register`, `/login` | Google only | **R** + **N** email/phone + password and "forgot password" (required by offer 001) |
| `/cgv`, `/confidentialite`, `/mentions-legales` | Bequer legal text | **R** — Raouia Academy / editor details, loi 18-07 (data hosted in Algeria), refund policy for digital goods |
| `/payment/success`, `/payment/failed` | Paypart result | **K** + copy |
| 404 | | **K** + copy |

### Home sections
| Component | New content |
|---|---|
| `HeroSection` | Raouia portrait / salon video still · eyebrow "+1000 طالبة راضية" · H1 "من الصفر إلى الاحتراف في عالم المكياج" · sub: 8 دروس · 4 لوكات · شهادة · CTAs: "سجّلي في الدورة" + "شوفي درس مجاني" (free preview lesson). Real stats from `/api/public-stats/` (students, lessons, hours) instead of teachers |
| `WhySection` | The 3 promises from the old site: 8 lessons covering everything · learn from home and rewatch anytime · "طبقي وصوّري، وراوية تصححلك" + PDF guide + certificate |
| **N** `LessonsStrip` | The 8 lesson thumbnails with titles and durations (assets ready) |
| **N** `GuideSection` | The free guide (cover image ready) and what it contains |
| `PopularCourses` | Keep, restyle as course cards |
| `SocialProof` | Real testimonials (screenshots + quotes, with consent), "992K على إنستغرام", salon photos |
| **N** `CertificateSection` | Certificate preview, signed and stamped by Salon Raouia |
| **N** `PricingSection` | Online (Paypart CIB/Edahabia) vs CCP/BaridiMob — one price everywhere (see §6) |
| `CTASection` | "ابدئي اليوم" + WhatsApp contact |
| `Footer` | Columns: الدورات · الأكاديمية (about, FAQ, contact) · قانوني · تواصل (WhatsApp, email, IG, TikTok, FB). Keep the "Done by HOUARI A. Rayen and Spectra Team" credit |

### Student space (`/student-dashboard`)
Tabs today: courses, books, catalogue, profile, messages.
- **courses** → "دوراتي": module/lesson player, progress, PDF attachments, certificate download. **K/R**
- **books** → **X** (replaced by attachments)
- **N** "مشترياتي" (purchase history + CCP receipt status)
- **messages** → keep as "اسألي راوية" or replace by WhatsApp deep link (decision §6)
- Video watermark already shows `Raouia Academy • username`.

### Admin (`/admin-dashboard`)
Keep: overview, stats, courses, users, payments, coupons, comments, complaints, 2FA.
Remove/hide: approvals of teachers, brand tab, books tab, validations of teacher courses.
Add: **CCP/BaridiMob validation queue**, modules editor, session-limit settings, activation-code generator (if COD kept), export.

### Teacher space
`/teacher-dashboard`, teacher registration, `TeacherProfile` → **X**. Raouia manages content from the admin. Keep the backend models (an instructor still owns a course) but create one instructor account for Raouia.

### Emails, PDFs, metadata
- Certificate template (`backend/courses/certificate_assets/template.png`, `stamp.png`) → new Raouia certificate. Check the PDF layout in `certificate.py`.
- Payment report PDF/Excel headers, 2FA issuer (done via `BRAND_NAME`).
- `robots.txt`, sitemap (new), JSON-LD `Organization` + `Course` on the course page.

## 5. Feature gaps against offer YNV-RA-2026-001

| Offer item | In theBequer? | Work |
|---|---|---|
| Home, catalog, course page, About | yes | rewrite (Phase 2) |
| Contact, FAQ pages | no | new pages |
| Sign up / login / forgot password | Google only for students | email+password signup, reset by email (or WhatsApp OTP later) |
| Video player by **modules** and lessons | lessons only, no modules | `Module` model (course → modules → lessons), admin editor, player sidebar grouped by module |
| Progress tracking | yes | keep |
| Downloadable supports (PDF) | books only | `LessonAttachment` / `CourseAttachment`, served through the same signed-URL path as videos |
| Purchase history | partial (payments in admin) | student-side view |
| CIB / Edahabia | yes (Paypart) | keep; verify strict mode with one live payment |
| CCP / BaridiMob + receipt + admin validation | no | `ManualPayment` (receipt image, amount, reference, status), upload validated by `upload_validation.py`, admin queue, grant on approve, notify student |
| Auto access after validated payment | yes (grant-once) | reuse for manual payments |
| Promo codes | yes | keep |
| Protected streaming, no download link | yes (signed URLs + X-Accel) | keep |
| Dynamic watermark | yes | keep |
| **Limit simultaneous sessions** | no | track active refresh tokens per user; cap (e.g. 2 devices); newest login revokes the oldest; admin can reset |
| Admin: courses, students, orders, access, stats | yes | trim to scope |
| Shared admin with funnel (offer 002) | no | same Django admin/users; CRM roles added in the funnel project |
| VPS in Algeria, SSL, OWASP test | infra ready (Dokploy/Traefik) | deploy + run the security checks in `LAUNCH_CHECKLIST.md` |

Funnel/CRM (offer 002) is a separate project, but plan its hooks now: a `Lead` model or service, roles `confirmatrice` / `manager` (extend `ROLE_CHOICES`), Meta Pixel + Conversions API (`PageView`, `ViewContent`, `Lead`, `Purchase` sent when a sale is confirmed and access opened), UTM capture on signup.

## 6. Decisions needed from Raouia before Phase 4

1. **One price.** The old site shows 15,000 / 20,000 / 35,000 DA at once. Pick the launch price and the crossed-out price, and whether online payment gets a discount (the old FAQ says −1,000 DA).
2. **Cash on delivery.** Today's Shopify sales include COD with a physical activation card. Offer 001 lists only Paypart and CCP/BaridiMob. Options: (a) drop COD, (b) keep it through the funnel CRM (confirmatrice calls, courier delivers a card with a one-time **activation code** the student redeems on the site). (b) protects current sales; it needs an `ActivationCode` model and a redeem page.
3. **Support channel:** in-app messages, WhatsApp only, or both.
4. **French:** keep FR as second language, or Arabic only at launch.
5. **Domain cut-over:** `academy.raouia.makeup` currently points to Shopify. Choose the switch date, and redirect the three old product URLs (`/products/masterclass-raouia`, `/products/raouiamua`, `/products/onlinecourse-v1`) to the new course page so the Instagram link keeps working.
6. **Other courses:** bridal, hair (coupe/balayage) — launch with one course or several.

## 7. Phases

Each phase is one PR into `raouia-academy`, with the backend tests and a browser pass (AR + FR, mobile 375 px + desktop) before merge.

| # | Phase | Contents | Est. |
|---|---|---|---|
| 0 | **Foundations** ✅ | This branch: identity, tokens, assets, brand config, Arabic default, env-driven domain | done |
| 1 | **Scope cut** ✅ | Hide `/books`, `/brand`, `/teachers/:id`, teacher dashboard and registration; nav/footer links; admin tabs (approvals, brand, books, validations); remove dead i18n keys; keep backend models | done |
| 2 | **Public content** ✅ | Home (all sections in §4), course sales page, About, Contact, FAQ, legal, 404, payment pages; AR copy from the old site + IG, FR translation; JSON-LD, sitemap | done |
| 3 | **Learning space** ✅ | Modules, attachments (PDF guide), purchase history, certificate template, student dashboard restyle, player polish | done |
| 4 | **Payments** ✅ | Paypart removed; CCP/BaridiMob orders with receipt upload, admin/manager review, manager role. Chargily (card) later | done |
| 5 | **Accounts & protection** ✅ | Email/password signup, forgot password, session limit, sign-out everywhere | done |
| 6 | **Launch** | Algerian VPS via Dokploy, `.env` with new secrets, Raouia instructor + admin accounts, upload the 8 lessons, redirects from old Shopify URLs, Meta Pixel, OWASP checklist, handover to Raouia | 1 d |
| 7 | **Cleanup** ✅ | Django package renamed `raouia_academy`, compose project `raouia-academy`, internal names (`ra_refresh` cookie, signing salt, resume key), README rewritten | done |

### Phase 1 notes (done)
- Removed pages: Brand, Books, BookDetail, TeacherProfile, TeacherDashboard, the courses promo banner; admin tabs Approvals, Validations, Books, Brand; teacher i18n files and dead keys.
- Nav: Home · Courses · About. Footer "Services" column became "Academy" (About, Courses, Student space). Hero and CTA secondary buttons now go to About and Instagram.
- Register no longer offers a teacher role. Backend: `ALLOW_TEACHER_SIGNUP=False` makes every Google sign-up a student; `ENABLE_BRAND_REQUESTS=False` closes `POST /api/brand/requests/` (404). Both are env switches, the tables stay.
- Admin uploads are published immediately (teacher uploads would still wait for review).
- Student space: Books tab removed. In-app messages are hidden behind `BRAND.features.inAppMessages` (off) until Raouia picks her support channel (§6.3); there is no reply side without the teacher space.
- Admin overview cards: students, courses, confirmed sales, open complaints.
- Raouia must be the course's instructor: create her a `teacher` account in the admin and pick her in the course form (certificate and course page show this name).
- Known local-dev issue (not new): without `VITE_GOOGLE_CLIENT_ID` the Login/Register pages crash on Google's hook. Phase 5 replaces Google-only auth anyway.

### Phase 2 notes (done)
- Home, in order: hero (salon still, promise, +1000 students / 992K followers) · what's included (guide cover + 5 items) · the 8 lessons with real titles and durations (`src/content/course.ts`, dark band, sideways scroll on phones) · student messages (6 screenshots Raouia already published) · course list from the API · bordeaux CTA with the gold monogram.
- New pages `/contact` and `/faq` (9 questions, FAQPage JSON-LD); About rewritten around Raouia, the salon and why the course is online; courses hero, 404 and legal texts rewritten; course and payment wording uses lessons / participation certificate.
- Copy: Arabic in Raouia's Darija voice, French translation; every key exists in both languages.
- SEO: Organization + Course JSON-LD in `index.html`, `sitemap.xml`, `robots.txt` (dashboards and payment pages excluded).
- nginx: `/products/*` and `/collections/*` (old Shopify links) → 301 to `/courses`. Point them at the course page once it exists in production.
- Still to confirm with Raouia: the six testimonial screenshots (§2.5), the FAQ payment answer (only card payment until Phase 4 adds CCP/BaridiMob), and the course price (§6.1). No price appears in the copy on purpose.

### Phase 3 notes (done)
- **Modules:** new `Module` model (course → modules → lessons, `VideoLesson.module` optional). API `/api/modules/` (read: anyone, only published courses; write: course owner or admin). A lesson can't use another course's module.
- **PDF supports:** new `CourseAttachment` model, API `/api/course-attachments/`. Titles are public; the download link is signed per student (same mechanism as videos) and only given to enrolled students, the owner and admins. Real-PDF check on upload, random file names, `/media/course_files/` blocked in nginx.
- **Purchase history:** `GET /api/payment/my-payments/` (own payments only) and a "مشترياتي" tab.
- **Certificate:** new design drawn in code (`courses/certificate.py`): porcelain page, bordeaux and gold frame, RA monogram, Arabic and French lines, name, course, total hours from the lessons, date, instructor. theBequer's template and the other company's stamp are deleted. Arabic is shaped with libraqm (`libfribidi0` added to the backend image, checked in `python:3.12-slim`). Drop Raouia's stamp in `courses/certificate_assets/stamp.png` and it appears automatically.
- **Admin:** "Modules" and "PDF supports" editor at the top of each course in the courses tab; lessons are assigned to modules from a dropdown.
- **Student player:** lessons grouped by module with per-module progress; play order, "continue" and auto-advance follow the modules; the lesson list now also shows under the video on phones (it was desktop-only); course files block; fullscreen labels translated; RTL-safe borders.
- **Dev:** Vite proxies `/api` and `/media` to `127.0.0.1:8000` in development; a local database needs `python manage.py createcachetable` after `migrate` (the Docker entrypoint already does this).
- Not done here: the pre-existing `id` field drift (`AutoField` in settings vs `BigAutoField` in old migrations) is left out of migration 0023 on purpose; settle it in its own change.
- Tests: 79 backend tests (modules, attachments access, purchase history, certificate).

### Phase 4 notes (done)
Decision (27/11/2026): **Paypart is removed.** For now buyers pay by CCP / BaridiMob and upload the receipt; an admin or a manager approves it and the course opens. Card payment will come with **Chargily** later. No cash-on-delivery activation codes for now.
- **Order:** `Payment` now carries `method` (ccp; old rows labelled paypart by the migration), the `receipt` (photo re-encoded without metadata, or PDF, 8 MB max), the buyer's note, and the review (`reviewed_by`, `reviewed_at`, `rejection_reason`, new `rejected` status). The amount is always computed on the server (`compute_price`, coupons included). One pending order per course; none if already owned; ordering is closed until the CCP details are filled in.
- **CCP details:** `PaymentSettings` (holder, CCP + key, RIP, extra instructions), public `GET /api/payment/ccp-details/`, admin `PATCH`; edited in the admin "Orders" tab.
- **Review:** `GET /api/payment/orders/review/`, `POST …/approve/` (idempotent, opens access, counts the coupon, audited), `POST …/reject/` (reason required, shown to the buyer). Receipts are served only to their buyer and to reviewers, through signed links; `/media/payment_receipts/` is blocked in nginx.
- **Manager role:** `role=manager` can only review orders (`/orders` page, nav link, login redirect). The admin switches a student to manager and back in the Users tab (`PATCH /api/users/<id>/role/`).
- **Frontend:** checkout dialog on the course page (amount, account details with copy buttons, receipt upload, note, order reference), "under review" state on the course page, purchases tab shows status, rejection reason and the receipt. Paypart success/failure pages, routes and copy removed; FAQ, footer, legal texts and README describe CCP payments.
- Tests: 85 backend tests; the old Paypart integrity tests were rewritten for orders (server price, unpublished course, coupon counted once, only reviewers approve, rejection, receipt rules, receipt access, CCP details admin-only, role switch). The full flow was run in a browser: closed → admin opens → order with receipt → manager approves → course in the student's space.
- When Chargily is added: new `method`, a webhook that marks the order paid and calls the same `_grant_access`.

### Phase 5 notes (done)
- **E-mail accounts:** `POST /api/auth/register/` (name, e-mail, optional phone, password; username generated from the e-mail). Password login now works for every role, with the e-mail **or** the username (case-insensitive); admins with 2FA are sent to the admin login for their code. Wrong credentials give one neutral message.
- **Google:** "Continue with Google" now signs up and signs in in one tap (name from Google, generated username). The button only appears when `VITE_GOOGLE_CLIENT_ID` is set, which also removes the local crash on Login/Register.
- **Forgot password:** `POST /api/auth/password/forgot/` (same answer whether or not the e-mail exists) sends a bilingual link valid 2 hours; `POST /api/auth/password/reset/` sets the password (Django validators, minimum length now 8) and signs the user out everywhere. Throttled. **Needs SMTP in production** (`EMAIL_HOST` etc. in `.env`); without it the e-mail is only written to the log.
- **Session limit:** at each sign-in (password, Google, sign-up) only `MAX_ACTIVE_SESSIONS` (default 2) devices stay signed in: the newest plus the most recently used; older refresh tokens are blacklisted, so that device is signed out within 15 minutes (access-token lifetime). Admins are not limited. Admin can sign a user out of every device from the Users tab (`POST /api/users/<id>/logout-all/`).
- **Frontend:** new Login, Register, Forgot and Reset pages on a shared frame, password field with show/hide, return to the course after signing in (`?next=`).
- Tests: 96 backend tests. Browser run: sign-up → wrong password → login by e-mail → forgot → e-mailed link → reset → login with the new password → three devices: the oldest is refused, the two newest work.
- Not done: the larger admin restyle (the admin already uses the brand tokens; left for the launch polish). Done since, see below.

### Admin redesign and academy inbox (done)
- **One instructor:** the `teacher` role is gone (migration `users.0013` turns any teacher into a student). Raouia works through the admin account; `INSTRUCTOR_NAME` (default "Raouia Djendi") is shown on courses, certificates and as the sender of every message. Course and lesson writes are admin-only. Removed: `/api/teachers/`, `my_courses`, `my_students`.
- **Complaints removed** (model, API, admin tab, student button): `courses.0026`.
- **Academy inbox:** one private thread per member (student or manager) with the academy. Members use `/api/inbox/`; admins list, search, start and answer every thread at `/api/admin/inbox/`. Students see one voice (the instructor's name), never which admin account answered. Messages are rate-limited on sending only.
- **New admin app** (`frontend/src/admin/`): full-screen layout with a bordeaux side panel; sections Overview, Orders, Messages, Lesson questions, Students, Course, Coupons, Revenue, Settings. The overview opens on a palette of four "pans" (month revenue, students, completion, total revenue), a daily revenue chart, a to-do list, the lesson-by-lesson progress of students, new students and recent orders, all from one call (`/api/admin/dashboard/`). Students open in a side card with progress, orders, "write to her", grant access, manager role, sign-out-everywhere and delete. The course studio uploads lessons with a progress bar and reorders them with buttons.
- Tests: 104 backend tests (inbox and dashboard added).

## 8. Definition of done

- No "Bequer", "formulation" or "Brand Builder" visible anywhere (UI, titles, emails, PDFs, metadata) — `grep -riE "bequer|formulation|بيكر"` on `frontend/src` returns nothing user-facing.
- One price shown consistently on every page and at checkout.
- Lighthouse mobile ≥ 90 performance/accessibility on Home and the course page; RTL correct; no CSP violations.
- All backend tests pass; new features have tests (manual payments, session limit, attachments access control).
- A student can: find the course from the IG link → pay (Paypart or CCP) → get access → watch with watermark → download the guide → get the certificate.
