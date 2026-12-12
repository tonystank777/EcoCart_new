
from functools import wraps

from flask import Blueprint, request, jsonify, session
from database import (
    create_user,
    get_user_by_email,
    verify_user_password,
    get_db_connection
)

auth_bp = Blueprint("auth", __name__)


def get_session_user():
    user_id = session.get("user_id")

    if user_id is None:
        return None

    connection = get_db_connection()

    try:
        return connection.execute(
            """
            SELECT id, name, email, role, is_active
            FROM users
            WHERE id = ?
            """,
            (user_id,)
        ).fetchone()
    finally:
        connection.close()


def login_required(view_func):
    @wraps(view_func)
    def wrapper(*args, **kwargs):
        user = get_session_user()

        if user is None or not user["is_active"]:
            session.clear()
            return jsonify({
                "error": "Authentication required."
            }), 401

        return view_func(*args, **kwargs)

    return wrapper


def admin_required(view_func):
    @wraps(view_func)
    def wrapper(*args, **kwargs):
        user = get_session_user()

        if user is None or not user["is_active"]:
            session.clear()
            return jsonify({
                "error": "Authentication required."
            }), 401

        if user["role"] != "admin":
            return jsonify({
                "error": "Admin access required."
            }), 403

        return view_func(*args, **kwargs)

    return wrapper


@auth_bp.route("/api/auth/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = data.get("password", "")

    if not name or not email or not isinstance(password, str):
        return jsonify({
            "error": "Name, email and password are required."
        }), 400

    if len(password) < 8:
        return jsonify({
            "error": "Password must contain at least 8 characters."
        }), 400

    if "@" not in email or "." not in email.split("@")[-1]:
        return jsonify({
            "error": "Please enter a valid email address."
        }), 400

    if get_user_by_email(email):
        return jsonify({
            "error": "An account with this email already exists."
        }), 409

    try:
        user_id = create_user(name, email, password, role="user")
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    return jsonify({
        "message": "Registration successful. Please log in.",
        "user_id": user_id
    }), 201


@auth_bp.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}

    email = str(data.get("email", "")).strip().lower()
    password = data.get("password", "")

    if not email or not isinstance(password, str) or not password:
        return jsonify({
            "error": "Email and password are required."
        }), 400

    user = get_user_by_email(email)

    if not verify_user_password(user, password):
        return jsonify({
            "error": "Invalid email or password."
        }), 401

    if not user["is_active"]:
        return jsonify({
            "error": "Your account has been deactivated. Contact the administrator."
        }), 403

    session.clear()
    session["user_id"] = user["id"]
    session["name"] = user["name"]
    session["role"] = user["role"]

    return jsonify({
        "message": "Login successful.",
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"]
        }
    })


@auth_bp.route("/api/auth/logout", methods=["POST"])
def logout():
    session.clear()

    return jsonify({
        "message": "Logged out successfully."
    })


@auth_bp.route("/api/auth/me", methods=["GET"])
def current_user():
    user = get_session_user()

    if user is None or not user["is_active"]:
        session.clear()
        return jsonify({
            "error": "Authentication required."
        }), 401

    return jsonify({
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
            "is_active": bool(user["is_active"])
        }
    })


@auth_bp.route("/api/admin/check", methods=["GET"])
def admin_check():
    user = get_session_user()

    if user is None or not user["is_active"]:
        session.clear()
        return jsonify({
            "error": "Authentication required."
        }), 401

    if user["role"] != "admin":
        return jsonify({
            "error": "Admin access required."
        }), 403

    return jsonify({
        "message": "Admin access granted."
    })
