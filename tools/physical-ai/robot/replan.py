"""GPU joint-space detours for the web path editor. No grasp or hardware control.

The editor supplies two valid joint configurations bracketing the collision.
Only bundled models are accepted. Positions and XYZW orientations use the
corresponding robot's local frame.
"""
import atexit
from functools import lru_cache
from pathlib import Path
from xml.etree import ElementTree

import numpy as np

from . import _lock, model, probe


def _arm_config():
    def sphere(x, y, z, radius):
        return {"center": [x, y, z], "radius": radius}

    # Spheres for search only. The web editor checks the proposal again with
    # the actual scene meshes, joint limits and gripper before offering it.
    geometry = {
        "base": [sphere(-.93 + x, y, .30, .30)
                 for x in (-.48, 0, .48) for y in (-.48, 0, .48)],
        "shoulder": [sphere(0, y, .55, .565) for y in (-.16, .16)],
        "upper": [sphere(-.98*i/8, -.24, 2.517*i/8, .51) for i in range(9)],
        "forearm": [sphere(3.052*i/9, .02, -.4*i/9, .45) for i in range(10)],
        "wrist": [sphere(.788*i/3, .11, -.55*i/3, .34) for i in range(4)]
                 + [sphere(.788, 0, -.85, .345)],
        "gripper": [sphere(.133*i, y, -.235, .16) for i in range(-2, 3) for y in (-.08, .08)]
                   + [sphere(sign*x, y, z, r) for sign in (-1, 1) for y in (-.065, .065)
                      for x, z, r in [(.270, -.39, .142), (.296, -.495, .111),
                                      (.310, -.61, .111), (.298, -.709, .111),
                                      (.213, -.80, .105), (.176, -.902, .105)]],
    }
    ignore = {"base": ["shoulder", "upper"], "shoulder": ["upper"],
              "upper": ["forearm"], "forearm": ["wrist"], "wrist": ["gripper"]}
    urdf = Path(__file__).with_name("arm.urdf")
    joints = ElementTree.parse(urdf).findall("joint")[:-1]
    return {"kinematics": {
        "format_version": 2.0, "urdf_path": str(urdf.resolve()),
        "base_link": "base", "tool_frames": ["tcp"],
        "collision_link_names": list(geometry), "collision_spheres": geometry,
        "self_collision_ignore": ignore, "self_collision_buffer": dict.fromkeys(geometry, 0.0),
        "cspace": {
            "joint_names": [joint.get("name") for joint in joints],
            "default_joint_position": [0.] * 5, "cspace_distance_weight": [1.] * 5,
            "null_space_weight": [1.] * 5, "max_acceleration": 7., "max_jerk": 300.,
        },
    }}


@lru_cache(maxsize=2)
def _chain(name):
    if name not in ("arm", "r03"):
        raise ValueError("Unsupported detour model")
    cfg = _arm_config() if name == "arm" else model.robot_cfg()
    joints = ElementTree.parse(cfg["kinematics"]["urdf_path"]).findall("joint")
    limits = np.array([[float(j.find("limit").get(k)) for k in ("lower", "upper", "velocity")]
                       for j in joints[:-1]]).T
    return cfg, joints, limits


def _validate(payload):
    if not isinstance(payload, dict) or set(payload) != {"model", "q", "goalQ", "obstacles"}:
        raise ValueError("Invalid cuRobo detour request")
    name = payload["model"]
    if not isinstance(name, str):
        raise ValueError("Expected arm or r03")
    _, joints, (low, high, _) = _chain(name)

    def angles(values):
        q = np.radians(model.vec(values, len(joints)-1, 360))
        if np.any(q < low - 1e-6) or np.any(q > high + 1e-6):
            raise ValueError("cuRobo detour joint limit exceeded")
        return q

    q, goal = angles(payload["q"]), angles(payload["goalQ"])
    if np.max(np.abs(q-goal)) < 1e-6:
        raise ValueError("Detour requires two distinct poses")
    return name, q, goal, model.validate_obstacles(payload["obstacles"])


@lru_cache(maxsize=2)
def _planner(name):
    from curobo.motion_planner import MotionPlanner, MotionPlannerCfg

    cfg, joints, _ = _chain(name)
    planner = MotionPlanner(MotionPlannerCfg.create(
        robot=cfg, collision_cache={"cuboid": model.MAX_OBSTACLES},
        self_collision_check=True, interpolation_dt=.02,
        optimizer_collision_activation_distance=.025, graph_planner_algorithm="rrt",
    ))
    atexit.register(planner.destroy)
    if list(planner.joint_names) != [j.get("name") for j in joints[:-1]]:
        raise RuntimeError("cuRobo detour model has unexpected axes")
    if name == "r03":
        # R03's optional carton is never attached during an editor detour.
        planner.disable_link_collision(["tcp"])
    return planner


def _samples(name, joint_path, dt, q, goal):
    from scipy.spatial.transform import Rotation

    _, chain, (low, high, speed) = _chain(name)
    if (joint_path.ndim != 2 or not 3 <= len(joint_path) <= 8192
            or joint_path.shape[1] != len(q) or not np.isfinite(joint_path).all()
            or np.any(joint_path < low - 1e-6) or np.any(joint_path > high + 1e-6)
            or not .001 <= dt <= .1
            or np.any(np.abs(np.diff(joint_path, axis=0)) > speed * dt * 1.05)
            or not np.allclose(joint_path[0], q, atol=1e-4, rtol=0)
            or not np.allclose(joint_path[-1], goal, atol=1e-3, rtol=0)):
        raise RuntimeError("Unverified cuRobo detour. Keep the original route.")
    # Compute FK from the bundled URDF, independently of cuRobo's solver.
    positions = np.zeros((len(joint_path), 3))
    rotations = Rotation.identity(len(joint_path))
    for i, joint in enumerate(chain):
        positions += rotations.apply(np.fromstring(joint.find("origin").get("xyz"), sep=" "))
        if joint.get("type") == "revolute":
            axis = np.fromstring(joint.find("axis").get("xyz"), sep=" ")
            rotations = rotations * Rotation.from_rotvec(joint_path[:, i, None] * axis)
    return [{"t": round(i*dt, 6), "q": angles, "tcp": point, "orientation": orientation}
            for i, (angles, point, orientation) in enumerate(zip(
                np.degrees(joint_path).tolist(), positions.tolist(), rotations.as_quat().tolist()))]


def replan(payload):
    name, q, goal, obstacles = _validate(payload)
    with _lock:
        info = probe()
        if not info["available"]:
            raise RuntimeError(info["error"])
        import torch
        from curobo.scene import Scene
        from curobo.types import JointState

        planner = _planner(name)
        planner.update_world(Scene.create(model.scene(obstacles)))

        def state(angles):
            values = torch.as_tensor(angles[None], device="cuda", dtype=torch.float32)
            return JointState.from_position(values, joint_names=planner.joint_names)

        result = planner.plan_cspace(state(goal), state(q), max_attempts=6)
        if result is None or not bool(result.success.any()):
            raise RuntimeError("cuRobo could not find a collision-free detour")
        trajectory = result.get_interpolated_plan()
        values = trajectory.position
        if (values.device.type != "cuda" or values.ndim < 2 or values.shape[-1] != len(q)
                or any(n != 1 for n in values.shape[:-2])):
            raise RuntimeError("Expected a single cuRobo CUDA trajectory")
        joints = values.reshape(-1, len(q)).detach().cpu().double().numpy()
        dt = float(trajectory.dt.flatten()[0].item()) if trajectory.dt is not None else .02
        return {"provider": "cuRobo", "model": name, "gpu": info["gpu"], "version": info["version"],
                "steps": _samples(name, joints, dt, q, goal)}
