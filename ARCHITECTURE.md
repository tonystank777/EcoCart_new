# ECOCART - SUSTAINABLE SHOPPING ANALYZER – System Architecture

## 1. System Overview
**EcoCart** is a full-stack web application built with **Python Flask**, **Pandas**, **SQLite**, and **HTML/CSS/JavaScript**. It integrates **Pattern-Based and Rule-Based Eco-Claim Verification** (with optional Product ID-based and URL-based lookup) with a **Product Carbon Footprint Analyzer**, user authentication, analysis history, monthly carbon analytics, PDF report generation, and an Admin Dashboard.

---

## 2. End-to-End Architecture Diagram

```mermaid
flowchart TD
    User(["User / Administrator"])
    UI["EcoCart Web Interface<br/>(frontend/index.html, style.css, script.js, admin_users.js, features.js)"]

    AuthUI["Login & Registration Gate<br/>(/api/auth/register, /api/auth/login, /api/auth/logout, /api/auth/me)"]
    ClaimsUI["Module 1: Eco-Claim Verification<br/>(Optional Product ID, Optional URL &amp; Claim Text)"]
    URLAnalyzer["Module 2: Product URL Analyzer<br/>(Client-side URL validation &amp; fallback)"]
    ManualAnalyzer["Module 2: Manual Product Analyzer<br/>(kg / grams unit conversion)"]
    ToolsUI["Sustainability Tools &amp; Analytics<br/>(Comparison, Alternatives, History, Monthly Summary, Admin Monitoring)"]

    Flask["Flask Backend (backend/app.py)<br/>Blueprints: auth_bp, admin_bp, features_bp"]
    URLVal["URL &amp; Input Validation<br/>(validate_http_url, math.isfinite)"]
    CSVLookup["Local CSV Dataset Lookup<br/>(backend/dataset/products.csv – 50 products)"]
    ClaimEngine["Pattern-Based Claim Extractor &amp; Rule-Based Verifier<br/>(backend/claim_verifier.py)"]
    Calc["Carbon Emission Calculator<br/>(Manufacturing + Transport kg CO2e)"]
    PDFGen["PDF Report Generator<br/>(Pure-Python %PDF-1.4)"]
    SQLite[("SQLite Database<br/>backend/instance/ecocart.db<br/>(users, analysis_history)")]

    User --> UI
    UI --> AuthUI
    UI --> ClaimsUI
    UI --> URLAnalyzer
    UI --> ManualAnalyzer
    UI --> ToolsUI

    AuthUI -- "POST /api/auth/*" --> Flask
    ClaimsUI -- "POST /api/claims/verify" --> Flask
    URLAnalyzer -- "POST /api/analyze/url" --> Flask
    ManualAnalyzer -- "POST /api/analyze/manual" --> Flask
    ToolsUI -- "GET/POST /api/products/*, /api/user/*, /api/admin/*, /api/reports/*" --> Flask

    Flask --> URLVal
    URLVal --> CSVLookup
    Flask --> ClaimEngine
    ClaimEngine --> CSVLookup
    URLVal --> Calc
    Calc --> SQLite
    Flask --> PDFGen
    PDFGen --> SQLite
    Flask --> SQLite
```

---

## 3. Claim Verification & Carbon Analysis Workflow

```mermaid
flowchart LR
    Start(["User Submits Claim Text"]) --> InputCheck{"Optional Product ID<br/>or URL Provided?"}
    InputCheck -- "Product ID" --> IDLookup["Lookup product_id in products.csv"]
    InputCheck -- "Product URL" --> URLLookup["Normalize &amp; lookup URL in products.csv"]
    InputCheck -- "Neither (Claim Text Only)" --> Extract["Extract Claims via Regex (claim_verifier.py)"]

    IDLookup --> Extract
    URLLookup --> Extract

    Extract --> Eval{"Evaluate Using Rule-Based Logic<br/>and Local Dataset Material Evidence"}
    Eval -- "Material Matches Claim" --> Sup["Supported (Green)<br/>+ Local Material Match (GOTS as Reference)"]
    Eval -- "Material Conflicts" --> Con["Contradicted (Red)<br/>+ Dataset Conflict"]
    Eval -- "No Direct Proof" --> Ins["Insufficient Evidence (Orange)<br/>+ Missing Evidence Notice"]
```

---

## 4. Backend & Deployment Architecture
- **Flask Application (`backend/app.py`)**: Serves static frontend assets (`frontend/`) and registers three modular Blueprints:
  - `auth_bp` (`backend/auth.py`): Registration, login, logout, session check (`/api/auth/me`), `login_required`, and `admin_required` decorators.
  - `admin_bp` (`backend/admin_routes.py`): User listing/search/filtering, user details, status toggling, safe deletion, dashboard stats (`/api/admin/stats`), and system monitoring (`/api/admin/monitoring`).
  - `features_bp` (`backend/features_routes.py`): Product listing (`/api/products`), 2–3 product comparison (`/api/products/compare`), eco-friendly alternatives (`/api/products/<id>/alternatives`), user history (`/api/user/history`), monthly summary (`/api/user/monthly-summary`), and PDF report download (`/api/reports/analysis/<id>/pdf`).
- **Database (`backend/database.py`)**: SQLite (`backend/instance/ecocart.db`) with `PRAGMA foreign_keys = ON`, storing `users` and `analysis_history` (`ON DELETE CASCADE`).
- **Render Deployment**:
  - **Root Directory**: `backend`
  - **Build Command**: `pip install -r requirements.txt`
  - **Start Command**: `gunicorn app:app`
  - **Environment Variables**: `SECRET_KEY` (required)
