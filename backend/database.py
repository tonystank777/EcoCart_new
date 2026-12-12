
import os
import sqlite3
from pathlib import Path
from werkzeug.security import generate_password_hash, check_password_hash

BASE_DIR = Path(__file__).resolve().parent
INSTANCE_DIR = BASE_DIR / "instance"
DATABASE_PATH = INSTANCE_DIR / "ecocart.db"


def get_db_connection():
    INSTANCE_DIR.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")

    return connection


def init_db():
    connection = get_db_connection()

    try:
        connection.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user'
                    CHECK(role IN ('user', 'admin')),
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS analysis_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                product_name TEXT NOT NULL,
                category TEXT,
                material TEXT,
                weight_kg REAL,
                manufacturing_location TEXT,
                delivery_location TEXT,
                transport_distance_km REAL,
                transport_mode TEXT,
                manufacturing_kg_co2e REAL NOT NULL,
                transport_kg_co2e REAL NOT NULL,
                total_kg_co2e REAL NOT NULL,
                source TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
                    ON DELETE CASCADE
            );
        """)

        # Safe migration for existing databases.
        columns = {
            row["name"]
            for row in connection.execute(
                "PRAGMA table_info(users)"
            ).fetchall()
        }

        if "is_active" not in columns:
            connection.execute("""
                ALTER TABLE users
                ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1
                CHECK(is_active IN (0, 1))
            """)

        connection.commit()

    finally:
        connection.close()


def create_user(name, email, password, role="user"):
    name = name.strip()
    email = email.strip().lower()

    if not name or not email or not password:
        raise ValueError("Name, email and password are required.")

    if role not in ("user", "admin"):
        raise ValueError("Invalid user role.")

    password_hash = generate_password_hash(password)

    connection = get_db_connection()

    try:
        cursor = connection.execute(
            """
            INSERT INTO users (name, email, password_hash, role)
            VALUES (?, ?, ?, ?)
            """,
            (name, email, password_hash, role)
        )

        connection.commit()
        return cursor.lastrowid

    finally:
        connection.close()


def get_user_by_email(email):
    connection = get_db_connection()

    try:
        return connection.execute(
            "SELECT * FROM users WHERE email = ?",
            (email.strip().lower(),)
        ).fetchone()

    finally:
        connection.close()


def verify_user_password(user, password):
    if user is None:
        return False

    return check_password_hash(user["password_hash"], password)


# ==========================================
# ADMIN BOOTSTRAP
# ==========================================

def ensure_admin_user():
    admin_email = os.environ.get(
        "ADMIN_EMAIL", ""
    ).strip().lower()

    admin_password = os.environ.get(
        "ADMIN_PASSWORD", ""
    )

    admin_name = os.environ.get(
        "ADMIN_NAME", "EcoCart Admin"
    ).strip()

    # Skip bootstrap if admin credentials are not configured.
    if not admin_email and not admin_password:
        return

    if not admin_email or not admin_password:
        raise RuntimeError(
            "Both ADMIN_EMAIL and ADMIN_PASSWORD are required."
        )

    if len(admin_password) < 12:
        raise RuntimeError(
            "Admin password must be at least 12 characters."
        )

    if not admin_name:
        raise RuntimeError("ADMIN_NAME cannot be empty.")

    password_hash = generate_password_hash(admin_password)

    connection = get_db_connection()

    try:
        existing = connection.execute(
            "SELECT id FROM users WHERE email = ?",
            (admin_email,)
        ).fetchone()

        if existing:
            connection.execute(
                """
                UPDATE users
                SET name = ?,
                    password_hash = ?,
                    role = 'admin',
                    is_active = 1
                WHERE email = ?
                """,
                (admin_name, password_hash, admin_email)
            )

        else:
            connection.execute(
                """
                INSERT INTO users
                    (name, email, password_hash, role, is_active)
                VALUES (?, ?, ?, 'admin', 1)
                """,
                (admin_name, admin_email, password_hash)
            )

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()
