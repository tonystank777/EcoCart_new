
import math
import os
import logging
from pathlib import Path
from urllib.parse import urlparse

from flask import Flask, jsonify, request, send_from_directory, session
import pandas as pd

from claim_verifier import verify_claims
from auth import auth_bp
from admin_routes import admin_bp
from database import init_db, get_db_connection, ensure_admin_user


BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR.parent / "frontend"
DATASET_PATH = BASE_DIR / "dataset" / "products.csv"

app = Flask(__name__, static_folder=str(FRONTEND_DIR), static_url_path="")

# ==========================================
# AUTHENTICATION AND SESSION SECURITY
# ==========================================

secret_key = os.environ.get("SECRET_KEY")

if not secret_key:
    raise RuntimeError("SECRET_KEY environment variable is required.")

app.config["SECRET_KEY"] = secret_key
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = (
    os.environ.get("FLASK_ENV") == "production"
)

# Register authentication and admin routes
from features_routes import features_bp

app.register_blueprint(auth_bp)
app.register_blueprint(admin_bp)
app.register_blueprint(features_bp)

# ==========================================
# DATABASE INITIALIZATION + ADMIN BOOTSTRAP
# ==========================================

init_db()
ensure_admin_user()


# ==========================================
# EMISSION FACTORS
# ==========================================

MATERIAL_EMISSION_FACTORS = {
    "Organic Cotton": 3.8,
    "Recycled Polyester": 2.1,
    "Cotton": 5.5,
    "Bamboo": 1.8,
    "Stainless Steel": 6.2,
    "Aluminum": 11.5,
    "Glass": 1.4,
    "Recycled Paper": 0.9,
    "Wood": 1.1,
    "Plastic (HDPE/ABS)": 3.4,
    "Electronics (Mixed)": 28.0,
    "Ceramic": 1.6,
    "Leather": 17.0,
}

TRANSPORT_EMISSION_FACTORS = {
    "Ship / Sea": 0.016,
    "Rail": 0.028,
    "Road / Truck": 0.105,
    "Air": 0.602,
}

PROTOTYPE_DISCLAIMER = (
    "Prototype Estimate Only: These values are calculated using simplified demo "
    "emission factors for educational purposes and are not scientifically verified "
    "product carbon footprints."
)


# ==========================================
# DATABASE: SAVE ANALYSIS HISTORY
# ==========================================

def save_analysis_history(product, emissions, source):
    """
    Save a successful analysis for the currently logged-in user.

    Anonymous analyses are not saved because they have no user_id.
    """

    user_id = session.get("user_id")

    if user_id is None:
        app.logger.info(
            "Analysis not saved: no authenticated user session."
        )
        return False

    connection = get_db_connection()

    try:
        connection.execute(
            """
            INSERT INTO analysis_history (
                user_id,
                product_name,
                category,
                material,
                weight_kg,
                manufacturing_location,
                delivery_location,
                transport_distance_km,
                transport_mode,
                manufacturing_kg_co2e,
                transport_kg_co2e,
                total_kg_co2e,
                source
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                product["product_name"],
                product.get("category"),
                product.get("material"),
                product.get("weight_kg"),
                product.get("manufacturing_location"),
                product.get("delivery_location"),
                product.get("transport_distance_km"),
                product.get("transport_mode"),
                emissions["manufacturing_kg_co2e"],
                emissions["transport_kg_co2e"],
                emissions["total_kg_co2e"],
                source,
            )
        )

        connection.commit()

        app.logger.info(
            "Analysis history saved for user_id=%s", user_id
        )
        return True

    except Exception:
        app.logger.exception("Failed to save analysis history.")
        connection.rollback()
        return False

    finally:
        connection.close()


# ==========================================
# LOAD LOCAL DATASET
# ==========================================

def load_dataset() -> pd.DataFrame:
    """Load the local CSV dataset using Pandas."""

    if not DATASET_PATH.exists():
        raise FileNotFoundError(f"Dataset not found at {DATASET_PATH}")

    df = pd.read_csv(DATASET_PATH)

    df["normalized_url"] = (
        df["product_url"].astype(str).str.strip().str.rstrip("/").str.lower()
    )

    return df


# ==========================================
# FRONTEND AND HEALTH ROUTES
# ==========================================

@app.route("/")
def serve_index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/api/health", methods=["GET"])
def health_check():
    return jsonify({
        "status": "ok",
        "service": "EcoCart API"
    })


@app.route("/api/sample-urls", methods=["GET"])
def get_sample_urls():
    """Return sample URLs from the local dataset."""

    try:
        df = load_dataset()

        samples = df[
            ["product_id", "product_name", "product_url"]
        ].head(4).to_dict(orient="records")

        return jsonify({"samples": samples})

    except Exception:
        app.logger.exception("Failed to load sample URLs.")

        return jsonify({
            "error": "Failed to load sample URLs."
        }), 500


# ==========================================
# URL VALIDATION
# ==========================================

def validate_http_url(raw_url: str) -> tuple[bool, str]:
    """Validate HTTP or HTTPS URLs."""

    if not raw_url:
        return False, "Please enter a product URL to analyze."

    parsed = urlparse(raw_url)
    scheme = parsed.scheme.lower()

    if scheme not in ("http", "https"):
        return False, (
            "Unsupported URL scheme. Please enter a valid "
            "http:// or https:// product URL."
        )

    if not parsed.netloc or not parsed.hostname or "." not in parsed.hostname:
        return False, (
            "Please enter a valid product URL "
            "(e.g., https://www.amazon.in/dp/...)."
        )

    return True, ""


# ==========================================
# 1. ANALYZE PRODUCT USING URL
# ==========================================

@app.route("/api/analyze/url", methods=["POST"])
def analyze_by_url():
    """Look up a product by its URL in the local CSV dataset."""

    data = request.get_json(silent=True) or {}
    raw_url = str(data.get("url", "")).strip()

    is_valid, error_msg = validate_http_url(raw_url)

    if not is_valid:
        return jsonify({"error": error_msg}), 400

    normalized_input = raw_url.rstrip("/").lower()

    try:
        df = load_dataset()

    except Exception:
        app.logger.exception("Unable to read local dataset.")

        return jsonify({
            "error": "Unable to read local dataset."
        }), 500

    matches = df[df["normalized_url"] == normalized_input]

    if matches.empty:
        return jsonify({
            "matched": False,
            "url": raw_url,
            "message": (
                "We couldn't automatically retrieve this product's information. "
                "Please enter the product details below to continue carbon "
                "footprint analysis."
            ),
        })

    row = matches.iloc[0]

    mfg_emissions = round(
        float(row["manufacturing_emissions_kg"]), 3
    )

    trans_emissions = round(
        float(row["transport_emissions_kg"]), 3
    )

    total_emissions = round(
        mfg_emissions + trans_emissions, 3
    )

    product = {
        "product_id": str(row["product_id"]),
        "product_name": str(row["product_name"]),
        "category": str(row["category"]),
        "product_url": str(row["product_url"]),
        "material": str(row["material"]),
        "weight_kg": round(float(row["weight_kg"]), 3),
        "manufacturing_location": str(row["manufacturing_location"]),
        "delivery_location": str(row["delivery_location"]),
        "transport_distance_km": round(
            float(row["transport_distance_km"]), 1
        ),
        "transport_mode": str(row["transport_mode"]),
    }

    emissions = {
        "manufacturing_kg_co2e": mfg_emissions,
        "transport_kg_co2e": trans_emissions,
        "total_kg_co2e": total_emissions,
        "manufacturing_factor": round(
            float(row["manufacturing_emission_factor"]), 3
        ),
        "transport_factor": TRANSPORT_EMISSION_FACTORS.get(
            str(row["transport_mode"]), 0.105
        ),
    }

    # Automatically save successful URL analysis
    save_analysis_history(
        product,
        emissions,
        source="URL Dataset Analysis"
    )

    return jsonify({
        "matched": True,
        "source": "Local CSV Dataset Lookup",
        "product": product,
        "emissions": emissions,
        "disclaimer": PROTOTYPE_DISCLAIMER,
    })


# ==========================================
# 2. MANUAL PRODUCT ANALYSIS
# ==========================================

@app.route("/api/analyze/manual", methods=["POST"])
def analyze_manual():
    """Calculate estimated carbon footprint from product details."""

    data = request.get_json(silent=True) or {}

    required_text_fields = {
        "product_name": "Product Name",
        "category": "Category",
        "material": "Material",
        "manufacturing_location": "Manufacturing Location",
        "delivery_location": "Delivery Location",
        "transport_mode": "Transportation Mode",
    }

    for field, label in required_text_fields.items():

        if not str(data.get(field, "")).strip():
            return jsonify({
                "error": f"{label} is required."
            }), 400

    material = str(data["material"]).strip()

    if material not in MATERIAL_EMISSION_FACTORS:
        return jsonify({
            "error": f"Unsupported material: {material}"
        }), 400

    transport_mode = str(data["transport_mode"]).strip()

    if transport_mode not in TRANSPORT_EMISSION_FACTORS:
        return jsonify({
            "error": f"Unsupported transportation mode: {transport_mode}"
        }), 400

    try:
        weight_kg = float(data.get("weight_kg", 0))

    except (TypeError, ValueError):
        return jsonify({
            "error": "Product Weight (kg) must be a valid number."
        }), 400

    if not math.isfinite(weight_kg) or weight_kg <= 0:
        return jsonify({
            "error": (
                "Product Weight (kg) must be a finite number greater than 0."
            )
        }), 400

    try:
        distance_km = float(
            data.get("transport_distance_km", -1)
        )

    except (TypeError, ValueError):
        return jsonify({
            "error": "Transportation Distance (km) must be a valid number."
        }), 400

    if not math.isfinite(distance_km) or distance_km < 0:
        return jsonify({
            "error": (
                "Transportation Distance (km) must be a finite number "
                "(0 or greater)."
            )
        }), 400

    # Calculate emissions
    mfg_factor = MATERIAL_EMISSION_FACTORS[material]
    trans_factor = TRANSPORT_EMISSION_FACTORS[transport_mode]

    mfg_emissions = round(
        weight_kg * mfg_factor, 3
    )

    trans_emissions = round(
        (weight_kg * distance_km * trans_factor) / 1000.0, 3
    )

    total_emissions = round(
        mfg_emissions + trans_emissions, 3
    )

    product_url = str(data.get("product_url", "")).strip() or None

    product = {
        "product_id": "MANUAL",
        "product_name": str(data["product_name"]).strip(),
        "category": str(data["category"]).strip(),
        "product_url": product_url,
        "material": material,
        "weight_kg": round(weight_kg, 3),
        "manufacturing_location": str(
            data["manufacturing_location"]
        ).strip(),
        "delivery_location": str(
            data["delivery_location"]
        ).strip(),
        "transport_distance_km": round(distance_km, 1),
        "transport_mode": transport_mode,
    }

    emissions = {
        "manufacturing_kg_co2e": mfg_emissions,
        "transport_kg_co2e": trans_emissions,
        "total_kg_co2e": total_emissions,
        "manufacturing_factor": mfg_factor,
        "transport_factor": trans_factor,
    }

    # Automatically save successful manual analysis
    save_analysis_history(
        product,
        emissions,
        source="Manual Product Analysis"
    )

    return jsonify({
        "source": "Manual Product Calculation",
        "product": product,
        "emissions": emissions,
        "disclaimer": PROTOTYPE_DISCLAIMER,
    })


# ==========================================
# 3. ECO-CLAIM VERIFICATION
# ==========================================

@app.route("/api/claims/verify", methods=["POST"])
def verify_eco_claims():
    """Verify environmental claims from a URL and/or description."""

    data = request.get_json(silent=True) or {}

    raw_product_id = str(data.get("product_id", "")).strip().upper()
    raw_url = str(data.get("url", "")).strip()
    description = str(data.get("description", "")).strip()

    if not raw_product_id and not raw_url and not description:
        return jsonify({
            "error": (
                "Please provide a Product ID, Product URL, or a product "
                "description/advertisement."
            )
        }), 400

    matched_product = None

    if raw_product_id:
        try:
            df = load_dataset()
            matches = df[df["product_id"].astype(str).str.strip().str.upper() == raw_product_id]
            if matches.empty:
                return jsonify({"error": f"Product ID '{raw_product_id}' not found in dataset."}), 404
            row = matches.iloc[0]
            matched_product = {
                "product_id": str(row["product_id"]),
                "product_name": str(row["product_name"]),
                "category": str(row["category"]),
                "product_url": str(row["product_url"]),
                "material": str(row["material"]),
            }
        except Exception as exc:
            return jsonify({"error": f"Unable to read local dataset: {exc}"}), 500
    elif raw_url:
        is_valid, error_msg = validate_http_url(raw_url)

        if not is_valid:
            return jsonify({"error": error_msg}), 400

        try:
            df = load_dataset()

            normalized_input = raw_url.rstrip("/").lower()

            matches = df[
                df["normalized_url"] == normalized_input
            ]

            if not matches.empty:
                row = matches.iloc[0]

                matched_product = {
                    "product_id": str(row["product_id"]),
                    "product_name": str(row["product_name"]),
                    "category": str(row["category"]),
                    "product_url": str(row["product_url"]),
                    "material": str(row["material"]),
                }

        except Exception:
            app.logger.exception("Unable to read local dataset.")

            return jsonify({
                "error": "Unable to read local dataset."
            }), 500

    result = verify_claims(
        text=description,
        product_url=raw_url,
        matched_product=matched_product
    )

    return jsonify(result)


# ==========================================
# APPLICATION ENTRY POINT
# ==========================================

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))

    app.run(
        host="0.0.0.0",
        port=port,
        debug=True
    )
