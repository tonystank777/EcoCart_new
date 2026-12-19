# ECOCART - SUSTAINABLE SHOPPING ANALYZER

**Project Documentation**

---

## 1. Abstract
**EcoCart** is a full-stack web application designed to help users evaluate product sustainability by combining **Pattern-Based and Rule-Based Eco-Claim Verification** with a **Product Carbon Footprint Analyzer**. Built with Python Flask, Pandas, SQLite, and HTML/CSS/JavaScript, EcoCart verifies environmental marketing claims against a locally maintained 50-product CSV dataset (`products.csv`) and public standard references, while calculating manufacturing and transportation carbon footprints (`kg CO2e`). The system includes user authentication, per-user analysis history, monthly carbon analytics, 2–3 product comparison, eco-friendly alternative recommendations, downloadable PDF reports, and an Admin Dashboard. All carbon values and claim-verification outputs are educational prototype estimates and do not scrape external e-commerce websites.

---

## 2. Introduction
Consumers increasingly encounter sustainability claims such as *"100% Organic Cotton"*, *"100% Biodegradable"*, and *"Carbon Neutral"*, yet lack accessible tools to check whether those claims are supported by product data. EcoCart provides a unified, transparent sustainability dashboard that pairs evidence-grounded claim verification with carbon footprint estimation.

---

## 3. Problem Statement
- Consumers cannot easily verify whether environmental marketing claims match a product's actual material composition.
- Estimating manufacturing and transportation emissions manually requires unit conversions (`grams` to `kg`, `kg` to `tonnes`) and emission factor lookups.
- Scraping live e-commerce websites is unreliable and unsuitable for academic prototypes.
- Users lack a unified platform for environmental claim verification and product carbon footprint analysis.

---

## 4. Objectives
1. Provide a secure, role-based web application with user registration, login, and admin management.
2. Implement **Product ID-based** and **URL-based** eco-claim verification (`Supported`, `Contradicted`, `Insufficient Evidence`) without inventing certifications or scraping external sites.
3. Calculate manufacturing, transportation, and total carbon footprints (`kg CO2e`) from `products.csv` or manual input.
4. Provide product comparison (2–3 products), eco-friendly alternatives, user analysis history, monthly carbon summaries, and downloadable PDF reports.
5. Provide an Admin Dashboard for user management and system-wide carbon monitoring.

---

## 5. Existing System vs. Proposed System
- **Existing System**: Fragmented spreadsheets, manual unit conversions, and unverified marketing claims with no centralized history or reporting.
- **Proposed System (EcoCart)**: A local-first Flask + SQLite web application with automated validation, transparent formulas, evidence-grounded claim classification, PDF reporting, and admin monitoring.

---

## 6. System Requirements & Technology Stack
- **Backend**: Python 3.14.8, Flask 3.1, Pandas, Gunicorn
- **Database**: SQLite (`backend/instance/ecocart.db`)
- **Frontend**: HTML5, CSS3, Vanilla JavaScript (Fetch API)
- **Hosting**: Render (`gunicorn app:app`)

---

## 7. System Architecture
EcoCart follows a modular three-tier architecture:
1. **Presentation Layer (`frontend/`)**: `index.html`, `style.css`, `script.js`, `admin_users.js`, `features.js`.
2. **Application Layer (`backend/`)**: `app.py` (core routes), `auth.py` (`auth_bp`), `admin_routes.py` (`admin_bp`), `features_routes.py` (`features_bp`), `claim_verifier.py`.
3. **Data Layer**: `backend/dataset/products.csv` (50 demo products) and `backend/instance/ecocart.db` (SQLite).

---

## 8. Dataset Description
`backend/dataset/products.csv` contains **50 educational demo products** (`P001`–`P050`) across Apparel, Clothing, Electronics, Home & Kitchen, Home Appliances, Furniture, Personal Care, Stationery, Footwear, Office Supplies, Outdoor, Groceries, and Accessories. Each product has a unique demo URL (`https://ecocart.demo/product/P001`–`P050`), material, weight (`kg`), manufacturing/delivery locations, transport distance (`km`), transport mode, and pre-computed demo emissions.

---

## 9. Carbon Calculation Methodology
1. **Unit Conversion**: Grams are converted to kilograms (`weight_g / 1000`) on the client before submission.
2. **Manufacturing Emissions (`kg CO2e`)**: `round(weight_kg * material_factor, 3)`
3. **Transportation Emissions (`kg CO2e`)**: `round((weight_kg * distance_km * transport_factor) / 1000.0, 3)`
   - Factors (`kg CO2e/tonne-km`): `Ship / Sea (0.016)`, `Rail (0.028)`, `Road / Truck (0.105)`, `Air (0.602)`
4. **Total Carbon Footprint (`kg CO2e`)**: `round(manufacturing + transportation, 3)`

---

## 10. Product Analysis & Eco-Claim Verification
- **Product URL Analyzer (`POST /api/analyze/url`)**: Checks `products.csv` first; unmatched external URLs (Amazon, Flipkart, Meesho) trigger a manual fallback form with the URL retained.
- **Manual Product Analyzer (`POST /api/analyze/manual`)**: Validates finite numeric inputs (`math.isfinite()`) and computes emissions.
- **Eco-Claim Verification (`POST /api/claims/verify`, `backend/claim_verifier.py`)**:
  - Implements **Pattern-Based Environmental Claim Extraction** (regex) and **Rule-Based Evidence Verification** in Python—no ML model, deep learning model, or LLM is used.
  - Accepts an optional **Product ID** (`#claims-product-id`), optional **Product URL** (`#claims-url`), and **environmental claim text** (`#claims-description`).
  - **Product ID-based lookup** (commit `a054b5f`): Looks up `product_id` in `products.csv` and normalizes `material` (`.strip().lower()`) before evaluating claims.
  - Classifies claims into:
    - **Supported (Green)**: Local dataset material directly supports the claim (e.g., `P001` `Organic Cotton` + `100% Organic Cotton`; `P004` `Recycled Polyester` + `Recycled Material`).
    - **Contradicted (Red)**: Local dataset material conflicts with the claim (e.g., `P015` `Plastic (HDPE/ABS)` + `Organic Cotton`; `P002` `Stainless Steel` + `100% Biodegradable`).
    - **Insufficient Evidence (Orange)**: Broad claims (`Carbon Neutral`, `Eco-Friendly Manufacturing`, `Sustainable Product`) or unverified external URLs without direct proof.
  - Mentions **GOTS**, **ISO 14021**, and **FTC Green Guides** as reference standards only; external certification databases and sustainability reports are not queried.

---

## 11. User Authentication, History, Analytics & Admin Management
- **Authentication (`backend/auth.py`)**: Password hashing via `werkzeug.security`, session cookies, `login_required` (`401`), and `admin_required` (`403`).
- **Analysis History & Monthly Summary (`backend/features_routes.py`)**: Saves authenticated analyses to `analysis_history`, provides `GET /api/user/history`, `GET /api/user/monthly-summary`, and pure-Python `%PDF-1.4` report downloads (`GET /api/reports/analysis/<id>/pdf`).
- **Admin Management (`backend/admin_routes.py`)**: User search, active/inactive filtering, user details with 3-decimal carbon history, account activation/deactivation, safe deletion, `/api/admin/stats`, and `/api/admin/monitoring`.

---

## 12. Testing, Deployment, Limitations & Future Enhancements
- **Testing**: Verified via `py_compile`, `git diff --check`, Flask `test_client()` regression suite, and live browser testing on both `http://127.0.0.1:5000/` and `https://ecocart-new.onrender.com/`.
- **Deployment**: Configured for Render (`Root Directory: backend`, `Build: pip install -r requirements.txt`, `Start: gunicorn app:app`, `SECRET_KEY` env var).
- **Limitations**: Demo emission factors are educational assumptions; Render Free tier uses an ephemeral filesystem for SQLite; live external certification databases are not queried.
- **Future Enhancements**: Managed PostgreSQL persistence, multi-material BOMs, and verified LCA database integration.

---

## 13. Conclusion
**EcoCart** delivers a complete, tested, and demonstrable prototype for sustainable shopping, combining evidence-grounded eco-claim verification with transparent carbon footprint analysis.
