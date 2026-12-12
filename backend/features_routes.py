from pathlib import Path
from flask import Blueprint, jsonify, request, Response
import pandas as pd

from auth import login_required, get_session_user
from database import get_db_connection

features_bp = Blueprint("features", __name__)

BASE_DIR = Path(__file__).resolve().parent
DATASET_PATH = BASE_DIR / "dataset" / "products.csv"


def _load_products_df() -> pd.DataFrame:
    df = pd.read_csv(DATASET_PATH)
    df["total_kg_co2e"] = (
        df["manufacturing_emissions_kg"].astype(float)
        + df["transport_emissions_kg"].astype(float)
    ).round(3)
    return df


@features_bp.route("/api/products", methods=["GET"])
def list_products():
    """Return all products from products.csv for comparison and alternative selectors."""
    try:
        df = _load_products_df()
        items = df[
            [
                "product_id",
                "product_name",
                "category",
                "material",
                "weight_kg",
                "manufacturing_emissions_kg",
                "transport_emissions_kg",
                "total_kg_co2e",
            ]
        ].to_dict(orient="records")
        return jsonify({"products": items})
    except Exception as exc:
        return jsonify({"error": f"Unable to load products: {exc}"}), 500


@features_bp.route("/api/products/compare", methods=["POST"])
def compare_products():
    """Compare two or more products from products.csv."""
    data = request.get_json(silent=True) or {}
    product_ids = data.get("product_ids", [])

    if not isinstance(product_ids, list) or len(product_ids) < 2:
        return jsonify({"error": "Please select at least 2 products to compare."}), 400

    cleaned_ids = [str(pid).strip().upper() for pid in product_ids if str(pid).strip()]
    if len(set(cleaned_ids)) < 2:
        return jsonify({"error": "Please select at least 2 distinct products to compare."}), 400

    try:
        df = _load_products_df()
    except Exception as exc:
        return jsonify({"error": f"Unable to load dataset: {exc}"}), 500

    matched = df[df["product_id"].isin(cleaned_ids)]
    if len(matched) < 2:
        return jsonify({"error": "One or more selected products were not found in the dataset."}), 404

    products = matched[
        [
            "product_id",
            "product_name",
            "category",
            "material",
            "weight_kg",
            "manufacturing_emissions_kg",
            "transport_emissions_kg",
            "total_kg_co2e",
        ]
    ].to_dict(orient="records")

    lowest = min(products, key=lambda x: x["total_kg_co2e"])
    highest = max(products, key=lambda x: x["total_kg_co2e"])
    diff = round(highest["total_kg_co2e"] - lowest["total_kg_co2e"], 3)

    summary = (
        f"{lowest['product_name']} ({lowest['product_id']}) has the lowest carbon footprint at "
        f"{lowest['total_kg_co2e']} kg CO2e, saving {diff} kg CO2e compared to "
        f"{highest['product_name']} ({highest['total_kg_co2e']} kg CO2e)."
    )

    return jsonify(
        {
            "products": products,
            "lowest_product_id": lowest["product_id"],
            "summary": summary,
        }
    )


@features_bp.route("/api/products/<string:product_id>/alternatives", methods=["GET"])
def get_eco_alternatives(product_id: str):
    """Recommend lower-carbon alternatives from products.csv."""
    pid = product_id.strip().upper()
    try:
        df = _load_products_df()
    except Exception as exc:
        return jsonify({"error": f"Unable to load dataset: {exc}"}), 500

    target_rows = df[df["product_id"] == pid]
    if target_rows.empty:
        return jsonify({"error": f"Product '{pid}' not found in dataset."}), 404

    target = target_rows.iloc[0]
    target_total = float(target["total_kg_co2e"])

    # Prefer same category first, otherwise any lower-emission product, excluding itself
    candidates = df[(df["product_id"] != pid) & (df["total_kg_co2e"] < target_total)].copy()
    same_cat = candidates[candidates["category"] == target["category"]]
    pool = same_cat if not same_cat.empty else candidates

    pool = pool.sort_values(by="total_kg_co2e", ascending=True).head(5)

    alternatives = []
    for _, row in pool.iterrows():
        alt_total = float(row["total_kg_co2e"])
        reduction = round(target_total - alt_total, 3)
        pct = round((reduction / target_total) * 100.0, 1) if target_total > 0 else 0.0
        alternatives.append(
            {
                "product_id": str(row["product_id"]),
                "product_name": str(row["product_name"]),
                "category": str(row["category"]),
                "material": str(row["material"]),
                "total_kg_co2e": alt_total,
                "reduction_kg_co2e": reduction,
                "reduction_pct": pct,
            }
        )

    return jsonify(
        {
            "original": {
                "product_id": str(target["product_id"]),
                "product_name": str(target["product_name"]),
                "category": str(target["category"]),
                "material": str(target["material"]),
                "total_kg_co2e": target_total,
            },
            "alternatives": alternatives,
            "message": (
                "No lower-carbon alternative exists in the current dataset for this product."
                if not alternatives
                else f"Found {len(alternatives)} lower-carbon alternative(s)."
            ),
        }
    )


def _escape_pdf_text(text: str) -> str:
    return str(text).replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _build_simple_pdf(lines: list[str]) -> bytes:
    """Generate a valid single-page PDF 1.4 document with pure Python."""
    content_lines = ["BT", "/F1 11 Tf", "50 760 Td", "16 TL"]
    for idx, line in enumerate(lines):
        escaped = _escape_pdf_text(line)
        if idx == 0:
            content_lines.append(f"({escaped}) Tj")
        else:
            content_lines.append(f"T* ({escaped}) Tj")
    content_lines.append("ET")
    stream_data = "\n".join(content_lines).encode("latin-1", errors="replace")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        f"4 0 obj\n<< /Length {len(stream_data)} >>\nstream\n".encode("ascii")
        + stream_data
        + b"\nendstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)

    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "ascii"
        )
    )
    return bytes(pdf)


@features_bp.route("/api/reports/analysis/<int:analysis_id>/pdf", methods=["GET"])
@login_required
def download_analysis_pdf(analysis_id: int):
    """Generate and download a PDF report for an analysis_history record owned by the user."""
    user = get_session_user()
    connection = get_db_connection()
    try:
        row = connection.execute(
            """
            SELECT a.*, u.name AS user_name, u.email AS user_email
            FROM analysis_history a
            INNER JOIN users u ON u.id = a.user_id
            WHERE a.id = ?
            """,
            (analysis_id,),
        ).fetchone()
    finally:
        connection.close()

    if row is None:
        return jsonify({"error": "Analysis record not found."}), 404

    if row["user_id"] != user["id"] and user["role"] != "admin":
        return jsonify({"error": "Unauthorized access to this analysis report."}), 403

    lines = [
        "EcoCart - Product Carbon Footprint Analysis Report",
        "------------------------------------------------------------",
        f"Report ID: #{row['id']}",
        f"User: {row['user_name']} ({row['user_email']})",
        f"Analysis Date: {row['created_at']}",
        "",
        "Product Information:",
        f"  Product Name: {row['product_name']}",
        f"  Category: {row['category'] or 'N/A'}",
        f"  Material: {row['material'] or 'N/A'}",
        f"  Weight: {row['weight_kg'] if row['weight_kg'] is not None else 'N/A'} kg",
        f"  Route: {row['manufacturing_location'] or 'N/A'} -> {row['delivery_location'] or 'N/A'}",
        f"  Transport: {row['transport_distance_km'] or 0} km via {row['transport_mode'] or 'N/A'}",
        "",
        "Carbon Footprint Breakdown (kg CO2e):",
        f"  Manufacturing Emissions: {row['manufacturing_kg_co2e']} kg CO2e",
        f"  Transportation Emissions: {row['transport_kg_co2e']} kg CO2e",
        f"  Total Estimated Footprint: {row['total_kg_co2e']} kg CO2e",
        f"  Source: {row['source'] or 'EcoCart Analyzer'}",
        "",
        "Environmental Recommendations:",
        "  - Prefer recycled or low-impact materials (e.g., Bamboo, Recycled Paper).",
        "  - Choose Sea or Rail transport over Air freight where possible.",
        "",
        "Disclaimer: Prototype estimates for educational use only, not verified LCAs.",
    ]

    pdf_bytes = _build_simple_pdf(lines)
    return Response(
        pdf_bytes,
        mimetype="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=ecocart_report_{analysis_id}.pdf"},
    )


@features_bp.route("/api/user/history", methods=["GET"])
@login_required
def get_user_history():
    """Return analysis history records belonging to the logged-in user."""
    user = get_session_user()
    connection = get_db_connection()
    try:
        rows = connection.execute(
            """
            SELECT id, product_name, category, total_kg_co2e, source, created_at
            FROM analysis_history
            WHERE user_id = ?
            ORDER BY created_at DESC, id DESC
            LIMIT 50
            """,
            (user["id"],),
        ).fetchall()
    finally:
        connection.close()

    history = [
        {
            "id": r["id"],
            "product_name": r["product_name"],
            "category": r["category"],
            "total_kg_co2e": r["total_kg_co2e"],
            "source": r["source"],
            "created_at": r["created_at"],
        }
        for r in rows
    ]
    return jsonify({"history": history})


@features_bp.route("/api/user/monthly-summary", methods=["GET"])
@login_required
def get_monthly_summary():
    """Return monthly carbon footprint analytics for the logged-in user."""
    user = get_session_user()
    connection = get_db_connection()
    try:
        rows = connection.execute(
            """
            SELECT
                strftime('%Y-%m', created_at) AS month,
                COUNT(*) AS analysis_count,
                ROUND(COALESCE(SUM(total_kg_co2e), 0), 3) AS total_kg_co2e,
                ROUND(COALESCE(AVG(total_kg_co2e), 0), 3) AS avg_kg_co2e
            FROM analysis_history
            WHERE user_id = ?
            GROUP BY strftime('%Y-%m', created_at)
            ORDER BY month DESC
            """,
            (user["id"],),
        ).fetchall()
    finally:
        connection.close()

    months = [
        {
            "month": r["month"],
            "analysis_count": r["analysis_count"],
            "total_kg_co2e": r["total_kg_co2e"],
            "avg_kg_co2e": r["avg_kg_co2e"],
        }
        for r in rows
    ]

    current_month = months[0] if len(months) >= 1 else None
    previous_month = months[1] if len(months) >= 2 else None

    trend = "No comparison data available"
    if current_month and previous_month:
        diff = round(current_month["total_kg_co2e"] - previous_month["total_kg_co2e"], 3)
        if diff > 0:
            trend = f"Increased by {diff} kg CO2e compared to {previous_month['month']}"
        elif diff < 0:
            trend = f"Decreased by {abs(diff)} kg CO2e compared to {previous_month['month']}"
        else:
            trend = f"Unchanged compared to {previous_month['month']}"

    return jsonify(
        {
            "months": months,
            "current_month": current_month,
            "previous_month": previous_month,
            "trend": trend,
        }
    )
