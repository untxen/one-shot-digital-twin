"""Analyze camera frames and ground cartons with local NVIDIA Cosmos Reason2 on CUDA."""
from __future__ import annotations

import base64
import binascii
import io
import json
import os
import re
import time
from functools import lru_cache
from pathlib import Path

# These switches must precede the first transformers / huggingface_hub import.
os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")
MODEL = "Cosmos-Reason2-2B"
_DIR = Path(__file__).resolve().parents[3] / ".r03" / "models" / MODEL
_WEIGHTS_BYTES = 4_877_470_304
_FILES = ("config.json", "generation_config.json", "chat_template.json", "preprocessor_config.json",
          "video_preprocessor_config.json", "tokenizer.json", "tokenizer_config.json",
          "vocab.json", "merges.txt", "model.safetensors")


@lru_cache(maxsize=1)
def _runtime():
    if not all((_DIR / name).is_file() for name in _FILES):
        raise RuntimeError("Cosmos files missing. Run vision/download.ps1.")
    if (_DIR / "model.safetensors").stat().st_size != _WEIGHTS_BYTES:
        raise RuntimeError("Incomplete Cosmos weights. Check vision/download.ps1.")
    import torch
    from transformers import AutoProcessor, Qwen3VLForConditionalGeneration
    if not torch.cuda.is_available() or not torch.cuda.is_bf16_supported():
        raise RuntimeError("Cosmos requires a local CUDA GPU with BF16 support.")
    return torch, AutoProcessor, Qwen3VLForConditionalGeneration


def status() -> dict:
    """Check installation and GPU. Loading the weights is deferred until the first frame."""
    info = {"model": MODEL, "backend": "PyTorch CUDA", "loaded": bool(_load.cache_info().currsize)}
    try:
        torch, _, _ = _runtime()
        return {**info, "ok": True, "gpu": torch.cuda.get_device_name(0)}
    except Exception as exc:
        return {**info, "ok": False, "error": str(exc)[:320]}


@lru_cache(maxsize=1)
def _load():
    torch, processor_cls, model_cls = _runtime()
    processor = processor_cls.from_pretrained(
        _DIR, local_files_only=True, trust_remote_code=False, use_fast=True
    )
    model = model_cls.from_pretrained(
        _DIR, local_files_only=True, trust_remote_code=False, use_safetensors=True,
        dtype=torch.bfloat16, attn_implementation="sdpa"
    ).eval().to("cuda:0")
    return torch, processor, model


def _frame(image: str):
    if not isinstance(image, str) or len(image) > 8 * 1024 * 1024:
        raise ValueError("Expected a camera data URL up to 8 MiB.")
    prefix, _, encoded = image.partition(",")
    formats = {"data:image/png;base64": "PNG", "data:image/jpeg;base64": "JPEG"}
    if prefix not in formats:
        raise ValueError("Only inline PNG and JPEG camera captures are supported.")
    from PIL import Image
    try:
        raw = base64.b64decode(encoded, validate=True)
        with Image.open(io.BytesIO(raw), formats=[formats[prefix]]) as src:
            w, h = src.size
            if not (32 <= w <= 2048 and 32 <= h <= 2048 and w * h <= 2_500_000):
                raise ValueError("Camera frame out of bounds.")
            if getattr(src, "n_frames", 1) != 1:
                raise ValueError("Expected a single frame.")
            return src.convert("RGB")
    except (ValueError, binascii.Error, OSError, Image.DecompressionBombError) as exc:
        raise ValueError("Expected a single PNG or JPEG frame of 32–2048 px per axis, up to 2.5 MP.") from exc


def _unique_fields(pairs: list) -> dict:
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise RuntimeError("Duplicate Cosmos detection fields.")
    return obj


def _detection(content: str) -> dict:
    """Parse only the requested JSON or one fenced block. Never infer units or clamp values."""
    if not isinstance(content, str) or len(content) > 1024:
        raise RuntimeError("Invalid Cosmos detection.")
    fenced = re.fullmatch(r"\s*```(?:json)?\s*(.*?)\s*```\s*", content, re.DOTALL | re.IGNORECASE)
    try:
        boxes = json.loads(fenced[1] if fenced else content, object_pairs_hook=_unique_fields)
    except (ValueError, RecursionError) as exc:
        raise RuntimeError("Cosmos did not return valid detection JSON.") from exc
    if boxes == []:
        return {"found": False}
    if not isinstance(boxes, list) or len(boxes) != 1 or not isinstance(boxes[0], dict):
        raise RuntimeError("Expected one unambiguous carton.")
    item = boxes[0]
    if set(item) != {"bbox_2d", "label"} or item["label"] != "carton":
        raise RuntimeError("Unexpected target type in Cosmos detection.")
    box = item["bbox_2d"]
    if (not isinstance(box, list) or len(box) != 4
            or any(type(v) is not int or not 0 <= v <= 1000 for v in box)):
        raise RuntimeError("Expected normalized integer box coordinates in 0..1000.")
    x1, y1, x2, y2 = box
    if x1 >= x2 or y1 >= y2:
        raise RuntimeError("Degenerate Cosmos bounding box.")
    return {"found": True, "label": item["label"], "bbox": [v / 1000 for v in box],
            "center": [(x1 + x2) / 2000, (y1 + y2) / 2000]}


def _generate(frame, prompt: str, *, free_text: bool = False) -> tuple[str, str]:
    torch, processor, model = _load()
    if free_text:
        question = ("Answer briefly based on the visible image. Use the language requested, "
                    "or the language of the question if none is specified. Give only the answer.\n"
                    + prompt.strip())
    else:
        # Keep the query short. The bbox_2d task uses Cosmos's native 0..1000 grid.
        question = prompt.strip() + ' Return a JSON array with bbox_2d and label "carton". Return [] if missing.'
    # Pass a PIL image directly. No URL, file path, template, or model supplied by the UI.
    messages = [{"role": "user", "content": [{"type": "image"}, {"type": "text", "text": question}]}]
    text = processor.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    with torch.inference_mode():
        inputs = processor(text=[text], images=[frame], return_tensors="pt").to("cuda:0")
        generated = model.generate(
            **inputs, do_sample=False, temperature=None, top_p=None, top_k=None,
            max_new_tokens=512 if free_text else 128
        )
        tokens = generated[0, inputs["input_ids"].shape[1]:]
        eos = model.generation_config.eos_token_id
        if isinstance(eos, int):
            eos = [eos]
        if not tokens.numel() or not eos or tokens[-1].item() not in eos:
            raise RuntimeError("Incomplete Cosmos answer.")
        return processor.decode(tokens, skip_special_tokens=True), torch.cuda.get_device_name(0)


def _analyze(image: str, prompt: str, *, free_text: bool) -> dict:
    if (not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 800
            or "<|" in prompt or "|>" in prompt):
        raise ValueError("Expected 1–800 characters of plain text for the vision instruction.")
    started = time.monotonic()
    with _frame(image) as frame:
        content, gpu = _generate(frame, prompt, free_text=free_text)
    if free_text:
        content = re.sub(r"<think>.*?</think>", "", content, flags=re.DOTALL | re.IGNORECASE)
        if not content.strip() or re.search(r"</?think>", content, re.IGNORECASE):
            raise RuntimeError("Missing or incomplete Cosmos description.")
    detection = {} if free_text else _detection(content)
    return {**detection, "model": MODEL, "gpu": gpu, "response": content.strip(),
            "elapsedMs": round((time.monotonic() - started) * 1000)}


def detect(image: str, prompt: str) -> dict:
    """Ground a carton in an RGB frame. All output coordinates are in [0,1]."""
    return _analyze(image, prompt, free_text=False)


def describe(image: str, prompt: str) -> dict:
    """Answer an image question without interpreting the answer as a robot target."""
    return _analyze(image, prompt, free_text=True)
