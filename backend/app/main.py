"""FastAPI application entrypoint for SmartFarm AI (Firebase + Vercel ready)."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import APP_NAME, APP_VERSION, CORS_ORIGINS, IS_SERVERLESS
from app.models.db_models import init_datastore
from app.routes import (
    auth_routes,
    detect,
    health,
    history,
    robot,
    settings_routes,
    treatment,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        init_datastore()
    except Exception:
        # Serverless health endpoint reports exact datastore error without crashing boot
        pass
    yield


app = FastAPI(
    title=APP_NAME,
    version=APP_VERSION,
    description=(
        "AI-Powered Crop Disease Detection (Classical, Quantum-Simulated, Hybrid), "
        "Firebase Auth/Firestore/Storage integration, and Serverless-Safe Autonomous Robot API."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS if CORS_ORIGINS else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(auth_routes.router)
app.include_router(detect.router)
app.include_router(treatment.router)
app.include_router(robot.router)
app.include_router(history.router)
app.include_router(settings_routes.router)


@app.get("/")
def root():
    return {
        "name": APP_NAME,
        "version": APP_VERSION,
        "serverless_mode": IS_SERVERLESS,
        "docs": "/docs",
        "health": "/api/health",
    }
