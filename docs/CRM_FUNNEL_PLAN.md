# Funnel page and CRM — plan (done)

The goal: Instagram and ad traffic lands on a sales page for Raouia's course,
visitors leave their phone number, a team of *confirmatrices* calls them and
moves each person through a pipeline, and Raouia (admin) and the manager see
who brought which sale.

## 1. Who does what

| Role | Where | Can |
|---|---|---|
| Visitor | `funnel.<domain>` | Read the sales page, leave name + phone (+ a few answers). |
| **Confirmatrice** (new role) | `/crm` | See her own leads and the unassigned pool, claim a lead, call / WhatsApp, drag a lead to another status, write notes, plan a call-back, send the checkout link. Sees her own numbers only. |
| **Manager** | `/crm` (+ `/orders` as today) | Everything a confirmatrice sees, for **all** leads; reassign leads; team statistics (who brought who); CSV export. |
| **Admin (Raouia)** | Admin dashboard → *CRM* | Everything: board, list, statistics, team (create / deactivate confirmatrice accounts, reset passwords), settings (auto-assignment, WhatsApp message), delete leads. |

## 2. Pipeline

`new` → `no_answer` → `callback` → `interested` → `confirmed` · `not_fit`

| Status | Arabic | Meaning |
|---|---|---|
| new | جديدة | Just filled the form, nobody called yet |
| no_answer | ما ردّتش | Called, no answer |
| callback | نعاود نتصل | Asked to be called later (date/time saved) |
| interested | مهتمة | Talked, thinking about it |
| confirmed | أكّدت | Agreed to buy: received the payment link |
| not_fit | غير مناسبة | Not a fit / not interested / wrong number (reason saved) |

**Paid** is not a column: it is set automatically when Raouia or the manager
approves the CCP order of that person (see §4), and shows as a gold badge.

## 3. Funnel page (`funnel.<domain>`)

Mobile-first, Arabic first (French switch), served by the same app: when the
host name starts with `funnel.` the app shows the funnel at `/` (also
reachable at `/funnel` on the main site for previews).

Sections: hero (Raouia, promise, proof: 992K followers, +1000 students) →
free preview lesson (if published) → what you learn (the 8 lessons) → for
whom → what is included (lessons, 4 looks / 3 skin tones, PDF guide,
certificate) → Raouia → student reviews → the offer (live price from the API)
→ **form** → FAQ. A sticky "I want to join" button on phones.

Form: full name, phone (Algerian mobile, normalised to `0XXXXXXXXX`), wilaya,
level (beginner / basics / professional), goal (for myself / to work),
best time to call, consent. Hidden: UTM tags, referrer, honeypot.
After sending: a thank-you screen ("a member of Raouia's team calls you
within 24 hours") and the Meta Pixel `Lead` event.

Protections: honeypot, per-IP rate limit (Django + nginx), strict lengths,
phone validation, and de-duplication (same phone with an open lead → the lead
is updated and a "submitted again" note is logged, no duplicate).

## 4. Attribution ("who brought who")

* Every lead has a short code. The confirmatrice's *Send link* button opens
  WhatsApp with Raouia's message template and the course link
  `…/courses/<id>?ref=<code>`.
* The course page keeps `ref` (30 days) and sends it with the CCP order.
* When an order is **approved**, the lead is linked by `ref`, or else by the
  buyer's phone / e-mail; it is marked *paid*, set to `confirmed`, and the
  sale counts for the confirmatrice assigned to it.

## 5. Assignment

Auto-assignment (on by default, admin can switch off): each new lead goes to
the active confirmatrice with the fewest open leads (ties: the one who
received a lead longest ago). With it off, or with no confirmatrice, leads
wait in the **pool**; a confirmatrice can claim them. Manager and admin can
reassign anytime. Every change is logged in the lead's history.

## 6. Statistics

* Totals for a date range: leads, contacted, confirmed, paid, not fit,
  confirmation rate, payment rate, revenue from leads, average time to first
  call, call-backs due today.
* Leads per day, by status, by source (`utm_source`), top wilayas, levels.
* Per confirmatrice: assigned, contacted, confirmed, paid, not fit, rates,
  revenue, average time to first call. A confirmatrice sees only her row.

## 7. Data model (`crm` app)

* `Lead`: code, full_name, phone, email, wilaya, level, goal, best_time,
  message, course, status, assigned_to, source (funnel / manual), UTM fields,
  referrer, next_call_at, not_fit_reason, first_contacted_at, confirmed_at,
  paid_at, converted_user, created/updated.
* `LeadActivity`: lead, actor, kind (created, resubmitted, status, note, call,
  assign, paid), from/to status, text, time.
* `CrmSettings` (singleton): auto_assign, WhatsApp template.
* `Payment.lead` (nullable) for attribution; role `confirmatrice` on users.

## 8. API

| Method | Route | Who |
|---|---|---|
| `POST` | `/api/funnel/leads/` | Public (throttled) |
| `GET` | `/api/crm/leads/` | CRM roles (confirmatrice: own + pool) |
| `POST` | `/api/crm/leads/` | CRM roles (manual lead, e.g. from an Instagram DM) |
| `GET` `PATCH` `DELETE` | `/api/crm/leads/<id>/` | Owner / manager / admin; delete: admin |
| `POST` | `/api/crm/leads/<id>/notes/` | Same as above |
| `POST` | `/api/crm/leads/<id>/assign/` | Manager, admin (confirmatrice: claim from the pool) |
| `GET` | `/api/crm/stats/` | CRM roles (confirmatrice: own numbers) |
| `GET` | `/api/crm/export/` | Manager, admin (CSV, formula-safe) |
| `GET` `POST` `PATCH` | `/api/crm/team/` | List: manager, admin. Create / edit: admin |
| `GET` `PATCH` | `/api/crm/settings/` | Admin (GET also for CRM roles: the template) |
| `GET` | `/api/crm/me/` | CRM roles: who am I, my role, counters |

## 9. Front end

* `src/funnel/` — the landing page and its form.
* `src/crm/` — shared pieces: Kanban board (drag and drop with touch support),
  list view, lead drawer (call, WhatsApp, send link, status, call-back, notes,
  history, assign), statistics, team, settings.
* `/crm` — staff app for confirmatrices and managers (same shell as the admin).
* Admin dashboard — new *CRM* group: Pipeline, Leads, CRM statistics, Team,
  with a "new leads" counter in the side panel.

## 10. Deployment

`FUNNEL_DOMAIN` (default `funnel.<parent of SITE_DOMAIN>`, e.g.
`funnel.raouia.makeup`): added to Django's allowed hosts / CSRF origins, to
the Traefik router rule, to `deploy.sh` and `.env.example`. DNS: an `A`
record for the funnel host. nginx rate-limits `/api/funnel/`.

## 11. Done when

* A visitor fills the form on the funnel host → the lead appears for the
  assigned confirmatrice in seconds; she drags it across the board; the
  manager sees it in team stats; Raouia sees and can change everything.
* Order approved with the lead's ref → lead marked paid, counted for her.
* Backend tests cover permissions, validation, de-duplication, assignment,
  status history, stats and attribution; build, type check and tests pass;
  checked in the browser on desktop and phone.

## 12. Status (02/12/2026)

All of the above is built: `crm` app (models, API, 25 tests), funnel page,
staff app at `/crm`, CRM section in the admin dashboard, payment attribution,
deployment config. Checked in the browser: funnel form on `funnel.localhost`
→ lead auto-assigned → confirmatrice drags it and adds a note → order with her
link approved → lead paid and credited in the team statistics.

Later ideas: SMS or WhatsApp notification to the confirmatrice when a lead
arrives; Meta Conversions API "Lead" and "Purchase" events from the server;
A/B variants of the funnel headline.
