
from flask import Flask, request, jsonify, render_template
import sqlite3
import os
import time

from prometheus_client import (
    Counter,
    Histogram,
    Gauge,
    generate_latest,
    CONTENT_TYPE_LATEST
)

app = Flask(__name__)

DATABASE = "aquawatch.db"

# Water quality thresholds
PH_MIN = 6.5
PH_MAX = 8.5
TURBIDITY_MAX = 5.0

# Prometheus metrics
REQUEST_COUNT = Counter(
    "aquawatch_requests_total",
    "Total application requests"
)

RESPONSE_TIME = Histogram(
    "aquawatch_response_seconds",
    "Application response time"
)

PH_VALUE = Gauge(
    "aquawatch_ph_value",
    "Latest recorded pH value"
)

TURBIDITY_VALUE = Gauge(
    "aquawatch_turbidity_ntu",
    "Latest recorded turbidity in NTU"
)

UNSAFE_COUNT = Counter(
    "aquawatch_unsafe_readings_total",
    "Total unsafe water readings"
)


def get_db():
    return sqlite3.connect(DATABASE)


def initialize_database():
    conn = get_db()

    conn.execute("""
        CREATE TABLE IF NOT EXISTS readings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ph REAL NOT NULL,
            turbidity REAL NOT NULL,
            status TEXT NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    conn.commit()
    conn.close()


@app.before_request
def before_request():
    request.start_time = time.time()
    REQUEST_COUNT.inc()


@app.after_request
def after_request(response):
    duration = time.time() - request.start_time
    RESPONSE_TIME.observe(duration)
    return response


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/readings", methods=["POST"])
def add_reading():

    data = request.get_json(silent=True) or {}

    try:
        ph = float(data["ph"])
        turbidity = float(data["turbidity"])
    except (KeyError, TypeError, ValueError):
        return jsonify({"error": "Valid pH and turbidity are required"}), 400

    if not (0 <= ph <= 14) or not (0 <= turbidity <= 1000):
        return jsonify({"error": "Reading is outside accepted input limits"}), 400

    if not (PH_MIN <= ph <= PH_MAX) or turbidity > TURBIDITY_MAX:
        status = "Unsafe"
        UNSAFE_COUNT.inc()
    else:
        status = "Safe"

    conn = get_db()

    conn.execute(
        "INSERT INTO readings (ph, turbidity, status) VALUES (?, ?, ?)",
        (ph, turbidity, status)
    )

    conn.commit()
    conn.close()

    PH_VALUE.set(ph)
    TURBIDITY_VALUE.set(turbidity)

    return jsonify({
        "ph": ph,
        "turbidity": turbidity,
        "status": status
    }), 201


@app.route("/api/readings", methods=["GET"])
def get_readings():

    conn = get_db()
    conn.row_factory = sqlite3.Row

    rows = conn.execute(
        "SELECT * FROM readings ORDER BY id DESC"
    ).fetchall()

    conn.close()

    return jsonify([dict(row) for row in rows])


@app.route("/metrics")
def metrics():
    return generate_latest(), 200, {
        "Content-Type": CONTENT_TYPE_LATEST
    }


if __name__ == "__main__":
    initialize_database()
    app.run(host="0.0.0.0", port=5000)
