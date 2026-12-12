
from flask import Blueprint, jsonify, request

from auth import admin_required
from database import get_db_connection

admin_bp = Blueprint("admin", __name__)


# 1. VIEW AND SEARCH USERS
@admin_bp.route("/api/admin/users", methods=["GET"])
@admin_required
def get_all_users():
    connection = get_db_connection()

    try:
        search = request.args.get("q", "").strip()
        status = request.args.get("status", "all").lower()

        query = """
            SELECT
                u.id,
                u.name,
                u.email,
                u.role,
                u.is_active,
                u.created_at,
                COUNT(a.id) AS total_analyses
            FROM users u
            LEFT JOIN analysis_history a ON a.user_id = u.id
            WHERE u.role = 'user'
        """

        params = []

        if search:
            query += " AND (u.name LIKE ? OR u.email LIKE ?)"
            params.extend([f"%{search}%", f"%{search}%"])

        if status == "active":
            query += " AND u.is_active = 1"
        elif status == "inactive":
            query += " AND u.is_active = 0"
        elif status != "all":
            return jsonify({
                "success": False,
                "error": "Invalid status filter."
            }), 400

        query += """
            GROUP BY u.id
            ORDER BY u.created_at DESC
        """

        users = connection.execute(query, params).fetchall()

        user_list = [
            {
                "id": user["id"],
                "name": user["name"],
                "email": user["email"],
                "role": user["role"],
                "is_active": bool(user["is_active"]),
                "created_at": user["created_at"],
                "total_analyses": user["total_analyses"]
            }
            for user in users
        ]

        return jsonify({
            "success": True,
            "total_users": len(user_list),
            "users": user_list
        }), 200

    finally:
        connection.close()


# 2. VIEW INDIVIDUAL USER DETAILS
@admin_bp.route("/api/admin/users/<int:user_id>", methods=["GET"])
@admin_required
def get_user_details(user_id):
    connection = get_db_connection()

    try:
        user = connection.execute("""
            SELECT id, name, email, role, is_active, created_at
            FROM users
            WHERE id = ? AND role = 'user'
        """, (user_id,)).fetchone()

        if user is None:
            return jsonify({
                "success": False,
                "error": "User not found."
            }), 404

        analyses = connection.execute("""
            SELECT
                id,
                product_name,
                category,
                material,
                total_kg_co2e,
                source,
                created_at
            FROM analysis_history
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT 20
        """, (user_id,)).fetchall()

        total_analyses = connection.execute("""
            SELECT COUNT(*) AS total
            FROM analysis_history
            WHERE user_id = ?
        """, (user_id,)).fetchone()["total"]

        return jsonify({
            "success": True,
            "user": {
                "id": user["id"],
                "name": user["name"],
                "email": user["email"],
                "role": user["role"],
                "is_active": bool(user["is_active"]),
                "created_at": user["created_at"]
            },
            "total_analyses": total_analyses,
            "recent_analyses": [
                dict(analysis) for analysis in analyses
            ]
        }), 200

    finally:
        connection.close()


# 3. ACTIVATE / DEACTIVATE USER
@admin_bp.route(
    "/api/admin/users/<int:user_id>/status",
    methods=["PATCH"]
)
@admin_required
def update_user_status(user_id):
    data = request.get_json(silent=True) or {}
    is_active = data.get("is_active")

    if type(is_active) is not bool:
        return jsonify({
            "success": False,
            "error": "is_active must be true or false."
        }), 400

    connection = get_db_connection()

    try:
        user = connection.execute("""
            SELECT id, is_active
            FROM users
            WHERE id = ? AND role = 'user'
        """, (user_id,)).fetchone()

        if user is None:
            return jsonify({
                "success": False,
                "error": "User not found."
            }), 404

        connection.execute("""
            UPDATE users
            SET is_active = ?
            WHERE id = ? AND role = 'user'
        """, (int(is_active), user_id))

        connection.commit()

        return jsonify({
            "success": True,
            "message": (
                "User activated successfully."
                if is_active else
                "User deactivated successfully."
            ),
            "user_id": user_id,
            "is_active": is_active
        }), 200

    finally:
        connection.close()


# 4. DELETE USER
@admin_bp.route("/api/admin/users/<int:user_id>", methods=["DELETE"])
@admin_required
def delete_user(user_id):
    connection = get_db_connection()

    try:
        user = connection.execute("""
            SELECT id, role
            FROM users
            WHERE id = ?
        """, (user_id,)).fetchone()

        if user is None:
            return jsonify({
                "success": False,
                "error": "User not found."
            }), 404

        if user["role"] != "user":
            return jsonify({
                "success": False,
                "error": "Admin accounts cannot be deleted."
            }), 403

        connection.execute("""
            DELETE FROM users
            WHERE id = ? AND role = 'user'
        """, (user_id,))

        connection.commit()

        return jsonify({
            "success": True,
            "message": "User and associated analysis history deleted successfully."
        }), 200

    finally:
        connection.close()


# 5. ADMIN DASHBOARD ANALYTICS
@admin_bp.route("/api/admin/stats", methods=["GET"])
@admin_required
def get_admin_stats():
    connection = get_db_connection()

    try:
        total_users = connection.execute("""
            SELECT COUNT(*) AS total
            FROM users WHERE role = 'user'
        """).fetchone()["total"]

        active_users = connection.execute("""
            SELECT COUNT(*) AS total
            FROM users
            WHERE role = 'user' AND is_active = 1
        """).fetchone()["total"]

        inactive_users = connection.execute("""
            SELECT COUNT(*) AS total
            FROM users
            WHERE role = 'user' AND is_active = 0
        """).fetchone()["total"]

        total_analyses = connection.execute("""
            SELECT COUNT(*) AS total
            FROM analysis_history
        """).fetchone()["total"]

        total_carbon = connection.execute("""
            SELECT COALESCE(SUM(total_kg_co2e), 0) AS total
            FROM analysis_history
        """).fetchone()["total"]

        recent_analyses = connection.execute("""
            SELECT COUNT(*) AS total
            FROM analysis_history
            WHERE created_at >= datetime('now', '-7 days')
        """).fetchone()["total"]

        return jsonify({
            "success": True,
            "stats": {
                "total_users": total_users,
                "active_users": active_users,
                "inactive_users": inactive_users,
                "total_analyses": total_analyses,
                "total_carbon_kg": round(total_carbon, 3),
                "recent_analyses": recent_analyses
            }
        }), 200

    finally:
        connection.close()


# 6. ADMIN ACTIVITY AND USER ANALYSIS MONITORING
@admin_bp.route("/api/admin/monitoring", methods=["GET"])
@admin_required
def get_admin_monitoring():
    connection = get_db_connection()

    try:
        # Overall analysis summary
        summary = connection.execute("""
            SELECT
                COUNT(*) AS total_analyses,
                COALESCE(SUM(total_kg_co2e), 0) AS total_carbon,
                COALESCE(AVG(total_kg_co2e), 0) AS average_carbon,
                COALESCE(MAX(total_kg_co2e), 0) AS highest_carbon
            FROM analysis_history
        """).fetchone()

        # Recent analyses from all users
        recent_analyses = connection.execute("""
            SELECT
                a.id,
                a.user_id,
                u.name AS user_name,
                u.email AS user_email,
                a.product_name,
                a.category,
                a.material,
                a.weight_kg,
                a.manufacturing_location,
                a.delivery_location,
                a.transport_distance_km,
                a.transport_mode,
                a.manufacturing_kg_co2e,
                a.transport_kg_co2e,
                a.total_kg_co2e,
                a.source,
                a.created_at
            FROM analysis_history a
            INNER JOIN users u ON u.id = a.user_id
            ORDER BY a.created_at DESC, a.id DESC
            LIMIT 50
        """).fetchall()

        # Users with the highest number of analyses
        most_active_users = connection.execute("""
            SELECT
                u.id AS user_id,
                u.name AS user_name,
                u.email,
                COUNT(a.id) AS total_analyses,
                COALESCE(SUM(a.total_kg_co2e), 0) AS total_carbon_kg
            FROM users u
            LEFT JOIN analysis_history a ON a.user_id = u.id
            WHERE u.role = 'user'
            GROUP BY u.id
            HAVING COUNT(a.id) > 0
            ORDER BY total_analyses DESC, total_carbon_kg DESC
            LIMIT 5
        """).fetchall()

        # Users with the highest total carbon footprint
        highest_carbon_users = connection.execute("""
            SELECT
                u.id AS user_id,
                u.name AS user_name,
                u.email,
                COUNT(a.id) AS total_analyses,
                COALESCE(SUM(a.total_kg_co2e), 0) AS total_carbon_kg
            FROM users u
            INNER JOIN analysis_history a ON a.user_id = u.id
            WHERE u.role = 'user'
            GROUP BY u.id
            ORDER BY total_carbon_kg DESC
            LIMIT 5
        """).fetchall()

        return jsonify({
            "success": True,
            "summary": {
                "total_analyses": summary["total_analyses"],
                "total_carbon_kg": round(summary["total_carbon"], 3),
                "average_carbon_kg": round(summary["average_carbon"], 3),
                "highest_carbon_kg": round(summary["highest_carbon"], 3)
            },
            "recent_analyses": [
                dict(analysis) for analysis in recent_analyses
            ],
            "most_active_users": [
                {
                    **dict(user),
                    "total_carbon_kg": round(user["total_carbon_kg"], 3)
                }
                for user in most_active_users
            ],
            "highest_carbon_users": [
                {
                    **dict(user),
                    "total_carbon_kg": round(user["total_carbon_kg"], 3)
                }
                for user in highest_carbon_users
            ]
        }), 200

    finally:
        connection.close()
