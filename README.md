# AgroSense AI

Simulation-first agricultural rover with farmer interaction, evidence-based plant assessment, and an experimental quantum machine learning comparison.

**Status:** planning repository. No working application, deployed backend, trained model, or measured accuracy is claimed yet.

## Team

| Member | Responsibility | Branch |
| --- | --- | --- |
| Jeeva | Backend, Firebase, API security, Vercel integration | `jeeva/backend` |
| Laxmi | Frontend, dashboard, accessibility, farmer interaction UI | `laxmi/frontend` |
| Chirag | Project design, UX flows, assets, documentation and demo scenarios | `chirag/project-design` |
| Shreyas | Simulation, AI models, QML research and integration | `shreyas/ai-qml-simulation` |

All members use Antigravity. Shreyas uses Ubuntu; other members use Windows.

Read [the full team rulebook](docs/TEAM-RULEBOOK.md) before implementation. An editable Word version is in `docs/AgroSense-Team-Rulebook.docx`.

## Fixed architecture

- Next.js + TypeScript website on Vercel.
- Firebase Authentication, Firestore records, optional Cloud Storage uploads.
- Browser-based Three.js/React Three Fiber field and rover simulation.
- Python/FastAPI inference service; local training and QML experiments on Ubuntu.
- Separate hosted Python service needed for hosted live inference; Vercel cannot reach a laptop's localhost.

`main` is the shared integration branch. Work on your named branch and submit a pull request. Never commit credentials, datasets, virtual environments, or model checkpoints.

## Shreyas simulation implementation

The `shreyas/ai-qml-simulation` branch now includes [simulation-lab](simulation-lab/README.md): a standalone Next.js 3D demo, trained synthetic classical/QML comparison, and an Ubuntu Gazebo Harmonic rover with a live operations dashboard. See the verification record in `simulation-lab/gazebo/VERIFICATION.md`. This does not provide validated real-crop diagnosis or real medicine preparation.
