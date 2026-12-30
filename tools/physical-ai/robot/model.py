"""Kinematic and collision model for the simulated R03 palletizing cell."""

from math import cos, radians, sin
from pathlib import Path
from xml.etree import ElementTree

import numpy as np

URDF = Path(__file__).with_name("r03.urdf").resolve()
CHAIN = ElementTree.parse(URDF).findall("joint")
NAMES = [j.get("name") for j in CHAIN[:-1]]
ORIGINS = [np.fromstring(j.find("origin").get("xyz"), sep=" ") for j in CHAIN]
AXES = [np.fromstring(j.find("axis").get("xyz"), sep=" ") for j in CHAIN[:-1]]
LOW, HIGH, SPEED = np.array([
    [float(j.find("limit").get(k)) for k in ("lower", "upper", "velocity")]
    for j in CHAIN[:-1]
]).T
BOX = np.array([.357, .548, .319])
MAX_OBSTACLES = 64


def spheres():
    """Approximate link geometry. The TCP collision link is the detachable load."""
    def ball(x, y, z, r):
        return {"center": [x, y, z], "radius": r}

    return {
        "robot_base": [ball(x, y, .137, .123)
                       for x in (-.18, -.03, .10) for y in (-.13, 0, .13)],
        "J1_link": [ball(0, 0, -.19, .23), ball(.15, 0, 0, .185), ball(-.08, .11, -.07, .19)],
        "J2_link": [ball(0, .143, z, .165) for z in (0, .17, .34, .51, .68, .84)],
        "J3_link": [ball(-.05, -.04, .08, .218), ball(.16, 0, .154, .167)],
        "J4_link": [ball(.33 + .095 * n, 0, 0, .097) for n in range(8)],
        "J5_link": [ball(0, 0, .16, .082), ball(.09, 0, .16, .073)],
        "J6_link": [
            ball(.18, 0, 0, .071), ball(.24, -.23, 0, .058), ball(.25, -.18, 0, .038),
            *[ball(.282, y, z, .057) for y in (-.11, 0, .11) for z in (-.075, 0, .075)],
            # Use the six-cup envelope for either head, retaining the same
            # contact clearance and TCP frame for the four-cup variant.
            *[ball(.339, y, z, .037) for y in (-.12, 0, .12) for z in (-.087, .087)],
        ],
        # Local X points down. Leave contact clearance in the sphere model.
        # The independent box test below uses the full extent of the carton.
        "tcp": [ball(x, y, z, .056)
                for x in (.06, .16, .256) for y in (-.121, 0, .121)
                for z in (-.217, -.108, 0, .108, .217)],
    }


def robot_cfg():
    geometry = spheres()
    ignore = {
        "robot_base": ["J1_link", "J2_link"],
        "J1_link": ["J2_link"],
        "J2_link": ["J3_link", "J4_link"],
        "J3_link": ["J4_link"],
        "J4_link": ["J5_link", "J6_link"],
        "J5_link": ["J6_link"],
        "J6_link": ["tcp"],
    }
    return {"kinematics": {
        "format_version": 2.0, "urdf_path": str(URDF),
        "base_link": "robot_base", "tool_frames": ["tcp"],
        "collision_link_names": list(geometry), "collision_spheres": geometry,
        "self_collision_ignore": ignore, "self_collision_buffer": dict.fromkeys(geometry, 0.0),
        "cspace": {
            "joint_names": NAMES, "default_joint_position": np.radians([0, 26, 59, 90, 123, 0]).tolist(),
            "cspace_distance_weight": [1.] * 6, "null_space_weight": [1.] * 6,
            "max_acceleration": 7.0, "max_jerk": 300.0,
        },
    }}


def forward(q):
    """Vectorized, independent check of TCP positions and orientations in base space."""
    q = np.asarray(q)
    if q.ndim != 2 or q.shape[1] != 6 or not np.isfinite(q).all():
        raise ValueError("Invalid R03 joint samples")
    if np.any(q < LOW - 1e-6) or np.any(q > HIGH + 1e-6):
        raise ValueError("R03 joint limit exceeded")
    p = np.zeros((len(q), 3))
    r = np.broadcast_to(np.eye(3), (len(q), 3, 3))
    for i, (x, y, z) in enumerate(AXES):
        p += r @ ORIGINS[i]
        a = q[:, i, None, None]
        k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
        r = r @ (np.eye(3) + np.sin(a) * k + (1 - np.cos(a)) * (k @ k))
    return p + r @ ORIGINS[-1], r


def yaw_rotation(yaw):
    angle = radians(yaw)
    c, s = cos(angle), sin(angle)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def tool_quaternion(yaw):
    """wxyz, Z rotation multiplied by R03's downward-facing vacuum tool."""
    h = radians(yaw) / 2
    c, s = cos(h) / 2, sin(h) / 2
    return [c - s, -c - s, c - s, c + s]


def tool_rotation(yaw):
    return yaw_rotation(yaw) @ np.array([[0, -1, 0], [0, 0, 1], [-1, 0, 0]])


def validate_tool(p, r, target, yaw):
    reference = tool_rotation(yaw)
    if np.linalg.norm(p - target) > .003 or np.trace(reference.T @ r) < 1 + 2 * cos(.014):
        raise ValueError("cuRobo endpoint does not match the R03 tool pose")


def check_load(p, r, obstacles):
    """Separating-axis tests for oriented cartons at every loaded sample."""
    # Columns of A are carton axes in the base frame. Carton Z is opposite to TCP X.
    a = np.stack([-r[:, :, 1], r[:, :, 2], -r[:, :, 0]], axis=2)
    center = p - a[:, :, 2] * BOX[2] / 2
    for i, (point, size, yaw) in enumerate(obstacles):
        b = yaw_rotation(yaw)
        # Three face normals per box plus all nine edge cross-products.
        edges = np.cross(a.transpose(0, 2, 1)[:, :, None], b.T[None, None]).reshape(len(p), 9, 3)
        axes = np.concatenate((a.transpose(0, 2, 1), np.broadcast_to(b.T, a.shape), edges), axis=1)
        norm = np.linalg.norm(axes, axis=2)
        separation = np.abs((axes @ (center - point)[:, :, None])[:, :, 0])
        extent = (np.abs(axes @ a) @ BOX + np.abs(axes @ b) @ size) / 2
        # Allow 3 mm of contact on support faces only, for numerical IK error.
        support = (np.abs(axes[:, :, 2]) >= .99999 * norm) & (center[:, 2, None] > point[2])
        clear = (norm > 1e-7) & (separation >= extent - .003 * norm * support)
        if not clear.any(axis=1).all():
            raise ValueError(f"Carton intersects obstacle {i}. R03 must remain stationary")


def scene(obstacles):
    shapes = {}
    for i, (point, size, yaw) in enumerate(obstacles):
        h = radians(yaw) / 2
        shapes[f"cell_{i}"] = {"dims": list(size), "pose": [*point, cos(h), 0., 0., sin(h)]}
    return {"cuboid": shapes}


def validate_obstacles(raw):
    if not isinstance(raw, list) or not 1 <= len(raw) <= MAX_OBSTACLES:
        raise ValueError("R03 requires the local cell's obstacle list")
    obstacles = []
    for item in raw:
        if not isinstance(item, dict) or item.keys() - {"center", "size", "yaw"}:
            raise ValueError("Invalid R03 obstacle")
        point, size = vec(item.get("center")), vec(item.get("size"))
        if min(size) <= 0.:
            raise ValueError("Invalid obstacle dimensions")
        obstacles.append((point, size, number(item.get("yaw", 0), 360)))
    return obstacles


def number(x, limit):
    if type(x) not in (int, float) or not -limit <= x <= limit:
        raise ValueError("Invalid or out-of-range R03 coordinate")
    return float(x)


def vec(x, length=3, limit=30):
    if not isinstance(x, list) or len(x) != length:
        raise ValueError(f"R03 expects a vector of length {length}")
    return [number(v, limit) for v in x]


def validate(payload):
    if not isinstance(payload, dict):
        raise ValueError("Invalid R03 planning request")
    q = np.radians(vec(payload.get("q"), 6, 360))
    forward(q[None])
    pick, place = vec(payload.get("pick")), vec(payload.get("place"))
    yaw, place_yaw = number(payload.get("yaw"), 180), number(payload.get("placeYaw"), 180)
    obstacles = validate_obstacles(payload.get("obstacles"))
    # Both box centres need a support surface beneath them. The authored
    # destination leaves a 3.16 mm settling gap and the pick uses camera depth.
    for xyz, angle in ((pick, yaw), (place, place_yaw)):
        base = np.array(xyz) - [0, 0, BOX[2]]
        for point, size, rotation in obstacles:
            local = (base - point) @ yaw_rotation(rotation)
            if (abs(local[2] - size[2] / 2) <= .008
                    and np.all(abs(local[:2]) <= np.array(size[:2]) / 2)):
                break
        else:
            raise ValueError("R03 carton centre has no support surface")
        check_load(np.array([xyz]), tool_rotation(angle)[None], obstacles)
    return q, pick, place, yaw, place_yaw, obstacles
