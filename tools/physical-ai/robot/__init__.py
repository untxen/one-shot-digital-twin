"""NVIDIA cuRobo 0.9.0 planner for the simulated R03 in Nova Cola.

The web bridge sends metres relative to robot_base, degrees for J1..J6 and
counterclockwise yaw measured from the unrotated factory carton. The tool
target is the centre of its top face. No hardware commands are issued.
"""

import atexit
from functools import lru_cache
import sys
from threading import Lock

_lock = Lock()


def probe():
    """Report imports and actual CUDA availability. This does not claim a plan succeeded."""
    try:
        import torch
        import curobo
        if sys.platform == "win32":
            # Windows PyTorch wheels do not bundle the Triton compiler.
            # cuRobo's CUDA kernels still run on the NVIDIA device via NVRTC.
            from curobo._src import runtime
            runtime.torch_compile = False
            # The worker is dedicated to R03 and runs in its own Python process.
            # Bind the pinned solver's launch interface to NVIDIA's Driver API.
            from . import cuda_driver
            sys.modules.setdefault("cuda.core", cuda_driver)
        from curobo.motion_planner import MotionPlanner
        from cuda import pathfinder

        if not torch.cuda.is_available():
            raise RuntimeError("CUDA is unavailable in this PyTorch installation")
        if curobo.__version__ != "0.9.0" or not hasattr(MotionPlanner, "plan_pose_waypoints"):
            raise RuntimeError("Install NVIDIA cuRobo v0.9.0 with waypoint support")
        if any(not pathfinder.find_nvidia_header_directory(lib) for lib in ("cudart", "nvrtc")):
            raise RuntimeError("CUDA runtime and NVRTC headers are required")
        return {"available": True, "gpu": torch.cuda.get_device_name(), "version": curobo.__version__}
    except Exception as exc:
        return {"available": False, "error": str(exc)}


@lru_cache(maxsize=1)
def _planner():
    from curobo.motion_planner import MotionPlanner, MotionPlannerCfg
    from .model import MAX_OBSTACLES, NAMES, robot_cfg

    cfg = MotionPlannerCfg.create(
        robot=robot_cfg(), collision_cache={"cuboid": MAX_OBSTACLES + 1},
        self_collision_check=True, interpolation_dt=.02,
        position_tolerance=.002, orientation_tolerance=.01,
        optimizer_collision_activation_distance=.005,
        graph_planner_algorithm="rrt",
    )
    planner = MotionPlanner(cfg)
    atexit.register(planner.destroy)
    if list(planner.joint_names) != NAMES or list(planner.tool_frames) != ["tcp"]:
        raise RuntimeError("cuRobo model has unexpected axes or TCP")
    return planner


def plan(payload):
    """Generate an all-or-nothing GPU trajectory. Failed phases never return partial motion."""
    from .model import validate

    inputs = validate(payload)
    with _lock:
        info = probe()
        if not info["available"]:
            raise RuntimeError(info["error"])
        return _solve(_planner(), info, *inputs)


def _solve(planner, info, q, pick, place, yaw, place_yaw, obstacles):
    import numpy as np
    import torch
    from curobo.scene import Scene
    from curobo.types import GoalToolPose, JointState
    from .model import BOX, NAMES, SPEED, check_load, forward, scene, tool_quaternion, validate_tool

    steps = []
    elapsed = 0.

    def update_scene(box=None, angle=0):
        fixed = list(obstacles)
        if box is not None:
            center = [box[0], box[1], box[2] - float(BOX[2]) / 2]
            fixed.append((center, BOX.tolist(), angle))
        planner.update_world(Scene.create(scene(fixed)))

    def gpu(values):
        return torch.as_tensor(values, device="cuda", dtype=torch.float32)

    def segment(phase, points, *, loaded=False, tolerance=.014):
        nonlocal q, elapsed
        state = JointState.from_position(gpu(q[None]), joint_names=NAMES)
        target = GoalToolPose(
            tool_frames=["tcp"],
            position=gpu([xyz for xyz, _ in points]).reshape(1, -1, 1, 1, 3),
            quaternion=gpu([tool_quaternion(a) for _, a in points]).reshape(1, -1, 1, 1, 4),
        )
        if phase == "approach":
            result = planner.plan_pose(target, state, max_attempts=4)
        else:
            result = planner.plan_pose_waypoints(
                target, state, path_tolerance=(tolerance, .035),
                final_tolerance=(.002, .01), max_attempts=4, track_orientation=True,
            )
        if result is None or not bool(result.success.any()):
            raise RuntimeError(f"cuRobo could not validate R03 {phase}")
        trajectory = result.get_interpolated_plan()
        shape = trajectory.position.shape
        if (trajectory.position.device.type != "cuda" or len(shape) < 2 or shape[-1] != 6
                or any(n != 1 for n in shape[:-2])):
            raise RuntimeError("Expected a CUDA trajectory for the six R03 joints")
        joints = trajectory.position.reshape(-1, 6).detach().cpu().double().numpy()
        dt = float(trajectory.dt.flatten()[0].item()) if trajectory.dt is not None else .02
        if not 0 < dt <= .1 or len(joints) < 2 or not np.allclose(joints[0], q, atol=1e-4):
            raise RuntimeError(f"Discontinuous cuRobo trajectory at {phase}")
        positions, rotations = forward(joints)
        validate_tool(positions[-1], rotations[-1], *points[-1])
        if loaded:
            check_load(positions, rotations, obstacles)
        if np.any(np.abs(np.diff(joints, axis=0)) > SPEED * dt * 1.05):
            raise RuntimeError(f"R03 simulated velocity limit exceeded at {phase}")
        for i in range(1 if steps else 0, len(joints)):
            steps.append({
                "t": round(elapsed + i * dt, 6), "phase": phase,
                "q": np.degrees(joints[i]).tolist(), "tcp": positions[i].tolist(),
            })
        elapsed += dt * (len(joints) - 1)
        q = joints[-1].copy()

    planner.disable_link_collision(["tcp"])
    update_scene(pick, yaw)
    segment("approach", [([*pick[:2], pick[2] + .16], yaw)])
    segment("pick", [(pick, yaw)])
    pick_index = len(steps) - 1
    # Replace the stationary carton with collision spheres rigidly mounted on
    # the TCP. Keep the flange, suction pads, camera and robot active throughout.
    update_scene()
    planner.enable_link_collision(["tcp"])
    try:
        segment("lift", [([*pick[:2], pick[2] + .21], yaw)], loaded=True)
        # Clear the CV-03 rail and approach the empty pallet slot from above.
        # cuRobo solves and checks every joint sample, including the turns.
        half_yaw = yaw + ((place_yaw - yaw + 180) % 360 - 180) / 2
        segment("transfer", [([1.32, .40, 1.46], yaw)], loaded=True, tolerance=.04)
        segment("transfer", [([.93, .97, 1.46], half_yaw), ([.37, 1.30, 1.46], place_yaw)],
                loaded=True, tolerance=.065)
        segment("transfer", [([*place[:2], 1.14], place_yaw)], loaded=True, tolerance=.04)
        # The empty slot is flanked by stacked cartons. Short vertical moves
        # keep the last descent inside the 19 mm lateral clearance.
        for z in np.linspace(1.14, place[2], 4)[1:]:
            segment("place", [([*place[:2], float(z)], place_yaw)], loaded=True)
        place_index = len(steps) - 1
    finally:
        planner.disable_link_collision(["tcp"])
    update_scene(place, place_yaw)
    segment("retreat", [([*place[:2], place[2] + .23], place_yaw)])
    return {"provider": "cuRobo", "gpu": info["gpu"], "version": info["version"],
            "steps": steps, "pickIndex": pick_index, "placeIndex": place_index}
