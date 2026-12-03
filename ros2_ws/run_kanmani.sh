#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
export OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
export GAZEBO_BRIDGE_URL=http://127.0.0.1:8766
export ROS_LOG_DIR="$ROOT/ros2_ws/runtime/ros_logs"
mkdir -p "$ROS_LOG_DIR"
# Launch owns only its own child processes. No global pkill commands.
pids=()
cleanup(){ for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done; }
trap cleanup EXIT INT TERM
source /opt/ros/humble/setup.bash
python3 simulation-lab/gazebo/upgrade_world.py
(cd ros2_ws && colcon build --symlink-install --executor sequential)
source ros2_ws/install/setup.bash
.venv/bin/python -m uvicorn app.main:app --app-dir services/inference --host 127.0.0.1 --port 8000 &
pids+=("$!")
ros2 launch kanmani_sim mission.launch.py world:="$ROOT/simulation-lab/gazebo/farmland.sdf" "$@" &
pids+=("$!")
echo 'Start only after Nav2 is active and RGB/LiDAR topics are fresh:'
echo 'ros2 topic pub --once /kanmani/start std_msgs/msg/Bool "{data: true}"'
wait "${pids[-1]}"
