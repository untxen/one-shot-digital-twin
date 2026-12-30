"""Exercise both camera tasks with a real JPEG and a mock model, without CUDA."""
import unittest
from unittest.mock import patch

import vision
from vision.test_vision import _frame
from worker import handle


class CameraTests(unittest.TestCase):
    capture = {"image": _frame("JPEG", (640, 480)), "prompt": "¿Qué ves?"}

    def test_description_is_text_only(self):
        answer = "Veo **dos piezas**.\n- Una azul\n- Una roja"
        with patch.object(vision, "_generate", return_value=(answer, "Test GPU")) as generate:
            data = handle("vision", {**self.capture, "task": "describe"})
        self.assertTrue(generate.call_args.kwargs["free_text"])
        self.assertEqual(generate.call_args.args[0].size, (640, 480))
        self.assertEqual(generate.call_args.args[1], self.capture["prompt"])
        self.assertIsInstance(data["elapsedMs"], int)
        self.assertEqual(data, {"response": answer, "model": vision.MODEL,
                                "elapsedMs": data["elapsedMs"], "gpu": "Test GPU"})

    def test_default_is_still_strict_detection(self):
        with patch.object(vision, "_generate", return_value=("[]", "Test GPU")) as generate:
            data = handle("vision", self.capture)
            self.assertFalse(generate.call_args.kwargs["free_text"])
            self.assertFalse(data["found"])
            self.assertEqual(data["response"], "[]")
            generate.return_value = ("No carton visible.", "Test GPU")
            with self.assertRaises(RuntimeError):
                handle("vision", self.capture)

    def test_reject_invalid_request_before_loading_model(self):
        with patch.object(vision, "_load") as load:
            for task in ("detect", "DESCRIPTION", "", True, None, [], {}):
                with self.subTest(task=task), self.assertRaises(ValueError):
                    handle("vision", {**self.capture, "task": task})
            for bad in ({"model": "other"}, {"prompt": " "}, {"prompt": "<|image_pad|>"},
                        {"image": "data:image/jpeg;base64,%%%"}, {"image": _frame("JPEG", (5, 5))}):
                with self.assertRaises(ValueError):
                    handle("vision", {**self.capture, "task": "describe", **bad})
            load.assert_not_called()

    def test_empty_or_incomplete_description_is_an_error(self):
        for answer in (" ", "<think>unfinished", "<think>only</think>"):
            with patch.object(vision, "_generate", return_value=(answer, "Test GPU")):
                with self.assertRaises(RuntimeError):
                    handle("vision", {**self.capture, "task": "describe"})
