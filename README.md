# EcoCart – AI-Powered Sustainable Shopping Analyzer

**Live Deployment:** https://ecocart-new.onrender.com/
**GitHub Repository:** https://github.com/tonystank777/EcoCart_new

---

## 1. Project Overview
**EcoCart** is a full-stack sustainable shopping and environmental verification web application built with **Python Flask**, **Pandas**, **SQLite**, and **HTML/CSS/JavaScript** using a dark forest green and light green sustainability theme. It combines two core modules:
- **Product Carbon Footprint Analyzer** (URL lookup against a local CSV dataset + Manual Product Analyzer)
- **AI-Powered Eco-Claim Verification** (Product ID-based and URL-based claim extraction and evidence-grounded classification)

> **Prototype Disclaimer:** All carbon emission factors, product records, and claim-verification outputs are educational prototype estimates, not scientifically verified Lifecycle Assessments (LCAs). External e-commerce websites are never scraped, and external certification databases are not queried in real time.

---

## 2. Problem Statement
- Consumers frequently encounter environmental marketing claims (e.g., *"100% Organic Cotton"*, *"100% Biodegradable"*, *"Carbon Neutral"*) without an easy way to check whether they align with product material data.
- Estimating manufacturing and transportation carbon footprints manually requires unit conversions (`grams` to `kg`, `kg` to `tonnes`) and emission factor lookups.
- Scraping live e-commerce websites is unreliable and unsuitable for transparent academic prototypes.

---

## 3. Project Objectives
1. Provide a clean, responsive, dark forest green and light green sustainability dashboard.
2. Verify environmental claims using **Product ID-based** and **URL-based** lookup against local dataset records (`Supported`, `Contradicted`, `Insufficient Evidence`).
3. Calculate manufacturing, transportation, and total carbon footprints (`kg CO2e`) from a 50-product local CSV dataset or manual user input.
4. Support 2–3 product comparison, lower-carbon eco-friendly alternatives, per-user analysis history, monthly carbon summaries, and downloadable PDF reports.
5. Provide role-based authentication and an Admin Dashboard for user management and system-wide carbon monitoring.

---

## 4. Key Features
- **Product Carbon Footprint Analyzer**:
  - **Product URL Analyzer**: Matches sample URLs against `backend/dataset/products.csv`; unmatched external URLs open a manual fallback form with the URL retained (no external scraping).
  - **Manual Product Analyzer**: Accepts product details with `kg` / `grams` unit conversion and finite numeric validation (`math.isfinite()`).
  - **Product Comparison**: Compare 2 or 3 products from `products.csv` and highlight the lowest-carbon option.
  - **Eco-Friendly Alternatives**: Recommends lower-carbon products from `products.csv` with `kg CO2e` and percentage reductions.
  - **Analysis History & Monthly Summary**: Per-user SQLite history, `YYYY-MM` monthly aggregation, and month-over-month trends.
  - **PDF Report Generation**: Pure-Python `%PDF-1.4` report downloads per analysis record with owner/admin authorization.
- **AI-Powered Eco-Claim Verification**:
  - Supports **Product ID-based** (`#claims-product-id`) and **URL-based** (`#claims-url`) verification alongside pasted descriptions.
  - Classifies claims into **Supported** (green), **Contradicted** (red), or **Insufficient Evidence** (orange) with public standard references (**GOTS**, **ISO 14021**, **FTC Green Guides**).
  - Offline prototype: does not independently authenticate certificates through external databases.
- **Authentication & Admin Management**:
  - User registration, login, logout, password hashing (`werkzeug.security`), session management, and `login_required` / `admin_required` decorators.
  - Admin Dashboard with user search, active/inactive filtering, user details, account activation/deactivation, safe deletion, `/api/admin/stats`, and `/api/admin/monitoring`.

---

## 5. Technology Stack
| Layer | Technology |
| :--- | :--- |
| **Backend** | Python (tested on Python 3.14.8), `Flask==3.1.0`, `pandas==2.2.3`, `gunicorn==23.0.0` |
| **Database** | SQLite (`backend/instance/ecocart.db`) |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (Fetch API) |
| **Hosting** | Render |

---

## 6. Dataset and Carbon Calculation Methodology
- **Dataset (`backend/dataset/products.csv`)**: 50 educational demo products (`P001`–`P050`) with unique demo URLs (`https://ecocart.demo/product/P001`–`P050`), materials, weights (`kg`), locations, transport distances (`km`), and transport modes.
- **Formulas**:
  - **Manufacturing (`kg CO2e`)**: `round(weight_kg * material_factor, 3)`
  - **Transportation (`kg CO2e`)**: `round((weight_kg * distance_km * transport_factor) / 1000.0, 3)`
  - **Total (`kg CO2e`)**: `round(manufacturing + transportation, 3)`
- **Transport Emission Factors (`kg CO2e / tonne-km`)**: `Ship / Sea (0.016)`, `Rail (0.028)`, `Road / Truck (0.105)`, `Air (0.602)`.

---

## 7. Project Architecture and Folder Structure
```text
ECOCART_NEW/
├── .gitignore
├── ARCHITECTURE.md
├── PROJECT_DOCUMENTATION.md
├── README.md
├── EcoCart_Project_Presentation.pptx
├── backend/
│   ├── app.py                 # Flask entry point & core analysis/claim routes
│   ├── auth.py                # Authentication & RBAC decorators
│   ├── admin_routes.py        # Admin user management, stats & monitoring
│   ├── features_routes.py     # Comparison, alternatives, history, monthly summary, PDF
│   ├── claim_verifier.py      # Evidence-grounded eco-claim extractor & classifier
│   ├── database.py            # SQLite connection, schema & migrations
│   ├── requirements.txt       # Flask==3.1.0, pandas==2.2.3, gunicorn==23.0.0
│   └── dataset/
│       └── products.csv       # 50 educational demo products (P001–P050)
└── frontend/
    ├── index.html             # Single-page dashboard
    ├── style.css              # Dark forest green & light green theme
    ├── script.js              # Auth, URL/Manual analyzer, Claim verification
    ├── admin_users.js         # Admin user management & analytics
    └── features.js            # Comparison, alternatives, history, monthly, monitoring
```

---

## 8. Database Design
SQLite (`backend/instance/ecocart.db`) with `PRAGMA foreign_keys = ON`:
- **`users`**: `id`, `name`, `email` (UNIQUE), `password_hash`, `role` (`user`/`admin`), `is_active`, `created_at`
- **`analysis_history`**: `id`, `user_id` (FK → `users.id` `ON DELETE CASCADE`), `product_name`, `category`, `material`, `weight_kg`, `manufacturing_location`, `delivery_location`, `transport_distance_km`, `transport_mode`, `manufacturing_kg_co2e`, `transport_kg_co2e`, `total_kg_co2e`, `source`, `created_at`

---

## 9. Installation and Local Setup
```powershell
# 1. Install dependencies using the project virtual environment
.\venv\Scripts\pip.exe install -r backend\requirements.txt

# 2. Set required SECRET_KEY environment variable
$env:SECRET_KEY = "replace-with-a-strong-random-secret"

# 3. Start the Flask server
.\venv\Scripts\python.exe backend\app.py
```
Open `http://127.0.0.1:5000` in your browser.

---

## 10. API Overview
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Analysis & Claims**: `POST /api/analyze/url`, `POST /api/analyze/manual`, `POST /api/claims/verify`, `GET /api/sample-urls`
- **Tools & Reports**: `GET /api/products`, `POST /api/products/compare`, `GET /api/products/<product_id>/alternatives`, `GET /api/user/history`, `GET /api/user/monthly-summary`, `GET /api/reports/analysis/<analysis_id>/pdf`
- **Admin**: `GET /api/admin/users`, `GET /api/admin/users/<user_id>`, `PATCH /api/admin/users/<user_id>/status`, `DELETE /api/admin/users/<user_id>`, `GET /api/admin/stats`, `GET /api/admin/monitoring`

---

## 11. Testing and Deployment
- **Syntax Check**: `.\venv\Scripts\python.exe -m py_compile backend\app.py backend\auth.py backend\admin_routes.py backend\database.py backend\claim_verifier.py backend\features_routes.py`
- **Render Deployment**:
  - **Root Directory**: `backend`
  - **Build Command**: `pip install -r requirements.txt`
  - **Start Command**: `gunicorn app:app`
  - **Required Environment Variable**: `SECRET_KEY`
  - **Optional Admin Bootstrap Variables**: `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`

---

## 12. Limitations and Future Enhancements
- **Limitations**: Demo emission factors are educational estimates; external certification databases are not queried; Render Free tier uses an ephemeral filesystem for SQLite.
- **Future Enhancements**: Managed PostgreSQL persistence, verified LCA database integration, multi-material BOMs, and official eco-label API integration.

---

## 13. Project Documentation
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md)
- [EcoCart_Project_Presentation.pptx](EcoCart_Project_Presentation.pptx)

---

## 14. Project Team
- **Institution**: Anna University Regional Campus Madurai
- **Team Lead**: Logesh Kannan S
- **Team Members**: Mohan Vaithiya P, Logesh Kannan S, Logesh S, Ramanidharan S
- **Mentor**: Ms. Vijayalakshmi
