import os
import sqlite3

APP_DB_PATH = os.getenv(
    "APP_DB_PATH",
    os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "resources", "app.db")),
) 

def get_connection():
    os.makedirs(os.path.dirname(APP_DB_PATH), exist_ok=True)
    return sqlite3.connect(APP_DB_PATH)

def init_db() -> None:
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                tier TEXT NOT NULL DEFAULT 'signed-in',
                created_at REAL NOT NULL
            )
            """
        )



