"""SQLite database connection, schema initialization, and seed catalog for SmartFarm AI."""

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Dict, Generator, List, Optional

from app.config import DATABASE_PATH, DEFAULT_AI_MODEL, ROBOT_STEP_INTERVAL_SEC


ADVISORY_DISCLAIMER = (
    "Advisory Integrated Pest Management (IPM) workflow only. This system does not "
    "prescribe chemical compounds or dosages. Consult a licensed agronomist or local "
    "agricultural extension officer and obtain manual operator authorization before "
    "dispensing any regulated treatment."
)


SEED_CROPS: List[Dict[str, Any]] = [
    {
        "name": "Tomato",
        "scientific_name": "Solanum lycopersicum",
        "optimal_temp_c": "20-27 C",
        "optimal_humidity_pct": "60-75%",
        "notes": "Monitor lower canopy closely for moisture-driven foliar blights.",
    },
    {
        "name": "Potato",
        "scientific_name": "Solanum tuberosum",
        "optimal_temp_c": "15-22 C",
        "optimal_humidity_pct": "65-80%",
        "notes": "High humidity and cool nights elevate oomycete blight risk.",
    },
    {
        "name": "Corn (Maize)",
        "scientific_name": "Zea mays",
        "optimal_temp_c": "21-30 C",
        "optimal_humidity_pct": "55-75%",
        "notes": "Inspect upper and mid-canopy leaves for rust pustules.",
    },
    {
        "name": "Apple",
        "scientific_name": "Malus domestica",
        "optimal_temp_c": "18-24 C",
        "optimal_humidity_pct": "50-70%",
        "notes": "Prune dense shoots to improve airflow and reduce mildew incidence.",
    },
    {
        "name": "Rice",
        "scientific_name": "Oryza sativa",
        "optimal_temp_c": "24-32 C",
        "optimal_humidity_pct": "70-85%",
        "notes": "Avoid excessive nitrogen and manage field drainage during outbreaks.",
    },
]


SEED_DISEASES: List[Dict[str, Any]] = [
    {
        "crop_name": "Tomato",
        "disease_name": "Healthy",
        "pathogen_type": "None (Healthy Tissue)",
        "symptoms": "Uniform chlorophyll green coloration without necrotic spots or chlorotic halos.",
        "severity_default": "None",
        "urgency": "Low",
        "treatment_category": "Preventive Monitoring & Routine Scouting",
        "summary": "No disease detected. Maintain balanced irrigation, airflow, and scheduled optical scouting.",
        "workflow_steps": [
            "Log healthy baseline leaf scan for field zone.",
            "Continue routine automated scouting schedule.",
            "Maintain drip irrigation schedule to keep foliage dry.",
        ],
        "treatment_checklist": [
            "Confirm no treatment tank dispensing required",
            "Verify optical camera lens cleanliness at base camp",
            "Sync healthy crop telemetry to farm ledger",
        ],
        "safety_notes": [
            "No intervention payload needed; robot operates in inspection-only mode.",
        ],
        "source_reference": "FAO Integrated Production & Pest Management Guidelines",
    },
    {
        "crop_name": "Tomato",
        "disease_name": "Early Blight",
        "pathogen_type": "Fungal (Alternaria solani)",
        "symptoms": "Dark brown concentric target-like lesions surrounded by yellow chlorotic halos on older leaves.",
        "severity_default": "Moderate",
        "urgency": "Medium-High",
        "treatment_category": "Sanitation, Airflow Optimization & Approved Bio-Control Workflow",
        "summary": "Isolate affected lower leaves, reduce overhead leaf wetness, and stage an agronomist-approved bio-control or sanitation pass.",
        "workflow_steps": [
            "Mark affected zone coordinates for targeted inspection.",
            "Remove heavily necrotic lower leaves and dispose away from compost piles.",
            "Switch irrigation to morning root-zone drip to minimize leaf wetness duration.",
            "Stage agronomist-approved bio-control carrier at robot camp and await manual operator authorization.",
            "Apply targeted micro-mist to affected canopy sector after operator sign-off.",
        ],
        "treatment_checklist": [
            "Sanitize robot pruning & end-effector assembly",
            "Verify bio-control / sterile carrier tank fill level",
            "Calibrate targeted foliar micro-nozzle pressure",
            "Load affected field zone coordinates into navigation stack",
            "Confirm safety interlock & operator manual authorization gate",
        ],
        "safety_notes": [
            "Manual authorization is mandatory before any physical dispensing.",
            "Verify wind speed < 15 km/h before foliar misting to prevent drift.",
            "Do not apply unverified chemical formulations.",
        ],
        "source_reference": "USDA / University Extension Tomato IPM Protocol",
    },
    {
        "crop_name": "Tomato",
        "disease_name": "Late Blight",
        "pathogen_type": "Oomycete (Phytophthora infestans)",
        "symptoms": "Water-soaked dark gray-green to brown lesions expanding rapidly with pale borders.",
        "severity_default": "High",
        "urgency": "High",
        "treatment_category": "Immediate Quarantine, Sanitation & Extension-Verified Intervention",
        "summary": "High-spread oomycete alert. Quarantine infected row, alert farm agronomist, and prepare extension-approved containment workflow.",
        "workflow_steps": [
            "Flag field sector as high-priority quarantine zone.",
            "Notify agronomist for immediate physical confirmation and extension-approved product selection.",
            "Halt overhead misting/irrigation in adjacent rows to curb spore dispersal.",
            "Prepare containment sanitation kit at robot base camp.",
            "Execute targeted perimeter intervention only after manual operator authorization.",
        ],
        "treatment_checklist": [
            "Attach quarantine boundary marker payload",
            "Sanitize chassis wheels and sprayer boom to prevent cross-row spore transfer",
            "Verify authorized containment carrier tank seal",
            "Calibrate low-drift perimeter nozzles",
            "Await explicit operator manual authorization before field release",
        ],
        "safety_notes": [
            "Mandatory manual operator authorization required prior to physical actuation.",
            "Decontaminate robot tires after exiting infected sector.",
        ],
        "source_reference": "CIP / Extension Late Blight Decision Support Guidelines",
    },
    {
        "crop_name": "Potato",
        "disease_name": "Late Blight",
        "pathogen_type": "Oomycete (Phytophthora infestans)",
        "symptoms": "Irregular dark brown-black necrotic blotches with light green edges on leaves and stems.",
        "severity_default": "High",
        "urgency": "High",
        "treatment_category": "Quarantine, Canopy Moisture Control & Authorized Containment",
        "summary": "Rapidly spreading potato blight risk. Isolate affected patch, check microclimate humidity, and await agronomist-authorized action.",
        "workflow_steps": [
            "Tag GPS cluster of symptomatic potato foliage.",
            "Reduce canopy humidity via irrigation pause and row ventilation.",
            "Stage containment & bio-sanitation module at robot base camp.",
            "Hold at field boundary until manual operator authorization is confirmed.",
            "Perform targeted localized treatment pass and log post-treatment coordinates.",
        ],
        "treatment_checklist": [
            "Decontaminate robot undercarriage at base camp",
            "Verify approved bio-sanitation carrier cartridge",
            "Inspect nozzle flow sensor and pressure regulator",
            "Verify field zone perimeter waypoints",
            "Confirm operator authorization lock",
        ],
        "safety_notes": [
            "Do not dispense unapproved compounds; follow local agricultural extension guidance.",
            "Operator manual approval required at field arrival.",
        ],
        "source_reference": "FAO / EuroBlight Potato IPM Reference",
    },
    {
        "crop_name": "Corn (Maize)",
        "disease_name": "Common Rust",
        "pathogen_type": "Fungal (Puccinia sorghi)",
        "symptoms": "Cinnamon-brown elongated pustules scattered across upper and lower leaf surfaces.",
        "severity_default": "Moderate",
        "urgency": "Medium",
        "treatment_category": "Canopy Monitoring, Resistant-Hybrid Tracking & Targeted IPM",
        "summary": "Monitor pustule density across growth stages and stage an extension-approved foliar support workflow if threshold is exceeded.",
        "workflow_steps": [
            "Quantify lesion coverage density across affected maize rows.",
            "Cross-check hybrid susceptibility and regional rust advisory.",
            "Prepare targeted foliar support tank & diagnostic sampling tray at base camp.",
            "Navigate back to affected row and wait for manual authorization.",
            "Complete targeted treatment pass and schedule 72-hour re-scan.",
        ],
        "treatment_checklist": [
            "Inspect high-clearance rover boom alignment",
            "Load diagnostic leaf sample collection pouch",
            "Verify approved foliar carrier tank volume",
            "Confirm GPS row-following calibration",
            "Engage manual authorization safety gate",
        ],
        "safety_notes": [
            "Follow economic threshold rules before any intervention.",
            "Manual authorization required prior to nozzle activation.",
        ],
        "source_reference": "CIMMYT / Extension Maize Foliar Disease Guide",
    },
    {
        "crop_name": "Apple",
        "disease_name": "Powdery Mildew",
        "pathogen_type": "Fungal (Podosphaera leucotricha)",
        "symptoms": "White-gray powdery fungal coating on young leaves and shoots with leaf curling.",
        "severity_default": "Moderate",
        "urgency": "Medium",
        "treatment_category": "Selective Pruning Sanitation & Approved Orchard IPM Workflow",
        "summary": "Flag infected terminal shoots for sanitation pruning and stage approved orchard bio-protectant carrier workflow.",
        "workflow_steps": [
            "Map white-coated terminal shoots in orchard block.",
            "Schedule selective pruning of heavily infected overwintering shoots.",
            "Prepare approved orchard bio-protectant carrier at base camp.",
            "Return to marked tree row and await operator authorization.",
            "Execute precision canopy misting and log completion.",
        ],
        "treatment_checklist": [
            "Sterilize robotic pruning shears with 70% isopropyl wipe",
            "Verify orchard misting fan & directional nozzle",
            "Confirm approved bio-protectant carrier module",
            "Load orchard row obstacle map",
            "Confirm manual safety authorization switch",
        ],
        "safety_notes": [
            "Ensure orchard workers are clear of misting zone.",
            "Manual operator authorization mandatory before activation.",
        ],
        "source_reference": "Extension Tree Fruit IPM Handbook",
    },
    {
        "crop_name": "Rice",
        "disease_name": "Bacterial Leaf Blight",
        "pathogen_type": "Bacterial (Xanthomonas oryzae pv. oryzae)",
        "symptoms": "Yellowish water-soaked streaks along leaf margins turning straw-yellow to grayish white.",
        "severity_default": "High",
        "urgency": "High",
        "treatment_category": "Water/Nutrient Management & Quarantine Sanitation Workflow",
        "summary": "Manage paddy water level, avoid excess nitrogen, sanitize tools, and deploy extension-approved bio-antagonist support.",
        "workflow_steps": [
            "Isolate affected paddy plot and halt excess nitrogen top-dressing.",
            "Adjust water drainage to avoid standing splash spread.",
            "Prepare bio-antagonist carrier and sanitation kit at robot base camp.",
            "Return to paddy bund boundary and await manual authorization.",
            "Perform controlled perimeter pass and schedule follow-up inspection.",
        ],
        "treatment_checklist": [
            "Verify waterproof IP67 sensor & nozzle seals",
            "Load approved bio-antagonist carrier tank",
            "Sanitize paddy-track treads at base camp",
            "Verify paddy bund navigation coordinates",
            "Verify manual operator authorization interlock",
        ],
        "safety_notes": [
            "Prevent runoff into adjacent water channels.",
            "No chemical prescription is auto-dispensed; manual authorization is mandatory.",
        ],
        "source_reference": "IRRI Rice Knowledge Bank IPM Protocol",
    },
]


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_connection() -> Generator[sqlite3.Connection, None, None]:
    conn = sqlite3.connect(DATABASE_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _ensure_column(
    cursor: sqlite3.Cursor, table: str, column: str, col_def: str
) -> None:
    cols = {row[1] for row in cursor.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in cols:
        cursor.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_def}")


def init_db() -> None:
    """Create database tables if missing and seed reference crops & diseases."""
    with get_connection() as conn:
        cursor = conn.cursor()

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS crops (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                scientific_name TEXT NOT NULL,
                optimal_temp_c TEXT NOT NULL,
                optimal_humidity_pct TEXT NOT NULL,
                notes TEXT NOT NULL
            )
            """
        )

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS diseases (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                crop_name TEXT NOT NULL,
                disease_name TEXT NOT NULL,
                pathogen_type TEXT NOT NULL,
                symptoms TEXT NOT NULL,
                severity_default TEXT NOT NULL,
                urgency TEXT NOT NULL,
                treatment_category TEXT NOT NULL,
                summary TEXT NOT NULL,
                workflow_steps_json TEXT NOT NULL,
                treatment_checklist_json TEXT NOT NULL,
                safety_notes_json TEXT NOT NULL,
                source_reference TEXT NOT NULL,
                UNIQUE(crop_name, disease_name)
            )
            """
        )

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS detections (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL,
                crop_name TEXT NOT NULL,
                disease_name TEXT NOT NULL,
                is_healthy INTEGER NOT NULL,
                confidence REAL NOT NULL,
                severity TEXT NOT NULL,
                field_zone TEXT NOT NULL,
                model_used TEXT NOT NULL,
                is_demo_predictor INTEGER NOT NULL,
                features_json TEXT NOT NULL,
                user_id TEXT,
                user_email TEXT,
                image_url TEXT,
                storage_path TEXT,
                storage_provider TEXT DEFAULT 'none',
                created_at TEXT NOT NULL
            )
            """
        )

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS treatment_recommendations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                detection_id TEXT,
                crop_name TEXT NOT NULL,
                disease_name TEXT NOT NULL,
                severity TEXT NOT NULL,
                treatment_category TEXT NOT NULL,
                workflow_steps_json TEXT NOT NULL,
                checklist_json TEXT NOT NULL,
                disclaimer TEXT NOT NULL,
                user_id TEXT,
                created_at TEXT NOT NULL
            )
            """
        )

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS robot_tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                detection_id TEXT,
                crop_name TEXT NOT NULL,
                disease_name TEXT NOT NULL,
                field_zone TEXT NOT NULL,
                current_state TEXT NOT NULL,
                status TEXT NOT NULL,
                manual_authorized INTEGER NOT NULL DEFAULT 0,
                emergency_stopped INTEGER NOT NULL DEFAULT 0,
                checklist_json TEXT NOT NULL,
                state_history_json TEXT NOT NULL,
                notes TEXT,
                user_id TEXT,
                authorized_by_uid TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                completed_at TEXT
            )
            """
        )

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS robot_state (
                robot_id TEXT PRIMARY KEY,
                state_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )

        # Ensure new columns exist on pre-existing local SQLite databases
        _ensure_column(cursor, "detections", "user_id", "TEXT")
        _ensure_column(cursor, "detections", "user_email", "TEXT")
        _ensure_column(cursor, "detections", "image_url", "TEXT")
        _ensure_column(cursor, "detections", "storage_path", "TEXT")
        _ensure_column(cursor, "detections", "storage_provider", "TEXT DEFAULT 'none'")
        _ensure_column(cursor, "treatment_recommendations", "user_id", "TEXT")
        _ensure_column(cursor, "robot_tasks", "user_id", "TEXT")
        _ensure_column(cursor, "robot_tasks", "authorized_by_uid", "TEXT")

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """
        )

        for crop in SEED_CROPS:
            cursor.execute(
                """
                INSERT OR IGNORE INTO crops (name, scientific_name, optimal_temp_c, optimal_humidity_pct, notes)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    crop["name"],
                    crop["scientific_name"],
                    crop["optimal_temp_c"],
                    crop["optimal_humidity_pct"],
                    crop["notes"],
                ),
            )

        for disease in SEED_DISEASES:
            cursor.execute(
                """
                INSERT OR IGNORE INTO diseases (
                    crop_name, disease_name, pathogen_type, symptoms, severity_default,
                    urgency, treatment_category, summary, workflow_steps_json,
                    treatment_checklist_json, safety_notes_json, source_reference
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    disease["crop_name"],
                    disease["disease_name"],
                    disease["pathogen_type"],
                    disease["symptoms"],
                    disease["severity_default"],
                    disease["urgency"],
                    disease["treatment_category"],
                    disease["summary"],
                    json.dumps(disease["workflow_steps"]),
                    json.dumps(disease["treatment_checklist"]),
                    json.dumps(disease["safety_notes"]),
                    disease["source_reference"],
                ),
            )

        cursor.execute(
            "INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)",
            ("active_ai_model", DEFAULT_AI_MODEL),
        )
        cursor.execute(
            "INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)",
            ("robot_step_interval_sec", str(ROBOT_STEP_INTERVAL_SEC)),
        )


def check_db_health() -> bool:
    try:
        with get_connection() as conn:
            conn.execute("SELECT 1").fetchone()
        return True
    except Exception:
        return False


def get_setting(key: str, default: str) -> str:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT value FROM app_settings WHERE key = ?", (key,)
        ).fetchone()
        return row["value"] if row else default


def set_setting(key: str, value: str) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO app_settings (key, value) VALUES (?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value
            """,
            (key, value),
        )
