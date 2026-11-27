# theBequer (بيكر) — E-Learning & Digital Books Platform

<div align="center">

![theBequer Logo](new_logo.png)

**A modern, secure bilingual (French & Arabic) e-learning and educational resource marketplace built with Django REST Framework, React, TypeScript, and Docker.**

[![Django](https://img.shields.io/badge/Django-6.0-green.svg)](https://www.djangoproject.com/)
[![React](https://img.shields.io/badge/React-18-blue.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC.svg)](https://tailwindcss.com/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED.svg)](https://www.docker.com/)

</div>

---

## 📌 Overview

**theBequer** is a comprehensive educational platform designed to sell and stream video courses, distribute digital books (PDFs), manage student-teacher communications, and automate certificate issuance upon course completion. 

The application is tailored for Algerian and international students, supporting payments in Algerian Dinars (DZD) by **CCP / BaridiMob transfer with receipt review** (card payment via Chargily planned), Google OAuth2 authentication, and localized experiences in both **French** and **Arabic** (RTL).

---

## 🌟 Key Features

### 🎓 Courses & Video Streaming
* **Curated Video Courses**: Multi-module courses categorized with hierarchical subcategories.
* **Free Previews**: Instructors/admins can designate specific lessons as free previews for unregistered or prospective users.
* **Anti-Piracy Video Player**:
  * Floating **Fullscreen toggle button** + `F` hotkey support.
  * **Dynamic Canvas/DOM Watermarking**: Displays the authenticated student's username across the video during playback to discourage screen recording.
  * Right-click and PrintScreen protection.
  * Token-authenticated chunked byte-range video streaming (`StreamingHttpResponse`).
* **Progress Tracking**: Automatic lesson completion tracking and percentage calculation.
* **PDF Certificate Generation**: Students who finish 100% of a course automatically generate a branded, verified PDF certificate with dynamic stamps.

### 📚 Digital Book Store
* **E-Book Marketplace**: Browse and purchase digital books with expert/admin discounts and promotional coupons.
* **Secured Downloads**: PDF files are protected behind backend authorization—only verified purchasers or admins can access download streams.

### 👥 Role-Based Architecture
* **Students**:
  * Google OAuth one-click authentication.
  * Personalized Student Dashboard (enrolled courses, video player, purchased books, catalog).
  * Direct chat messenger with course instructors.
  * File and track complaints.
* **Teachers (Instructors)**:
  * Dedicated instructor registration requiring admin verification.
  * Teacher Dashboard: Submit courses, upload videos, track enrolled students, and reply to messages.
  * Public instructor profile pages.
* **Administrators**:
  * Unified Admin Dashboard: Approve/reject submitted courses and teacher accounts.
  * Grant manual course access bypassing payment.
  * Coupon management (create, expire, limit uses).
  * Financial reports with Excel (`.xlsx`) and PDF exports.
  * View real-time platform statistics and revenue metrics.

### 💳 Payments & Checkout
* **CCP / BaridiMob orders**: the buyer uploads the transfer receipt; an admin or manager approves it and access opens automatically.
* Webhook & redirection handling for instant course enrollment and book unlocking.
* Support for global and item-specific discount coupons.

### 🌐 Internationalization (i18n)
* Complete localization in **French** and **Arabic** (`i18next`).
* Native Right-to-Left (RTL) layout switching when Arabic is selected.

---

## 🛡️ Security & Anti-Piracy Architecture

1. **Protected Media Storage**:
   * Direct web access to `/media/book_files/` and `/media/course_videos/` is strictly denied in Nginx (`404 Not Found`).
   * Files are never exposed via raw static URLs.
2. **Strict Authorization Checks**:
   * Video streaming (`/api/video-lessons/<id>/stream/`) strictly enforces that the user has an active approved enrollment, owns the course, or is an admin.
   * Book downloads (`/api/books/<id>/download/`) verify `BookPurchase` records before serving files.
3. **Hardened Nginx Configuration**:
   * Version banner suppressed (`server_tokens off;`).
   * Defensive security headers: `X-Frame-Options`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
4. **Mass Assignment Prevention**:
   * `Enrollment.is_approved` is read-only for public/student API interactions.

---

## 🏗️ Tech Stack

### Frontend
* **Core**: React 18, Vite, TypeScript
* **Routing**: React Router v6
* **UI Components**: shadcn/ui, Radix UI primitives
* **Styling**: Tailwind CSS, Lucide React icons
* **State & Data Fetching**: React Hooks, Axios / Fetch API, TanStack Query
* **Localization**: `i18next`, `react-i18next`

### Backend
* **Framework**: Django 6.0, Django REST Framework (DRF)
* **Authentication**: `djangorestframework-simplejwt`, Google OAuth2 (`google-auth`)
* **Database**: PostgreSQL 15 (Alpine) / SQLite for local testing
* **PDF Engine**: ReportLab / Pillow (Certificate & Reports generation)
* **Excel Engine**: `openpyxl`
* **WSGI / Server**: Gunicorn

### Infrastructure & DevOps
* **Containers**: Docker, Docker Compose
* **Web Server / Reverse Proxy**: Nginx (serving frontend SPA + proxying `/api/` & `/admin/`)
* **SSL / TLS**: Let's Encrypt / Certbot / Traefik

---

## 📁 Repository Structure

```text
theBequer/
├── backend/                  # Django REST API project
│   ├── bequer_backend/       # Project settings, routing, WSGI/ASGI
│   ├── courses/              # Courses, videos, books, comments, payments, certificates
│   ├── users/                # CustomUser model, TeacherProfile, Google OAuth views
│   ├── brand/                # Brand requests and corporate partnerships
│   ├── requirements.txt      # Python dependencies
│   ├── Dockerfile            # Backend container definition
│   └── entrypoint.sh         # Migration & Gunicorn startup script
├── frontend/                 # React + Vite frontend SPA
│   ├── src/
│   │   ├── components/       # Reusable UI & layout components
│   │   ├── pages/            # Page views (Dashboard, Courses, Books, Auth, etc.)
│   │   ├── i18n/             # French & Arabic translation dictionaries
│   │   └── lib/              # Utility functions & API clients
│   ├── nginx.conf            # Production Nginx reverse proxy configuration
│   ├── package.json          # Node dependencies & scripts
│   └── Dockerfile            # Multi-stage frontend build container
├── docker-compose.yml        # Multi-container orchestration (DB, Backend, Frontend)
├── deploy.sh                 # VPS deployment automation script
├── .env.example              # Environment variables template
└── README.md                 # Project documentation
```

---

## ⚙️ Environment Variables

Create a `.env` file in the root directory (or use `.env.example` as a template):

```bash
# Database Configuration
DB_NAME=bequer_db
DB_USER=bequer_user
DB_PASSWORD=your_secure_db_password

# Django Settings
SECRET_KEY=your_django_secret_key_here
DEBUG=False
FRONTEND_URL=https://thebequer.tech

# Payments: CCP / BaridiMob details are set from the admin dashboard (no secret needed)

# Google OAuth2 Credentials
GOOGLE_OAUTH_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
GOOGLE_OAUTH_CLIENT_SECRET=your_google_client_secret
VITE_GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
```

---

## 🚀 Quick Start & Installation

### Option 1: Running with Docker Compose (Recommended)

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Aizen00Rayen/theBequer.git
   cd theBequer
   ```

2. **Setup environment variables:**
   ```bash
   cp .env.example .env
   # Edit .env with your credentials
   nano .env
   ```

3. **Build and start the containers:**
   ```bash
   docker compose up -d --build
   ```

4. **Create an admin superuser:**
   ```bash
   docker compose exec backend python manage.py createsuperuser
   ```

5. **Access the application:**
   * **Frontend**: `http://localhost` (or `http://localhost:80`)
   * **Backend API**: `http://localhost/api/`
   * **Django Admin**: `http://localhost/admin/`

---

### Option 2: Running Locally for Development

#### Backend Setup
```bash
cd backend
python3 -m venv venv
source venv/bin/activate

pip install -r requirements.txt

# Run migrations
python manage.py migrate

# Create admin user
python manage.py createsuperuser

# Start development server
python manage.py runserver 0.0.0.0:8000
```

#### Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
The frontend will start at `http://localhost:5173`.

---

## 🌐 Production Deployment (VPS)

A ready-to-use deployment script [`deploy.sh`](deploy.sh) is included for Ubuntu/Debian VPS servers:

```bash
chmod +x deploy.sh
./deploy.sh
```

The script automatically:
1. Installs Docker & Docker Compose plugin.
2. Clones or updates the project code.
3. Builds and launches the Postgres, Backend, and Frontend containers.
4. Sets up Nginx reverse proxying with custom upload limits (up to 500MB for video lessons).
5. Prepares Certbot SSL certificates for HTTPS.

---

## 📡 Key API Routes

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/courses/` | List approved courses | Public |
| `POST` | `/api/courses/` | Submit a new course | Teacher / Admin |
| `GET` | `/api/video-lessons/<id>/stream/` | Stream course video chunked | Enrolled / Teacher / Admin |
| `GET` | `/api/books/` | List available books | Public |
| `GET` | `/api/books/<id>/download/` | Download purchased book PDF | Buyer / Admin |
| `POST` | `/api/payment/orders/` | Create an order with its CCP receipt | Authenticated |
| `POST` | `/api/payment/orders/<id>/approve/` | Approve an order, open access | Admin / Manager |
| `POST` | `/api/users/google-auth/` | Google OAuth sign-in & sign-up | Public |
| `GET` | `/api/courses/<id>/certificate/` | Generate completion certificate PDF | Enrolled Student (100% done) |

---

## 📄 License & Credits

* Developed and maintained by **Aizen00Rayen** & the **theBequer** Team.
* All rights reserved © 2026 theBequer.
