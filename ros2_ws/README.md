# Kanmani ROS 2 integration — build checked, live validation pending

This workspace adds `kanmani_sim` on ROS 2 Humble / Gazebo Harmonic. It does not replace the older standalone controller. Run only one mission controller for a given Gazebo partition.

## Launch

From the repository root, after stopping the older inference instance if port 8000 is in use:

```bash
./ros2_ws/run_kanmani.sh allow_virtual_treatment:=true sample_id:=PV-TOM-001
```

`allow_virtual_treatment` authorizes fictional inert simulation units only. It defaults false. The source/launch/colcon path is independent of working directory. The launcher owns its child processes and avoids global `pkill -f gz` that could terminate unrelated work. It uses the isolated `kanmani_ros2` Gazebo partition. Ctrl+C cleans up its direct child processes.

In a second sourced terminal, after Nav2 lifecycle activation and sensor readiness:

```bash
source /opt/ros/humble/setup.bash
source ros2_ws/install/setup.bash
ros2 topic pub --once /kanmani/start std_msgs/msg/Bool '{data: true}'
```

Stop through `/kanmani/stop` with the same Boolean message. Startup is deliberately gated on fresh RGB and pose data and an available Nav2 action server. Map localization uses Gazebo reference poses; it is not AMCL or SLAM. The grid map contains crop beds and camp geometry; LiDAR feeds Nav2 obstacle layers. Wheel-command watchdogs stop on stale sensors or commands.

## Expected nodes and topics (not yet verified live)

Nodes: kanmani_transport, kanmani_mission, map_server, map_lifecycle, Nav2 navigation servers/lifecycle manager, RViz2. FastAPI runs separately under the project .venv.

- `/clock`, `/odom`, `/tf`, `/tf_static`, `/scan`, `/cmd_vel`
- `/kanmani/camera/image_raw`: actual Gazebo RGB frames
- `/kanmani/sensor_data`: camera capture metadata and separately identified PlantVillage sample ID
- `/kanmani/diagnosis`: both model classes, uncalibrated scores and measured latencies
- `/kanmani/voice_report`: English/Kannada transcripts and audio status
- `/kanmani/arm_phase`, `/kanmani/sprayer`: virtual actuator commands
- `/kanmani/mission_state`: full stage/event state
- `/navigate_to_pose`: Nav2 action

The camera frame is saved as a PPM in `/tmp/kanmani-mission`. PlantVillage classification uses the separate held-out dataset image, not the rendered scene pixels. Do not claim field-camera diagnosis. The sprayer Boolean is currently a logical actuator command, not a particle/fluid or deposit sensor simulation. Arm phase commands drive the existing Gazebo joint controllers; successful grasping, pouring, and measured mixture mass are not verified.

The stage loop is field arrival/capture → paired dataset inference → Nav2 return to camp → bilingual reports → gated inert formula → Nav2 return to the same target → bounded spray command. Healthy, uncertain, disagreeing or low-score diagnoses withhold treatment. A failed navigation action halts the mission. No circuit fidelity is manufactured; model confidence is not quantum fidelity.

## Website bridge

The ROS mission exposes a read-only local status endpoint at `http://127.0.0.1:8766/status`. The launcher points the existing FastAPI WebSocket hub at this endpoint through `GAZEBO_BRIDGE_URL`; clients connect to `ws://127.0.0.1:8000/ws/kanmani`. Live end-to-end forwarding remains to be tested. This endpoint is local-only; a public website requires a secured hosted bridge.

## Voice

Existing Edge TTS is the chosen fallback; `edge-tts==7.4.2` is included in requirements. English/Kannada and male/female mappings exist. The ROS mission requests one language at a time, saves the MP3, and attempts playback through ffplay. Network failures produce transcripts with explicit audio-unavailable status. `Oomni/mithi-tiny` weights were not found or installed. Audible bilingual playback has not been verified.

## Verification checklist still required on the host

1. Start the launcher and check process logs and free ports.
2. Inspect `ros2 node list`, `ros2 topic list`, camera/scan rates, and `ros2 run tf2_ros tf2_echo map base_link`.
3. Confirm Nav2 lifecycle servers are active and RViz sees map, pose and scans.
4. Start a mission and verify every stage, safe cancellation, obstacle handling, exact target return and bounded spray shutdown.
5. Verify English/Kannada audio and browser telemetry against the ROS log.
6. Run HTTP service tests outside the restricted environment; TestClient stalled during this audit.

These checks are not marked passed merely because the package builds.
