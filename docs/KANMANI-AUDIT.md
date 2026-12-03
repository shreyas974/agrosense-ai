# Kanmani audit — 3 December 2026

## Repository baseline
Active branch: `shreyas/ai-qml-simulation`. Baseline commit: `a69866c`. Remote member branches are present. No pull, reset, external branch overwrite, global process kill or model retraining was performed.

On entry, `services/inference/app/main.py` and `schemas.py` had uncommitted edits; `bridge.py` and `tts.py` were untracked. These files were preserved. The bridge's dependency on `engine.repo_root` broke the existing StubEngine tests; a fallback repository root now handles injected test engines. Edge TTS was installed in the virtual environment but missing from requirements; its installed version was recorded.

## Verified locally

- ROS 2 Humble, Nav2, RViz2, ROS/Gazebo Harmonic bridge packages are installed. ROS Python imports succeed after sourcing `/opt/ros/humble/setup.bash`.
- Existing `.venv` imports PyTorch 2.14.1+cpu, PennyLane 0.42.3 and Edge TTS 7.4.2.
- ResNet18 backbone cache, classical classifier bundle, PennyLane checkpoint and 84 held-out public sample entries exist.
- Direct real-image inference succeeded on `PV-TOM-001`: both branches predicted `tomato_bacterial_spot`; measured combined latency was 78.76 ms for this one audit run. This is not a benchmark or calibrated correctness probability.
- New `kanmani_sim` package passes `colcon build --symlink-install`; installed executables are `mission` and `transport`.
- Five treatment-policy unit tests passed, including authorization, quality, healthy and disagreement gates.
- Updated Gazebo world with an actual RGB sensor passes `gz sdf -k`.
- Python compile and shell syntax checks passed.

## Not verified / incomplete

- New Nav2/Gazebo/RViz launch, running node inventory, topic rates and TF continuity are unverified.
- Camera/dataset pairing and five-stage closed-loop runtime are implemented but not exercised in the new ROS stack.
- Service HTTP tests initially found the StubEngine bug. After that fix, a bounded TestClient run stalled in AnyIO's cross-thread request machinery and timed out. The full suite is not a pass.
- Bilingual audio playback and website live telemetry are unverified. Oomni/mithi-tiny is absent; Edge TTS is the configured fallback.
- Classical and quantum heads are compared in the existing service; they are not claimed to execute concurrently. The quantum model is a simulated VQC, not a QCNN/hardware demonstration. Confidence is not circuit fidelity.
- Spraying and recipes are virtual. Exact agronomic formulation, contact-based grasping/pouring and biological plant recovery have not been validated.

## Execution blocker

The host-execution approval service rejected the prior privileged command because account usage was exhausted, explicitly stating that approval review could not complete and that this was not an unsafe-action determination. No alternate route was used to bypass that block. Therefore no clean host restart or new live mission success is claimed in this checkpoint.
