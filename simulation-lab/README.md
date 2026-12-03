# AgroSense simulation lab — Shreyas

Two supported local modes are included. Neither uses real chemicals or diagnoses real crop images.

## Gazebo live physics (Ubuntu)

Requirements already found on Shreyas's computer: Gazebo Harmonic 8.15, Python 3, gz.transport13, gz.msgs10, NumPy. Start from this directory:

```bash
python3 gazebo/run.py
```

Do not run a second copy while the current server/controller is running. The launcher opens Gazebo and http://localhost:8765. Press **Start automatic mission**. A fixed T-01 mission drives through crop aisles, collects synthetic optical observations, returns to camp, evaluates classical and quantum models, prepares SIM-A, returns to the same plant, dispenses, then parks at camp. Emergency stop disables drive commands; restarting after a mid-field stop requires resetting the simulator to camp.

Four cylinder wheels have physical revolute joints, collision geometry, inertial properties and a skid-steer DiffDrive controller. Navigation uses live Gazebo model pose feedback (perfect simulated localization, not GPS/SLAM). Targets are known waypoints, not dynamically planned obstacle avoidance. Motion halts on missing pose feedback or waypoint timeout. Separate `gz sim -s` and `gz sim -g` launches avoid startup discovery problems; all components use `GZ_IP=127.0.0.1` and `GZ_PARTITION=agrosense_local`.

The operations dashboard shows the actual rover pose, operation, both model scores, preparation and dispensing progress. `gazebo/last-run.json` records the final run. Camera image processing, chemical fluid dynamics, manipulator mixing, and plant recovery are not implemented. Scanning uses fixture optical features; mixing/dispensing are timed logical actuators.

## Portable browser simulation (Ubuntu / Windows)

```bash
npm ci
npm run dev
```

Open http://localhost:3000. Select a plant and decision model; start the mission. Pause, emergency stop, reset, time scaling, both model scores and JSON export are available. The browser engine uses kinematic motion, not Gazebo physics. These modes share model parameters and mission intent, but do not claim identical physical behavior. The Gazebo live dashboard reads physical poses; the standalone 3D website currently runs its own independent simulation.

The Next.js app is deliberately isolated in `simulation-lab/` to avoid taking over Jeeva/Laxmi's app root. Laxmi can import the simulation components into her Next.js application. Jeeva can consume `/status` from a local bridge. A deployed website cannot connect to this machine's localhost; hosting Gazebo requires a separate secured backend, not Vercel Functions.

## Models and evidence

`research/train.py` trains logistic regression and a 4-qubit, two-layer variational circuit with a classical linear readout. The circuit uses RY encoding, trainable RY gates, CNOT chains and Z expectations. A statevector simulation executes on classical hardware. Browser and Python implementations use `src/simulation/models.json`.

The dataset has 320 synthetic feature vectors, fixed seed 42, with 220 training, 50 reserved validation and 50 held-out test samples. Validation is reserved, not used for model selection in this first experiment. Input features are spot coverage, yellowing, texture damage and greenness. The task is binary synthetic disease-like versus healthy-like classification. Metrics do not establish real crop accuracy or quantum advantage. The treatment gate uses a selected model score of at least 0.65; scores are uncalibrated and that threshold is a demonstration policy.

To reproduce training with Python NumPy and SciPy:

```bash
python3 research/train.py
```

SIM-A is 80 virtual carrier units plus 20 inert marker units. These are fictional units without agricultural dosage meaning. No disease-specific medicine formulation has been validated.

## Checks

```bash
npm test
npm run typecheck
npm run build
gz sdf -k gazebo/farmland.sdf
```

Source references: https://gazebosim.org/api/transport/13/python.html and https://gazebosim.org/api/sim/8/classgz_1_1sim_1_1systems_1_1DiffDrive.html
