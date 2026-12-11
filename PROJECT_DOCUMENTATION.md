# EcoCart – Product Carbon Footprint Analyzer

**Academic Project Documentation**

---

## 1. Project Title
**EcoCart – Product Carbon Footprint Analyzer**

---

## 2. Abstract
**EcoCart** is a web-based prototype application designed to estimate the carbon footprint of consumer products in kilograms of carbon dioxide equivalent (`kg CO2e`). Built with a Python Flask backend, Pandas for local CSV dataset processing, and a responsive HTML/CSS/JavaScript frontend, the system provides two primary analysis workflows: a **Product URL Analyzer** and a **Manual Product Analyzer**. When a user submits a product URL, EcoCart checks a locally maintained CSV dataset (`products.csv`) containing 50 demo products. If a match is found, it retrieves the stored product attributes and emission estimates. If no match is found (such as for external Amazon, Flipkart, or Meesho URLs), the system does not scrape external websites; instead, it presents a manual fallback form that retains the submitted URL and calculates emissions from user-provided details. All emission factors and calculations are educational prototype estimates and are not scientifically verified lifecycle assessments.

---

## 3. Introduction
Consumer awareness of environmental sustainability has grown significantly, yet estimating the carbon footprint of everyday products remains difficult for general shoppers. Full Lifecycle Assessments (LCAs) require extensive supply-chain data and specialized databases. **EcoCart** addresses this gap at an educational prototype level by offering a clean, transparent web dashboard where users can either look up pre-configured demo products by URL or manually enter product material, weight, and transportation details to view an immediate breakdown of manufacturing and transportation emissions.

---

## 4. Problem Statement
- Consumers rarely have access to transparent, easy-to-understand carbon footprint estimates when evaluating products.
- Existing sustainability tools are often complex, proprietary, or inaccessible for quick educational demonstrations.
- Scraping live e-commerce websites is unreliable, legally restricted, and unnecessary for demonstrating carbon footprint estimation logic.

Therefore, there is a need for a lightweight, self-contained prototype that demonstrates product carbon footprint estimation using a local dataset and transparent mathematical formulas.

---

## 5. Project Objectives
1. Provide a simple, responsive, green-and-white sustainability dashboard with two focused workflows: **Product URL Analyzer** and **Manual Product Analyzer**.
2. Maintain a local CSV dataset of 50 realistic demo products (`P001`–`P050`) with unique `https://ecocart.demo/product/<ID>` URLs.
3. Validate submitted HTTP/HTTPS URLs without scraping external e-commerce websites, falling back to a manual product details form when a URL is not found in the local dataset.
4. Calculate manufacturing, transportation, and total carbon emissions (`kg CO2e`) using documented demo emission factors and unit conversions (`kg` and `grams` to `kg`, and `kg` to `tonnes`).
5. Present results clearly with metric cards, a stacked percentage breakdown bar, and an explicit prototype-estimate disclaimer.

---

## 6. Existing System
In traditional or manual workflows:
- Users must search through scattered sustainability reports or spreadsheets to estimate product emissions.
- Manual calculations require looking up material emission factors, converting units (grams to kilograms, kilograms to tonnes), and computing transport emissions by hand.
- No unified, interactive interface exists to combine quick URL-based dataset lookup with manual fallback estimation.

---

## 7. Proposed System
The proposed **EcoCart** system provides:
- **Unified Web Interface**: A single-page dashboard (`index.html`) served by Flask with tab-based navigation between URL analysis and manual analysis.
- **Local Dataset Lookup**: Fast, exact-match URL lookup against `backend/dataset/products.csv` using Pandas.
- **Graceful External URL Fallback**: Accepts valid `http://` and `https://` URLs from any domain (e.g., Amazon, Flipkart, Meesho) and, when unmatched, displays a manual details form with the submitted URL preserved.
- **Automated Validation & Calculation**: Validates finite numeric inputs (`math.isfinite()`), converts grams to kilograms on the client, and computes manufacturing, transportation, and total emissions on the server.

---

## 8. System Requirements

### Hardware Requirements
- **Processor**: Dual-core CPU (Intel Core i3 or equivalent)
- **RAM**: 4 GB minimum
- **Storage**: 100 MB free disk space
- **Display**: Standard desktop or mobile screen (responsive layout)

### Software Requirements
- **Operating System**: Windows 10 / 11 (or Linux/macOS)
- **Python**: Python 3.x (tested on Python 3.14.8)
- **Python Packages** (`backend/requirements.txt`):
  - `Flask==3.1.0` (tested with `3.1.3`)
  - `pandas==2.2.3` (tested with `3.1.2`)
- **Web Browser**: Any modern browser (Chrome, Edge, Firefox)

---

## 9. Technologies Used
| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript | Dashboard UI, tab navigation, form validation, Fetch API calls, and stacked breakdown chart |
| **Backend** | Python, Flask | REST API endpoints (`/api/analyze/url`, `/api/analyze/manual`, `/api/sample-urls`, `/api/health`) and static file serving |
| **Data Processing** | Pandas | Reading and querying `products.csv` |
| **Dataset** | CSV (`products.csv`) | Local storage of 50 demo products |

---

## 10. System Architecture

```text
+-------------------------------------------------------+
|                   Frontend (Browser)                  |
|  index.html + style.css + script.js                   |
|  - Product URL Analyzer (with External URL Fallback)  |
|  - Manual Product Analyzer (kg / grams selector)      |
|  - Result Cards & Stacked Breakdown Chart             |
+---------------------------+---------------------------+
                            | HTTP / JSON (Fetch API)
                            v
+-------------------------------------------------------+
|                Backend (Flask REST API)               |
|  backend/app.py                                       |
|  - URL Validation (urllib.parse.urlparse)             |
|  - Numeric Validation (math.isfinite, bounds)         |
|  - Carbon Emission Calculator                         |
+---------------------------+---------------------------+
                            | Pandas (read_csv)
                            v
+-------------------------------------------------------+
|                Local Dataset (CSV)                    |
|  backend/dataset/products.csv (50 demo products)      |
+-------------------------------------------------------+
```

---

## 11. Module Description

### 11.1 Product URL Analyzer
Accepts any valid `http://` or `https://` URL. Validates the URL format both client-side (`new URL()`) and server-side (`urllib.parse.urlparse`), rejecting empty strings, malformed hosts, and unsupported schemes such as `javascript:` or `file:`.

### 11.2 Local CSV Dataset Lookup
Normalizes the submitted URL (trimming whitespace, removing trailing slashes, lowercasing) and searches `products.csv` via Pandas. If matched, it returns `matched: true` with the stored product details and emissions.

### 11.3 Manual Product Analyzer
Allows users to enter Product Name, Category, Material, Product Weight (`kg` or `grams`), Manufacturing Location, Delivery Location, Transportation Distance (`km`), and Transportation Mode. The same calculation endpoint (`POST /api/analyze/manual`) also powers the external URL fallback form.

### 11.4 Carbon Emission Calculator
Validates all required text fields, material/mode keys, and finite numeric bounds (`weight_kg > 0`, `transport_distance_km >= 0`), then computes manufacturing, transportation, and total emissions in `kg CO2e` rounded to 3 decimal places.

### 11.5 Results and Emission Breakdown
Displays the analysis source pill, product name and category, total footprint card, individual manufacturing and transportation cards with their emission factors, a percentage-based stacked bar chart, a product information grid, and the prototype disclaimer.

---

### 11.6 AI-Powered Company Eco-Claim Verification (`backend/claim_verifier.py`)
Accepts a product URL and/or pasted product description/advertisement via `POST /api/claims/verify`. Extracts environmental claims (such as `100% Organic Cotton`, `100% Biodegradable`, `Carbon Neutral`, `Eco-Friendly Manufacturing`, `Sustainable Product`, and `Recycled Material`) and classifies each into **Supported**, **Contradicted**, or **Insufficient Evidence** using evidence-grounded rules against `products.csv` and verified public standard references (GOTS, ISO 14021, FTC Green Guides). When external source access is unavailable or no direct evidence exists, it highlights missing evidence and returns **Insufficient Evidence** without inventing certifications or URLs.

## 12. Dataset Description (50 Demo Products)
The local dataset `backend/dataset/products.csv` contains **50 demo products** (`P001`–`P050`) across categories including Apparel, Clothing, Electronics, Home & Kitchen, Home & Living, Home Appliances, Furniture, Personal Care, Stationery, Footwear, Office Supplies, Outdoor, Groceries, and Accessories.

**Dataset Schema (13 Columns):**
- `product_id` (`P001`–`P050`)
- `product_name`
- `category`
- `product_url` (`https://ecocart.demo/product/P001` – `P050`)
- `material`
- `weight_kg`
- `manufacturing_location`
- `delivery_location`
- `transport_distance_km`
- `transport_mode`
- `manufacturing_emission_factor`
- `manufacturing_emissions_kg`
- `transport_emissions_kg`

---

## 13. Carbon Emission Calculation Methodology
All calculations use simplified educational demo factors:

1. **Unit Conversion (Frontend)**:
   $$\text{Weight (kg)} = \begin{cases} \text{Weight} / 1000 & \text{if unit is grams} \\ \text{Weight} & \text{if unit is kg} \end{cases}$$
2. **Manufacturing Emissions (`kg CO2e`)**:
   $$\text{Manufacturing Emissions} = \text{round}(\text{Weight (kg)} \times \text{Material Factor}, 3)$$
3. **Transportation Emissions (`kg CO2e`)**:
   $$\text{Transportation Emissions} = \text{round}\left(\frac{\text{Weight (kg)} \times \text{Distance (km)} \times \text{Transport Factor}}{1000}, 3\right)$$
4. **Total Carbon Footprint (`kg CO2e`)**:
   $$\text{Total Emissions} = \text{round}(\text{Manufacturing Emissions} + \text{Transportation Emissions}, 3)$$

**Documented Demo Material Factors (`kg CO2e / kg`):**
`Recycled Paper (0.9)`, `Wood (1.1)`, `Glass (1.4)`, `Ceramic (1.6)`, `Bamboo (1.8)`, `Recycled Polyester (2.1)`, `Plastic (HDPE/ABS) (3.4)`, `Organic Cotton (3.8)`, `Cotton (5.5)`, `Stainless Steel (6.2)`, `Aluminum (11.5)`, `Leather (17.0)`, `Electronics (Mixed) (28.0)`.

---

## 14. Transportation Emission Factors
| Transportation Mode | Emission Factor (`kg CO2e / tonne-km`) |
| :--- | :--- |
| `Ship / Sea` | `0.016` |
| `Rail` | `0.028` |
| `Road / Truck` | `0.105` |
| `Air` | `0.602` |

---

## 15. System Workflow
1. User opens `http://127.0.0.1:5000` and selects either **Product URL Analyzer** or **Manual Product Analyzer**.
2. **URL Flow**:
   - User pastes a URL and clicks **Analyze Product**.
   - Frontend validates URL syntax; backend validates HTTP/HTTPS scheme and checks `products.csv`.
   - If matched, results are displayed immediately.
   - If unmatched, the manual fallback form appears with the submitted URL retained; user fills in product details and submits to `/api/analyze/manual`.
3. **Manual Flow**:
   - User enters product details, selects `kg` or `grams`, and clicks **Analyze Product**.
   - Frontend converts `grams` to `kg` if selected and posts to `/api/analyze/manual`.
   - Backend validates inputs, computes emissions, and returns JSON for rendering.

---

## 16. Implementation Details
- **Project Structure**:
  - `backend/app.py`: Flask application, validation helpers, emission factor dictionaries, and REST API routes.
  - `backend/requirements.txt`: Python dependencies (`Flask`, `pandas`).
  - `backend/dataset/products.csv`: 50-row demo product dataset.
  - `frontend/index.html`: Semantic HTML5 dashboard with two tabs, fallback form, and result section.
  - `frontend/style.css`: Responsive CSS3 with green-and-white sustainability variables.
  - `frontend/script.js`: Tab switching, sample URL chip loading, URL/manual form handlers, and result rendering.

---

## 17. Testing and Validation Results
All tests were executed using Flask's `test_client()` in the project's virtual environment:
- **Dataset Integrity**: 50 products (`P001`–`P050`), 0 duplicate IDs, 0 duplicate URLs, 0 missing values, 0 invalid weights/distances, and 0 formula mismatches.
- **URL Matching**: All 50 `https://ecocart.demo/product/P001`–`P050` URLs returned `200 OK` with `matched: true`.
- **External URL Fallback**: Unmatched Amazon, Flipkart, and Meesho URLs returned `200 OK` with `matched: false` and preserved the original URL.
- **URL Validation**: Empty strings, malformed hosts, and `javascript:` / `file:` / `ftp:` schemes returned `400 Bad Request`.
- **Numeric Validation & Unit Conversion**: `250g` converted to `0.25 kg` (`0.958 kg CO2e` for Organic Cotton, 320 km Road/Truck); `0`, `-0.5`, `NaN`, `Infinity`, `-Infinity` weights and `-10` distance all returned `400 Bad Request`.
- **Transport Mode Ordering (1 kg, 1000 km)**: `Ship / Sea (0.016)` < `Rail (0.028)` < `Road / Truck (0.105)` < `Air (0.602)`.

---

## 18. Advantages
- Clean, distraction-free UI focused solely on carbon footprint estimation.
- Transparent, explainable formulas with zero hidden black-box calculations.
- Ethical design: no web scraping or fake live e-commerce integrations.
- Works completely offline/locally once dependencies are installed.

---

## 19. Limitations
- Emission factors are simplified educational assumptions, not verified LCA database values (e.g., ecoinvent or DEFRA).
- Lifecycle scope is limited to single-material manufacturing and single-leg transportation; packaging, warehousing, use-phase energy, and end-of-life disposal are excluded.
- Unmatched external URLs require manual user input.

---

## 20. Future Enhancements
- Support multi-material bill-of-materials (BOM) breakdowns.
- Add packaging weight and end-of-life recycling/disposal factors.
- Integrate verified open-source LCA emission factor datasets.
- Add exportable PDF/CSV analysis reports.

---

## 21. Conclusion
**EcoCart** successfully demonstrates a complete, functional, and transparent prototype for product carbon footprint analysis. By combining a 50-product local CSV dataset, strict input and URL validation, a manual fallback workflow for external URLs, and a responsive sustainability dashboard, the project fulfills its academic objectives while maintaining clear scientific disclaimers.
