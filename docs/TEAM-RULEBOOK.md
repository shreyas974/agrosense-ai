# AgroSense AI — Team Rulebook

Version 1 · 3 December 2026 · Implementation plan

## 1. Objective and scope
Build a browser-based agricultural field and rover simulation. A farmer gives a text or voice request; the system selects a target plant, navigates the simulated rover, collects observations, evaluates the available evidence, and explains the result. Irrigation is a bounded simulated action requiring explicit confirmation. All virtual readings must be marked SIMULATED.

The first release covers one crop, a small field, obstacle avoidance, plant selection, observation history and a complete command-to-feedback demonstration. It is not a validated digital twin or a deployed physical robot. Quantum machine learning is an experiment, not a promised accuracy improvement.

## 2. Team and ownership
| Member | Branch | Owned work |
| --- | --- | --- |
| Jeeva | jeeva/backend | API routes, Firebase Auth/Firestore/Storage, validation, authorization, Vercel configuration |
| Laxmi | laxmi/frontend | Dashboard, responsive UI, chat/voice controls, accessibility, charts and frontend integration |
| Chirag | chirag/project-design | User journeys, visual system, licensed assets, scenario specification, documentation and demo preparation |
| Shreyas | shreyas/ai-qml-simulation | Simulation engine and viewport, Python inference, dataset preparation, classical AI and QML evaluation |

Shreyas owns simulation component internals; Laxmi owns its page layout and controls. Jeeva owns the published API schema; Shreyas reviews inference contracts and Laxmi reviews consumer changes. Chirag coordinates acceptance scenarios with everyone. No member should overwrite another member's files without coordination.

## 3. Fixed architecture
Use Antigravity as the editor on every computer. Use one GitHub repository with main as the integration branch. The website is Next.js with TypeScript and React. Vercel hosts the website and Next.js server API routes. Firebase supplies Authentication, Firestore and optional Cloud Storage. Do not duplicate the website on Firebase Hosting for the initial release.

The rover runs locally in the browser using a pure TypeScript simulation core and a Three.js/React Three Fiber viewport. Render positions from simulation state; never use animation alone as navigation logic. Keep high-frequency motion in browser memory. Persist mission events and summaries, not every animation frame.

Python FastAPI serves trained inference. Training and quantum experiments run on Shreyas's Ubuntu computer. Vercel supports Python functions, but this plan separates ML dependencies and training from website requests. A hosted website cannot access a laptop's localhost. For hosted live inference, deploy a separate authenticated HTTPS Python service, such as Cloud Run. Until then, label the website's fixture mode clearly.

## 4. Tools and operating systems
Everyone installs official Antigravity, Git, Node.js 22.x and a current Chrome or Edge browser. Select one Node patch version during bootstrap and record it in .node-version. Commit package-lock.json; teammates use npm ci. Node 22 is a compatibility choice, not a claim that it is the newest LTS.

Shreyas additionally installs Python 3.11 and creates a project virtual environment. Use FastAPI, Uvicorn, Pydantic, NumPy, scikit-learn, PyTorch/torchvision, Pillow, PennyLane and pytest as needed. Freeze tested dependencies in requirements.txt. Use CPU inference initially; CUDA is optional and machine-specific. Windows teammates do not need Python for frontend/backend development against fixtures.

Jeeva installs Java 21 for Firebase emulators. Use npx -y firebase-tools@latest for Firebase CLI commands. Use the emulator project ID demo-agrosense so local tests cannot accidentally reach a real project. Auth, Firestore and Storage emulator settings must use the same project ID.

Windows: clone into a short path such as C:\dev\agrosense-ai; avoid OneDrive folders. Use PowerShell. If npm.ps1 is blocked, use npm.cmd rather than changing the machine's security policy. Ubuntu: use a normal home directory and bash/zsh. Never share node_modules or .venv between machines. Match filename capitalization exactly; Linux paths are case-sensitive.

## 5. Repository layout and startup
Jeeva bootstraps one Next.js project at the repository root, preserving these documents. Choose App Router, TypeScript, ESLint and src/. Add the chosen React-compatible Three.js packages with Shreyas; React Three Fiber 9 pairs with React 19. Freeze tested package versions instead of independently upgrading on each machine.

Planned directories:
- src/app and src/app/api: page routing and backend routes.
- src/components: Laxmi's application UI.
- src/simulation/core and src/simulation/view: Shreyas's engine and viewport.
- src/contracts: shared versioned schemas and examples.
- src/lib/firebase: client and server initialization in separate files.
- services/inference: Python inference service.
- research/classical and research/quantum: training and experiments.
- public/assets: small licensed graphics and models.
- docs and tests: design decisions, acceptance scenarios and checks.

After bootstrap, web startup is npm ci then npm run dev. Jeeva must define scripts for build, lint, typecheck and test before those commands are treated as available. This planning repository does not yet contain those scripts.

Ubuntu Python startup: python3.11 -m venv .venv; then .venv/bin/python -m pip install -r services/inference/requirements.txt. Run .venv/bin/python -m uvicorn app.main:app --app-dir services/inference --host 127.0.0.1 --port 8000 after the service exists. Windows equivalent uses py -3.11 -m venv .venv and .venv\Scripts\python.exe. Activation is optional.

## 6. Member deliverables
Jeeva: publish request/response fixtures first; implement authentication, owner-scoped sessions, observation submission and analysis endpoints; add bounded upstream timeouts, error responses and idempotency; configure Firebase emulators and security tests; prepare separate preview/production environments.

Laxmi: build the dashboard from shared fixtures first. Include a large field viewport, rover status, selected plant, mission timeline, evidence panel and farmer conversation panel. Support loading, empty, denied, disconnected and model-unavailable states. Provide keyboard-accessible controls, visible stop/pause, readable contrast and reduced-motion behavior. Voice always has a text alternative.

Chirag: define typography, colors, spacing and component states before polishing screens. Create field layouts and three demonstration stories: healthy plant, low moisture and uncertain image. Keep asset sources/licenses. Maintain the slide narrative, screenshots, decision log and test checklist. Decorative 3D effects must not hide telemetry or slow the demonstration.

Shreyas: deliver a deterministic simulation API, viewport component, observation fixtures and replayable scenarios. Then deliver classical inference with a model card and reproducible evaluation. Add QML only after the complete classical flow works. Supply Jeeva with service schemas, health endpoint, model version, timeout expectations and sample errors.

## 7. Simulation contract
Use metres, seconds, radians and a consistent Y-up coordinate system. Simulate on a fixed timestep; rendering interpolates state. A seeded scenario specifies field boundaries, plants, obstacles and initial rover pose. A simple 2D grid planner is sufficient initially. Bound speed, prevent collisions and stop when no route exists.

Expose loadScenario, applyCommand, step, getSnapshot and collectObservation. Commands include NAVIGATE_TO_PLANT, INSPECT, PAUSE, RESUME, STOP and REQUEST_IRRIGATION. Each command has commandId, sessionId, schemaVersion and parameters. Emit accepted, rejected, started, completed or failed events; never report completion merely because an API request succeeded.

Keep scenario truth separate from observations. An observation contains plantId, capturedAt, pose, provenance, moistureIndex, image reference and measurement quality. A moisture index is a simulated normalized value, not calibrated volumetric water content. The model must not read the scenario's disease label. Restrict irrigation by target, maximum duration and explicit confirmation. Clearly label the simplified moisture response model.

## 8. Backend and shared data
Proposed endpoints: POST /api/sessions, GET /api/sessions/:id, POST /api/sessions/:id/observations, POST /api/analysis and POST /api/chat. Python exposes GET /health and POST /v1/predict. No public training endpoint is needed.

All JSON contracts carry schemaVersion. Include requestId for tracing. Prediction output includes modelVersion, observationId, predictedClass, confidence or an explicit uncalibrated-score label, limitations, provenance and latencyMs. Unknown or poor-quality observations must return an uncertain result. Reject invalid enums, oversized payloads, out-of-bounds actions and references to another user's session.

Store sessions under users/{uid}/sessions/{sessionId}, with observations and events as subcollections. The backend derives uid from the verified Firebase ID token, never from a trusted request-body field. For the initial app, browser clients read their own records; all Firestore writes go through the authenticated backend. Firestore rules deny other users and anonymous access. Firebase Admin bypasses rules, so backend ownership checks are mandatory.

Store optional images under users/{uid}/uploads/. Storage rules must check owner, size and permitted image type. Validate content again before inference. Never fetch arbitrary user-provided URLs. Upload images directly to Storage, then submit an authorized object path to the API. Use small known fixtures if cloud storage billing is unavailable.

## 9. Firebase, Vercel and secrets
Use separate Firebase development and production projects when deploying beyond the local demo. Jeeva enables the chosen sign-in provider, configures authorized domains, creates Firestore and deploys tested rules. Use the exact production domain and a stable approved preview domain rather than assuming arbitrary Vercel previews can sign in.

Client configuration uses NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, NEXT_PUBLIC_FIREBASE_PROJECT_ID, NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET and NEXT_PUBLIC_FIREBASE_APP_ID. These are public configuration identifiers, not server credentials. Server-only settings include Firebase Admin credentials, INFERENCE_BASE_URL, an inference service credential and any language-model API key. Keep .env.local ignored; commit only an example with empty values. Do not put private keys in NEXT_PUBLIC variables.

Connect the GitHub repository to Vercel after the application exists. Use the root Next.js app, npm run build and the agreed Node version. Set development/preview/production values separately. Deploy preview branches for review; main is the intended production branch. Ensure simulator/browser code is client-side and server-only SDKs never enter the client bundle.

For Cloud Run inference, prefer private service IAM authentication from the gateway. Configure the gateway's Google identity with the minimum Cloud Run invocation permissions and request an audience-specific ID token. Do not simply expose an unauthenticated inference endpoint. Keep inference timeouts below gateway limits; return a clear unavailable state on failure. Training is never performed inside a request.

Cloud Storage for Firebase requires the Blaze billing plan under current policy. Review billing before enabling it. Budget alerts are not hard spending caps. Limit uploaded files, retained sessions and model request rates. Do not assume the whole cloud architecture is free.

## 10. AI and QML evaluation
Start with one crop and a small explicit class set. Record dataset origin, license, sample counts and label quality. Split by plant/source where possible before augmentation; prevent near-duplicates from crossing train/test sets. Fit preprocessing on training data only. Keep a held-out test set untouched until evaluation.

Build a classical baseline first: frozen pretrained image features plus a simple classifier, or a small fine-tuned CNN if time permits. Report macro F1, per-class recall, confusion matrix, test sample counts and inference latency. Evaluate images separately from simulator decision rules. Image appearance and moisture evidence support hypotheses; they do not prove the biological cause of a disease.

QML experiment: reduce the same image features to four dimensions using training-fitted scaling/PCA; compare a small four-qubit variational classifier against logistic regression and a small MLP using the same compressed features and splits. PennyLane's simulator runs on classical hardware. Record circuit depth, encoding, seeds, optimizer, sample budget and wall-clock runtime. Compare multiple seeds if feasible. Report worse or inconclusive results honestly; a tiny simulated circuit does not establish quantum advantage.

Use a language model only for bounded intent extraction and explanations grounded in returned evidence. Validate commands against the shared schema. Do not let free-form language-model output directly trigger irrigation. Avoid invented confidence values, treatment claims and unexplained high-accuracy percentages.

## 11. Integration order and acceptance
Gate 1: everyone can open the repository and run the same web scaffold. Shared schemas and fixtures are committed.
Gate 2: a farmer text command moves the rover to a plant; obstacle handling and stop work deterministically.
Gate 3: observations reach the backend and owner-scoped records persist. One user's session is inaccessible to another.
Gate 4: real model inference replaces fixtures without changing the UI contract. An offline service produces a readable error.
Gate 5: controlled irrigation, replay, voice fallback and the final demo pass on Ubuntu and Windows browsers.
Gate 6: optional QML results and polish are integrated after the core demonstration is stable.

Required checks: build/typecheck; API schema validation; seeded simulation replay; unreachable target; pause/stop; duplicated command; invalid or missing image; unknown prediction; expired token; unauthorized session; oversized upload; network timeout; keyboard navigation; small screen; reduced motion; and model provenance labels. Run Firebase rule tests with emulators. Record browser/OS and actual results. No test is considered passed merely because an AI editor says it should pass.

## 12. Git and Antigravity working rules
Work on your named branch. Fetch main frequently and merge it into your branch before opening a pull request. Keep changes small and ask the owner of affected shared contracts to review. Never force-push main. Branch names organize work but do not grant permissions or isolate security. Repository invitations require the members' exact GitHub usernames; first names alone are insufficient.

At the start of each Antigravity task, specify your role, owned directories, required result, relevant contracts and acceptance tests. Ask it to read AGENTS.md and this rulebook. Review the diff and run checks before committing. Do not paste service-account keys into prompts. Do not let the agent independently change dependencies or architecture across another member's scope.

Handoff format: commit/branch; completed behavior; schema changes; checks run; known failures; sample request/response; next owner. Chirag keeps the final demo script and evidence of what is simulated, trained, measured or still planned.

## 13. Official references
Platform documentation checked while preparing this plan; the project itself has not yet been implemented or deployed.

- Antigravity download: https://antigravity.google/download
- Antigravity team instructions: https://antigravity.google/docs/learn/prompting
- Next.js installation: https://nextjs.org/docs/app/getting-started/installation
- Node release lifecycle: https://github.com/nodejs/Release
- React Three Fiber compatibility: https://r3f.docs.pmnd.rs/getting-started/installation
- Firebase emulators: https://firebase.google.com/docs/emulator-suite/install_and_configure
- Firebase token verification: https://firebase.google.com/docs/auth/admin/verify-id-tokens
- Firestore security and Admin bypass: https://firebase.google.com/docs/firestore/security/rules-conditions
- Firebase Storage billing: https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024
- Vercel function limits: https://vercel.com/docs/functions/limitations
- Vercel Python runtime: https://vercel.com/docs/functions/runtimes/python
- Vercel environments: https://vercel.com/docs/environment-variables
- Cloud Run FastAPI: https://docs.cloud.google.com/run/docs/quickstarts/build-and-deploy/deploy-python-fastapi-service
- PennyLane installation: https://docs.pennylane.ai/en/stable/development/guide/installation.html
