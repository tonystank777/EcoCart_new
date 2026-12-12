# EcoCart – Sustainable Shopping & Environmental Verification

## 1. Project Overview
**EcoCart** is a web-based prototype for sustainable shopping and environmental verification. It combines **AI-Powered Company Eco-Claim Verification** with a **Product Carbon Footprint Analyzer**, backed by a local 50-product CSV dataset (`products.csv`), an SQLite database (`ecocart.db`), and a Python Flask REST API.

> **Disclaimer:** All carbon footprint values and emission factors are educational prototype estimates, not scientifically verified lifecycle assessments (LCAs). External e-commerce websites are never scraped.

---

## 2. Problem Statement
- Consumers lack simple, transparent tools to estimate product carbon footprints.
- Marketing claims like *"Carbon Neutral"* or *"100% Biodegradable"* are often presented without verifiable evidence.
- Live scraping of e-commerce websites is unreliable and unsuitable for academic prototypes.

---

## 3. Objectives
- Provide an intuitive, responsive green-and-white sustainability dashboard.
- Verify environmental claims using evidence-grounded rules (`Supported`, `Contradicted`, `Insufficient Evidence`).
- Estimate manufacturing and transportation carbon footprints (`kg CO2e`) from a local dataset or manual input.
- Support product comparison, eco-friendly alternatives, analysis history, monthly summaries, PDF report downloads, and admin monitoring.

---

## 4. Existing Features
- **Authentication & RBAC**: Registration, login, logout, password hashing (`werkzeug.security`), session management, active/inactive status, and admin-only routes.
- **Product Carbon Footprint Analyzer**: URL-based lookup (`products.csv`) with manual fallback for external URLs, plus Manual Product Analyzer (`kg` / `grams` unit conversion).
- **Environmental Claim Verification**: Extracts claims and classifies them into `Supported`, `Contradicted`, or `Insufficient Evidence` with reasoning and public standard references (GOTS, ISO 14021, FTC Green Guides).
- **Product Comparison**: Compare 2 or 3 products from `products.csv` and highlight the lowest-carbon option.
- **Eco-Friendly Alternatives**: Recommend lower-carbon alternatives from `products.csv` with `kg CO2e` and percentage savings.
- **Analysis History & Monthly Summary**: Per-user SQLite history with `YYYY-MM` monthly aggregation and trend comparison.
- **PDF Report Generation**: Pure-Python `%PDF-1.4` report download per analysis record with owner/admin authorization.
- **Admin Dashboard**: User management (search, filter, view, activate/deactivate, safe delete) and system-wide monitoring.

---

## 5. Technologies Used
- **Backend**: Python 3.14, Flask 3.1, Pandas, Gunicorn
- **Database**: SQLite (`backend/instance/ecocart.db`)
- **Frontend**: HTML5, CSS3, Vanilla JavaScript (Fetch API)

---

## 6. Project Architecture & Folder Structure
See [ARCHITECTURE.md](ARCHITECTURE.md) for the full Mermaid system architecture diagram.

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
│   ├── requirements.txt       # Python dependencies
│   └── dataset/
│       └── products.csv       # 50 educational demo products (P001–P050)
└── frontend/
    ├── index.html             # Single-page dashboard
    ├── style.css              # Dark forest green sustainability theme
    ├── script.js              # Auth, URL/Manual analyzer, Claim verification
    ├── admin_users.js         # Admin user management & analytics
    └── features.js            # Comparison, alternatives, history, monthly, monitoring
```

---

## 7. Database Design
SQLite (`backend/instance/ecocart.db`) with `PRAGMA foreign_keys = ON`:
- **`users`**: `id`, `name`, `email` (UNIQUE), `password_hash`, `role` (`user`/`admin`), `is_active`, `created_at`
- **`analysis_history`**: `id`, `user_id` (FK -> `users.id` ON DELETE CASCADE), `product_name`, `category`, `material`, `weight_kg`, `manufacturing_location`, `delivery_location`, `transport_distance_km`, `transport_mode`, `manufacturing_kg_co2e`, `transport_kg_co2e`, `total_kg_co2e`, `source`, `created_at`

---

## 8. Dataset & Calculation Methodology
- **Dataset**: 50 demo products (`P001`–`P050`) with `https://ecocart.demo/product/<ID>` URLs.
- **Manufacturing Emissions**: `round(weight_kg * material_factor, 3)`
- **Transportation Emissions**: `round((weight_kg * distance_km * transport_factor) / 1000.0, 3)`
- **Total Emissions**: `round(manufacturing + transportation, 3)`
- **Transport Factors (`kg CO2e/tonne-km`)**: `Ship / Sea (0.016)`, `Rail (0.028)`, `Road / Truck (0.105)`, `Air (0.602)`

---

## 9. Installation, Configuration & Running Locally
```powershell
# 1. Create/activate virtual environment and install dependencies
.\venv\Scripts\pip.exe install -r backend\requirements.txt

# 2. Set required SECRET_KEY environment variable
$env:SECRET_KEY = "replace-with-a-strong-random-secret"

# 3. Start the Flask server
.\venv\Scripts\python.exe backend\app.py
```
Open `http://127.0.0.1:5000` in your browser. Register a new account via **Create account** or sign in with an existing demo account.

---

## 10. API Overview
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Analysis & Claims**: `POST /api/analyze/url`, `POST /api/analyze/manual`, `POST /api/claims/verify`, `GET /api/sample-urls`
- **Tools & Reports**: `GET /api/products`, `POST /api/products/compare`, `GET /api/products/<id>/alternatives`, `GET /api/user/history`, `GET /api/user/monthly-summary`, `GET /api/reports/analysis/<id>/pdf`
- **Admin**: `GET /api/admin/users`, `GET /api/admin/users/<id>`, `PATCH /api/admin/users/<id>/status`, `DELETE /api/admin/users/<id>`, `GET /api/admin/stats`, `GET /api/admin/monitoring`

---

## 11. Testing & Deployment
- **Syntax Check**: `.\venv\Scripts\python.exe -m py_compile backend\app.py backend\auth.py backend\admin_routes.py backend\database.py backend\claim_verifier.py backend\features_routes.py`
- **Render Deployment**:
  - **Root Directory**: `backend`
  - **Build Command**: `pip install -r requirements.txt`
  - **Start Command**: `gunicorn app:app`
  - **Environment Variables**: `SECRET_KEY` (required)

---

## 12. Limitations & Future Enhancements
- **Limitations**: Demo emission factors are educational assumptions; lifecycle scope excludes packaging, use-phase, and end-of-life disposal.
- **Future Enhancements**: Multi-material BOMs, verified LCA database integration, and multi-leg shipping.
