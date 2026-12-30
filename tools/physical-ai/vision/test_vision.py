"""Offline tests. Require Pillow only. No weights or GPU are loaded."""
import base64
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from PIL import Image
import vision


def _frame(fmt="PNG", size=(64, 32)):
    with io.BytesIO() as data:
        Image.new("RGB", size).save(data, format=fmt)
        return "data:image/" + fmt.lower() + ";base64," + base64.b64encode(data.getvalue()).decode()


class VisionTests(unittest.TestCase):
    def test_normalization_and_prompt(self):
        answer = '```json\n[{"bbox_2d":[20,110,601,980],"label":"carton"}]\n```'
        with patch.object(vision, "_generate", return_value=(answer, "Test GPU")) as generate:
            result = vision.detect(_frame(), "Busca la caja marrón.")
        self.assertEqual(generate.call_args.args[1], "Busca la caja marrón.")
        self.assertTrue(result["found"])
        self.assertEqual(result["center"], [0.3105, 0.545])
        self.assertEqual(result["bbox"], [0.02, 0.11, 0.601, 0.98])
        self.assertEqual(result["model"], vision.MODEL)
        self.assertEqual(result["gpu"], "Test GPU")
        self.assertIsInstance(result["elapsedMs"], int)

    def test_missing_carton_has_no_coordinates(self):
        with patch.object(vision, "_generate", return_value=("[]", "Test GPU")):
            result = vision.detect(_frame("JPEG"), "Look for a carton.")
        self.assertFalse(result["found"])
        self.assertNotIn("bbox", result)
        self.assertNotIn("center", result)

    def test_reject_ambiguous_malformed_or_out_of_range(self):
        good = '{"bbox_2d":[0,0,500,700],"label":"carton"}'
        for result in ("", "{}", "null", "[] trailing data", f"[{good},{good}]",
                       '[{"bbox_2d":[0,1,2,3],"label":"carton","label":"carton"}]',
                       '[{"bbox_2d":[1,2,3,4],"label":"pallet"}]',
                       '[{"bbox_2d":[1,2,3,4],"label":"carton","joints":[0,1]}]',
                       '[{"bbox_2d":[true,1,2,3],"label":"carton"}]',
                       '[{"bbox_2d":[0,1,2,1001],"label":"carton"}]',
                       '[{"bbox_2d":[0,500,200,500],"label":"carton"}]',
                       '[{"bbox_2d":[0.2,0.3,0.4,0.5],"label":"carton"}]'):
            with self.subTest(result=result), self.assertRaises(RuntimeError):
                vision._detection(result)

    def test_input_rejection_never_runs_model(self):
        with patch.object(vision, "_generate") as generate:
            for image in ("https://example.invalid/a.png", "file:///a.png", None,
                          "data:image/jpeg;base64,%%%", _frame("PNG", (10, 10)),
                          _frame("JPEG").replace("jpeg", "png")):
                with self.assertRaises(ValueError):
                    vision.detect(image, "Locate a carton.")
            for prompt in ("", " ", "a" * 801, None, "<|image_pad|>"):
                with self.assertRaises(ValueError):
                    vision.detect(_frame(), prompt)
            generate.assert_not_called()

    def test_missing_model_fails_closed(self):
        with tempfile.TemporaryDirectory() as root, patch.object(vision, "_DIR", Path(root)):
            vision._runtime.cache_clear()
            self.assertFalse(vision.status()["ok"])
            with self.assertRaises(RuntimeError):
                vision.detect(_frame(), "Locate a carton.")

    def test_no_fallback_on_inference_error(self):
        with patch.object(vision, "_generate", side_effect=RuntimeError("GPU error")):
            with self.assertRaisesRegex(RuntimeError, "GPU error"):
                vision.detect(_frame(), "Locate a carton.")

    def test_only_local_safetensors_on_cuda(self):
        torch, processor_cls, model_cls = Mock(), Mock(), Mock()
        with patch.object(vision, "_runtime", return_value=(torch, processor_cls, model_cls)):
            vision._load.__wrapped__()
        for cls in processor_cls, model_cls:
            call = cls.from_pretrained.call_args
            self.assertEqual(call.args[0], vision._DIR)
            self.assertIs(call.kwargs["local_files_only"], True)
            self.assertIs(call.kwargs["trust_remote_code"], False)
        self.assertIs(model_cls.from_pretrained.call_args.kwargs["use_safetensors"], True)
        model_cls.from_pretrained.return_value.eval.return_value.to.assert_called_once_with("cuda:0")
