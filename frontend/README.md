# AgroSense AI — Frontend (`laxmi/frontend`)

Fixtures-first frontend implementation for the **AgroSense AI** dashboard, accessibility controls, multimodal farmer conversation UI, and Three.js rover/field viewport.

> **Data Provenance Notice:** All telemetry, crop metrics, QML/CNN evidence values, and rover states in this branch run against deterministic local fixtures and are explicitly labeled **`SIMULATED`** per `docs/TEAM-RULEBOOK.md` and `AGENTS.md`.

## Views & Modules
- `/` — Landing hero with `Explore Dashboard`, `Talk to Kisan AI`, and `Quantum Crop Defense` CTAs.
- `/dashboard` — Precision field polygon map, floating telemetry popover, operational checklist, and crop distribution.
- `/operations` — Bento greenhouse operations view with toggleable Dark Command / Warm Sand themes.
- `/predict` — Interactive Crop Advisor, Leaf Vision AI uploader, Soil NPK, and Yield Forecast suite (with offline mock fallback).
- `/quantum-defense` — Fixtures-first Autonomous Agri-Tech & Quantum-AI Crop Defense Dashboard featuring:
  - 3D Three.js WebGL field & Base Camp viewport + accessible 2D keyboard grid fallback
  - Persistent `STOP / PAUSE (SPACE)` safety button & arrow-key crop navigation
  - State Preview Switcher (`ACTIVE`, `LOADING`, `EMPTY`, `DENIED`, `DISCONNECTED`, `MODEL_UNAVAILABLE`)
  - Classical CNN vs. Experimental Quantum VQC evidence comparison
  - Multimodal Farmer Conversation panel with synchronized visible transcripts and text/button fallbacks

## Local Startup (Windows PowerShell)
```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

## Production Build Check
```powershell
cd frontend
npm.cmd run build
```
