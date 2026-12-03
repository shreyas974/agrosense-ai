"""Unit tests for Gazebo 2D occupancy A* planner (simulation-lab/gazebo/navigation.py)."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

GAZEBO_DIR = Path(__file__).resolve().parents[1] / "gazebo"
if str(GAZEBO_DIR) not in sys.path:
    sys.path.insert(0, str(GAZEBO_DIR))

import navigation  # noqa: E402


def test_clear_route_avoids_crop_beds_and_reaches_target() -> None:
    start = (-9.0, 0.0)
    goal = (-3.0, -6.5)
    path = navigation.plan(start, goal, [])
    assert len(path) > 5
    assert path[-1] == navigation.point(navigation.cell(goal))
    for pt in path:
        assert not navigation.blocked(pt, [])


def test_lidar_crate_obstacle_triggers_collision_free_detour() -> None:
    start = (-9.0, 0.0)
    goal = (-3.0, -6.5)
    crate_hits = [(-6.0 + dx, -3.0 + dy) for dx in (-0.25, 0.0, 0.25) for dy in (-0.25, 0.0, 0.25)]
    path = navigation.plan(start, goal, crate_hits)
    assert len(path) > 5
    for pt in path:
        assert not navigation.blocked(pt, crate_hits)


def test_unreachable_target_raises_runtime_error() -> None:
    start = (-9.0, 0.0)
    goal = (-3.0, -6.5)
    # Build an impenetrable LiDAR wall across the entire access corridor at x = -7.0
    wall_hits = [(-7.0, y * 0.25) for y in range(-36, 37)]
    with pytest.raises(RuntimeError, match="No collision-free route"):
        navigation.plan(start, goal, wall_hits)

