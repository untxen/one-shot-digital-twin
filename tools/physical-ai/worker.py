"""GPU worker. Only the local Digital Twin process owns its stdin and stdout."""
import json
import os
import sys
import time
import traceback

os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")


def offline(event, args):
    # All worker traffic uses anonymous pipes. Refuse Python network requests
    # even if a future model loader tries to retrieve a missing file.
    if event in ("socket.connect", "socket.getaddrinfo", "socket.sendto"):
        raise PermissionError("R03 GPU inference is offline")


def handle(op, data):
    if op == "vision":
        from vision import describe, detect
        if not isinstance(data, dict) or set(data) not in ({"image", "prompt"}, {"image", "prompt", "task"}):
            raise ValueError("Invalid vision request")
        if "task" in data:
            if data["task"] != "describe":
                raise ValueError("Invalid vision task")
            return describe(data["image"], data["prompt"])
        return detect(data["image"], data["prompt"])
    if op == "plan":
        from robot import plan
        return plan(data)
    if op == "replan":
        from robot.replan import replan
        return replan(data)
    if op == "status":
        try:
            from vision import status
            vision = status()
        except Exception as exc:
            vision = {"ok": False, "error": str(exc)}
        try:
            from robot import probe
            planning = probe()
        except Exception as exc:
            planning = {"available": False, "error": str(exc)}
        return {"vision": vision, "planning": planning}
    raise ValueError("Invalid R03 request")


if __name__ == "__main__":
    sys.addaudithook(offline)
    # Native libraries also log to fd 1. Reserve a private stream for replies.
    output = os.fdopen(os.dup(1), "w", encoding="utf-8")
    os.dup2(2, 1)
    sys.stdout = sys.stderr
    for line in sys.stdin:
        started = time.monotonic()
        try:
            req = json.loads(line)
            data = handle(req["operation"], req.get("data") or {})
            reply = json.dumps({"ok": True, "data": data,
                                "ms": round((time.monotonic()-started)*1000)}, allow_nan=False)
        except Exception as exc:
            traceback.print_exc(file=sys.stderr)
            reply = json.dumps({"ok": False, "error": str(exc)[:480] or type(exc).__name__})
        print(reply, file=output, flush=True)
