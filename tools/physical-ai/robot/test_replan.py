"""P03 to P04 in the editor's two blocked examples. Run as robot.test_replan."""
import os
import unittest

import numpy as np
from scipy.spatial.transform import Rotation

from . import model
from .replan import _samples, _validate, replan


ARM = {
    "model": "arm",
    "q": [-31.16816, -9.26035, -12.70270, 21.96306, 59.16809],
    "goalQ": [-51.47338, -20.69560, 2.58076, 18.11488, 63.47337],
    "obstacles": [{"center": [.85, -1.42, 1.15], "size": [.14, .14, 2.30]}],
}
R03 = {
    "model": "r03",
    "q": [16.62881, -5.8914, 23.5608, 90.00007, 119.45181, 3.37107],
    "goalQ": [50.19701, 6.98807, 43.36528, 89.99969, 126.37699, -10.19703],
    "obstacles": [{"center": [.62, .64, 1.335], "size": [.08, .08, 1.12]}],
}


class Detour(unittest.TestCase):
    def test_validate_before_gpu(self):
        for bad in [{"model": "unsupported"}, {"model": "r03"}, {"urdf": "arm.urdf"},
                    {"q": [0.] * 4}, {"goalQ": ARM["q"]}, {"q": [111.] * 5},
                    {"goalQ": [float("inf")] * 5}, {"obstacles": []},
                    {"obstacles": ARM["obstacles"] * 65},
                    {"obstacles": [dict(ARM["obstacles"][0], yaw=float("nan"))]}]:
            with self.assertRaises(ValueError):
                replan({**ARM, **bad})
        with self.assertRaises(ValueError):
            replan({**R03, "goalQ": [0, -180, 0, 0, 0, 0]})

    def test_arm_matches_web_editor(self):
        name, q, goal, _ = _validate(ARM)
        path = _samples(name, np.linspace(q, goal, 51), .02, q, goal)
        for item, xyz, yaw in [(path[0], [1.12, -1.24, 2.50], 28),
                               (path[-1], [.32, -1.57, 1.98], 12)]:
            np.testing.assert_allclose(item["tcp"], xyz, atol=.0001)
            expected = Rotation.from_euler("z", yaw, degrees=True)
            error = Rotation.from_quat(item["orientation"]).inv() * expected
            self.assertLess(error.magnitude(), 1e-5)
        zero = np.zeros(5)
        rest = _samples(name, np.stack([zero, zero, zero]), .02, zero, zero)[0]
        np.testing.assert_allclose(rest["tcp"], [1.93, 0., 1.52])

    def test_r03_matches_existing_pick_model(self):
        name, q, goal, _ = _validate(R03)
        path = np.linspace(q, goal, 51)
        samples = _samples(name, path, .02, q, goal)
        tcp, rotation = model.forward(path)
        np.testing.assert_allclose([s["tcp"] for s in samples], tcp, atol=1e-6)
        actual = Rotation.from_quat([s["orientation"] for s in samples])
        np.testing.assert_allclose(actual.as_matrix(), rotation, atol=1e-6)

    def test_invalid_trajectory_is_not_a_proposal(self):
        name, q, goal, _ = _validate(R03)
        path = np.linspace(q, goal, 51)
        for invalid in [path[1:], path[:-1], path[[0, -1]], path * np.nan,
                        np.vstack([path[:1], np.full(6, 8), path[1:]])]:
            with self.assertRaises(RuntimeError):
                _samples(name, invalid, .02, q, goal)

    @unittest.skipUnless(os.getenv("R03_CUDA_TEST") == "1", "requires NVIDIA CUDA")
    def test_cuda(self):
        for request in [ARM, R03]:
            with self.subTest(model=request["model"]):
                result = replan(request)
                self.assertEqual(result["provider"], "cuRobo")
                self.assertEqual(result["model"], request["model"])
                steps = result["steps"]
                self.assertTrue(all(b["t"] > a["t"] for a, b in zip(steps, steps[1:])))
                np.testing.assert_allclose(steps[0]["q"], request["q"], atol=1e-4)
                np.testing.assert_allclose(steps[-1]["q"], request["goalQ"], atol=1e-3)
                # The straight joint interpolation crosses the post. A successful
                # solution must depart from that joint line, even with retiming.
                positions = np.array([s["q"] for s in steps]) - request["q"]
                direction = np.subtract(request["goalQ"], request["q"])
                direction /= np.linalg.norm(direction)
                offset = positions - np.outer(positions @ direction, direction)
                self.assertGreater(np.max(np.abs(offset)), .1)
                print(result["gpu"], result["model"], len(steps), steps[-1]["t"])
