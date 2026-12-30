"""From tools/physical-ai run python -m unittest robot.test_r03.

Set R03_CUDA_TEST=1 to require an actual cuRobo plan on the local GPU.
"""
import json
import os
import unittest
import zlib
from pathlib import Path

import numpy as np

from . import model, plan


def fixture():
    # R03, frame 28, base-local metres. Includes near-side A05 photoeye.
    return {
        "q": [0, 25.67567008, 59.20414108, 90, 123.528471, 0],
        "pick": [1.620198, .15912, 1.103], "yaw": 0,
        "place": [.04, 1.71, .223], "placeYaw": 0,
        "obstacles": [{"center": p, "size": size} for p, size in [
            ([1.62, 1.91, .656], [1.02, 6.22, .256]),
            ([1.062, 1.91, .869], [.043, 6.22, .17]),
            ([1.062, 1.035, .994], [.09, .076, .243]),
            ([2.178, 1.91, .869], [.043, 6.22, .17]),
            ([0, 0, -.295], [8, 8, .1]),
            ([0, 0, -.1225], [1.55, 1.55, .245]),
            ([-.148, 1.996, -.16958], [.798, 1.198, .14084]),
            ([-.336, 2.282, .384], [.357, .548, .96]),
            ([.04, 2.282, .384], [.357, .548, .96]),
            ([-.336, 1.71, .384], [.357, .548, .96]),
        ]],
    }


class R03(unittest.TestCase):
    def test_simready_frames(self):
        source = Path(__file__).resolve().parents[3] / "assets/plant/plant.bin"
        joints = json.loads(zlib.decompress(source.read_bytes()))["fanuc"]["joints"]
        self.assertEqual(model.NAMES, [j["name"] for j in joints])
        for i, j in enumerate(joints):
            u = np.eye(3)["XYZ".index(j["axis"])]
            v, w = j["rot0"][:3], j["rot0"][3]
            axis = u + 2 * np.cross(v, np.cross(v, u) + w * u)
            np.testing.assert_allclose(model.AXES[i], axis)
            np.testing.assert_allclose(model.ORIGINS[i], j["pos0"], atol=1e-6)
            np.testing.assert_allclose([model.LOW[i], model.HIGH[i]],
                                       np.radians([j["min"], j["max"]]), atol=1e-6)

    def test_shared_vacuum_envelope(self):
        wrist = model.robot_cfg()["kinematics"]["collision_spheres"]["J6_link"]
        pads = [s for s in wrist if s["center"][0] == .339]
        self.assertEqual(len(pads), 6)
        self.assertEqual({tuple(s["center"][1:]) for s in pads},
                         {(y, z) for y in (-.12, 0, .12) for z in (-.087, .087)})
        for pad in pads:
            self.assertAlmostEqual(pad["center"][0] + pad["radius"], .376)
        np.testing.assert_allclose(model.ORIGINS[-1], [.383, 0, 0])

    def test_tool_and_payload(self):
        q, pick, place, yaw, place_yaw, obstacles = model.validate(fixture())
        p, r = model.forward(np.array([
            q, np.radians([0, 31.5875, 32.1461, 90, 90.5586, 0]),
            np.radians([83.2926, 49.7724, 9.8999, 90, 50.1275, -83.2926]),
        ]))
        np.testing.assert_allclose(p[0], [1.28, .16, 1.669], atol=1e-5)
        model.validate_tool(p[1], r[1], pick, yaw)
        model.validate_tool(p[2], r[2], place, place_yaw)
        model.check_load(p[1:], r[1:], obstacles)
        with self.assertRaises(ValueError):
            model.check_load(p[2:] + [-.025, 0, 0], r[2:], obstacles)
        with self.assertRaises(ValueError):
            model.check_load(p[1:2] + [0, 0, -.01], r[1:2], obstacles)

    def test_wrist_yaw(self):
        for yaw in (-50, 23):
            p, r = model.forward(np.radians([[0, 31.5875, 32.1461, 90, 90.5586, yaw]]))
            model.validate_tool(p[0], r[0], [1.62, .16, 1.103], yaw)
            w, x, y, z = model.tool_quaternion(yaw)
            k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
            np.testing.assert_allclose(r[0], np.eye(3) + 2 * w * k + 2 * k @ k, atol=1e-6)

    def test_reject_bad_inputs_before_gpu(self):
        for bad in [{"q": [0, 0, -100, 0, 0, 0]}, {"pick": [0, np.nan, 0]},
                    {"obstacles": []}, {"placeYaw": "0"}, {"q": [90] * 5},
                    {"place": [.04, 1.71, .98]}, {"place": [0, 1.71, .223]},
                    {"obstacles": [{"center": [0, 0, 0], "size": [-.1, 1, 1]}]}]:
            with self.assertRaises(ValueError):
                plan({**fixture(), **bad})

    @unittest.skipUnless(os.getenv("R03_CUDA_TEST") == "1", "requires NVIDIA CUDA")
    def test_cuda(self):
        request = fixture()
        result = plan(request)
        steps = result["steps"]
        self.assertEqual(result["provider"], "cuRobo")
        self.assertEqual(steps[result["pickIndex"]]["phase"], "pick")
        self.assertEqual(steps[result["placeIndex"]]["phase"], "place")
        self.assertTrue(all(b["t"] > a["t"] for a, b in zip(steps, steps[1:])))
        np.testing.assert_allclose(steps[0]["q"], request["q"], atol=1e-4)
        print(result["gpu"], result["version"], len(steps), steps[-1]["t"])
