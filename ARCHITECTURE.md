# EcoCart – System Architecture

```mermaid
flowchart TD
    User(["User"])
    UI["EcoCart Web Interface<br/>(HTML, CSS, JavaScript)"]

    ClaimsUI["Module 1: Eco-Claim Verification<br/>(URL &amp; Description Input)"]
    URLAnalyzer["Module 2: Product URL Analyzer<br/>(Client-side URL check &amp; form)"]
    ManualAnalyzer["Manual Product Analyzer<br/>(kg / grams unit conversion)"]
    FallbackForm["Manual Fallback Form<br/>(Retains submitted URL)"]

    Flask["Flask Backend<br/>(backend/app.py)"]
    URLVal["URL Validation<br/>(validate_http_url)"]
    CSVLookup["Local CSV Dataset Lookup<br/>(backend/dataset/products.csv)"]
    MatchDec{"Match Found?"}

    Calc["Carbon Emission Calculator<br/>(Numeric &amp; factor validation)"]
    MfgCalc["Manufacturing Emissions<br/>(weight_kg * material_factor)"]
    TransCalc["Transportation Emissions<br/>((weight_kg * distance_km * transport_factor) / 1000)"]
    TotalCalc["Total Carbon Footprint<br/>(manufacturing + transport kg CO2e)"]

    Results["Results Dashboard<br/>(Metric cards, stacked breakdown chart &amp; product info)"]

    User --> UI
    UI --> ClaimsUI
    UI --> URLAnalyzer
    UI --> ManualAnalyzer

    ClaimsUI -- "POST /api/claims/verify" --> Flask

    URLAnalyzer -- "POST /api/analyze/url" --> Flask
    Flask --> URLVal
    URLVal --> CSVLookup
    CSVLookup --> MatchDec

    MatchDec -- "Yes: Retrieve product &amp; stored emissions" --> Results
    MatchDec -- "No: matched=false" --> FallbackForm

    FallbackForm -- "POST /api/analyze/manual" --> Flask
    ManualAnalyzer -- "POST /api/analyze/manual" --> Flask

    Flask --> Calc
    Calc --> MfgCalc
    Calc --> TransCalc
    MfgCalc --> TotalCalc
    TransCalc --> TotalCalc
    TotalCalc --> Results
```

## Architecture Overview

1. **Frontend (`frontend/index.html`, `style.css`, `script.js`)**:
   - Presents two main workflows: **Product URL Analyzer** and **Manual Product Analyzer** (also loads sample URLs via `GET /api/sample-urls`).
   - Validates URLs client-side and converts `grams` to `kg` before sending requests to the backend.
2. **Backend (`backend/app.py`)**:
   - **`POST /api/analyze/url`**: Validates the `http://` or `https://` URL using `validate_http_url()` and queries `backend/dataset/products.csv` via Pandas. If a match is found, it returns the stored product details and emission values. If no match is found, it returns `matched: false` so the frontend displays the **Manual Fallback Form** with the submitted URL retained (no external websites are scraped).
   - **`POST /api/analyze/manual`**: Validates all product fields and finite numeric bounds (`math.isfinite()`), then computes manufacturing, transportation, and total emissions (`kg CO2e`) using the documented demo emission factors.
3. **Results Dashboard**:
   - Renders the product information, manufacturing and transportation emission cards, total carbon footprint, percentage-based stacked breakdown bar, and prototype-estimate disclaimer.
