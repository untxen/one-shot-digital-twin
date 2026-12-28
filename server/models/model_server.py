"""Single-model HTTP adapter for Easy Twin. All model selection is local."""
import argparse
import ast
from concurrent.futures import Future, TimeoutError as FutureTimeout
import hmac
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import operator
import os
from pathlib import Path
import queue
import re
import tempfile
import time
from urllib.parse import urlsplit
import zipfile


ORIGINS = {"http://127.0.0.1:4173", "http://127.0.0.1:4176"}
MAX_BODY = 16384


def field(name, role, unit="", kind="Real", description=""):
    return dict(name=name, causality=role, unit=unit, type=kind, description=description)


def number(x):
    if type(x) not in (int, float) or not abs(x) <= 1e100:
        raise ValueError("Se requiere un número finito de magnitud hasta 1e100.")
    return float(x)


class Tank:
    """Analytic response to a piecewise constant inlet. No FMI binary needed."""
    name = "Depósito de prueba · 62 L"
    version = ""
    step = 0.02
    fields = [
        field("nivel", "output", "%", description="Nivel de llenado"),
        field("caudal", "input", "L/s", description="Una consigna sustituye al ciclo automático"),
        field("volumen", "output", "L"),
        field("vaciado", "output", "L/s"),
        field("alarma", "output", kind="Boolean", description="Nivel superior al 80 %"),
        field("capacidad", "parameter", "L"),
    ]

    def __init__(self):
        self.volume = 6.0
        self.feed = 5.5
        self.manual = False

    def set(self, values):
        if not 0 <= values["caudal"] <= 10:
            raise ValueError("Usa un caudal de 0 a 10 L/s.")
        self.feed = values["caudal"]
        self.manual = True

    def advance(self, t):
        if not self.manual:
            self.feed = 5.5 if t % 40 < 20 else 0.5
        equilibrium = self.feed / 0.08
        self.volume = min(62, equilibrium + (self.volume - equilibrium) * math.exp(-0.08 * self.step))

    def read(self):
        level = 100 * self.volume / 62
        return dict(nivel=level, caudal=self.feed, volumen=self.volume,
                    vaciado=0.08 * self.volume, alarma=level > 80, capacidad=62)


# Parse only numbers, variable names, arithmetic and the eight Easy Twin functions.
# Build numeric closures, never run source from the FMU or the network.
OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul,
       ast.Div: operator.truediv, ast.Pow: math.pow}
FUN = {"sin": math.sin, "cos": math.cos, "exp": math.exp, "abs": abs,
       "sqrt": math.sqrt, "min": min, "max": max, "pow": math.pow}


def expression(text, names):
    refs = set()

    def parse(node):
        if isinstance(node, ast.Constant):
            c = number(node.value)
            return lambda v: c
        if isinstance(node, ast.Name) and node.id in names:
            refs.add(node.id)
            return lambda v: v[node.id]
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
            a = parse(node.operand)
            return a if isinstance(node.op, ast.UAdd) else lambda v: -a(v)
        if isinstance(node, ast.BinOp) and type(node.op) in OPS:
            f = OPS[type(node.op)]
            a, b = parse(node.left), parse(node.right)
            return lambda v: f(a(v), b(v))
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and not node.keywords:
            fn = FUN.get(node.func.id)
            if fn and len(node.args) == (2 if fn in (min, max, math.pow) else 1):
                args = [parse(arg) for arg in node.args]
                return lambda v: fn(*(arg(v) for arg in args))
        raise ValueError("Expresión de modelo no admitida.")

    if len(text) > 384 or not re.fullmatch(r"[a-zA-Z0-9_+*/^(),.\s-]+", text) or "**" in text:
        raise ValueError("Expresión fuera del repertorio de Easy Twin.")
    tree = ast.parse(text.strip().replace("^", "**"))
    if len(tree.body) != 1 or not isinstance(tree.body[0], ast.Expr):
        raise ValueError("Se esperaba una expresión aritmética.")
    return parse(tree.body[0].value), refs


class Equations:
    """Run editable model data without loading or compiling native code."""
    def __init__(self, path):
        path = Path(path)
        if path.suffix.lower() == ".fmu":
            with zipfile.ZipFile(path) as archive:
                try:
                    with archive.open("resources/easytwin.json") as entry:
                        raw = entry.read(131073)
                except KeyError:
                    raise ValueError("La FMU carece de ecuaciones editables de Easy Twin.") from None
            self.version = "2.0"
        else:
            with path.open("rb") as entry:
                raw = entry.read(131073)
            self.version = ""
        if len(raw) > 131072:
            raise ValueError("Modelo de más de 128 KiB.")
        data = json.loads(raw)
        rows = data["variables"]
        self.step, self.name = number(data["step"]), data["name"]
        if data["version"] != 1 or not 1 <= len(rows) <= 48 or not .0001 <= self.step <= 1:
            raise ValueError("Formato o paso del modelo no compatible.")
        self.fields, self.values, self.derivatives, self.outputs = [], {}, {}, {}
        self.t = 0.0
        for row in rows:
            key, role = row["name"], row["role"]
            if (not re.fullmatch(r"[A-Za-z_]\w{0,47}", key, re.ASCII) or key in self.values
                    or key in FUN or key in ("t", "pi") or role not in ("state", "output", "parameter", "input")):
                raise ValueError("Variable no válida o repetida.")
            self.fields.append(field(key, "output" if role == "state" else role, row.get("unit", "")))
            self.values[key] = number(row.get("start", 0))
        pending = {}
        for row in rows:
            if row["role"] in ("state", "output"):
                fun, refs = expression(row["expr"], set(self.values) | {"pi", "t"})
                if row["role"] == "state":
                    self.derivatives[row["name"]] = fun
                else:
                    pending[row["name"]] = (fun, refs)
        while pending:
            key = next((k for k, (_, refs) in pending.items() if not refs.intersection(pending)), None)
            if key is None:
                raise ValueError("Dependencia circular entre salidas.")
            self.outputs[key] = pending.pop(key)[0]
        self.set({})

    def evaluate(self, state, t):
        values = {**state, "pi": math.pi, "t": t}
        for key, fun in self.outputs.items():
            values[key] = number(fun(values))
        return values

    def set(self, inputs):
        values = self.evaluate({**self.values, **inputs}, self.t)
        self.values = {k: values[k] for k in self.values}

    def advance(self, t):
        h = self.step
        state = self.values.copy()
        slopes = []
        for factor in (0, 0.5, 0.5, 1):
            if factor:
                for k, d in slopes[-1].items():
                    state[k] = self.values[k] + h * factor * d
            v = self.evaluate(state, t + h * factor)
            slopes.append({k: number(f(v)) for k, f in self.derivatives.items()})
        a, b, c, d = slopes
        self.t = t + h
        self.set({k: number(self.values[k] + h * (a[k] + 2*b[k] + 2*c[k] + d[k]) / 6) for k in a})

    def read(self):
        return self.values.copy()


class NativeFMU:
    """One trusted FMI 2 Co-Simulation instance. Configured locally and never hot-swapped."""
    def __init__(self, path, step=None):
        import fmpy
        from fmpy.fmi2 import FMU2Slave

        path = str(Path(path).resolve(strict=True))
        md = fmpy.read_model_description(path)
        if md.fmiVersion != "2.0" or not md.coSimulation:
            raise ValueError("Se requiere una FMU FMI 2.0 Co-Simulation.")
        if fmpy.platform not in fmpy.supported_platforms(path):
            raise ValueError("La FMU no incluye binario para " + fmpy.platform + ".")
        self.name, self.version = md.modelName, md.fmiVersion
        self.step = number(step if step is not None else float(getattr(md.defaultExperiment, "stepSize", None) or .02))
        if not .0001 <= self.step <= 1:
            raise ValueError("Paso de comunicación fuera del intervalo de 0,0001 a 1 s.")
        self.fields, self.groups = [], {}
        for v in md.modelVariables:
            if v.causality not in ("input", "output", "parameter") or v.type not in ("Real", "Boolean", "Integer"):
                continue
            self.fields.append(field(v.name, v.causality, v.unit or "", v.type, v.description or ""))
            self.groups.setdefault(v.type, {})[v.name] = v.valueReference
        if not self.fields:
            raise ValueError("No hay variables numéricas compatibles.")
        self.folder = tempfile.TemporaryDirectory()
        self.fmu = None
        try:
            fmpy.extract(path, unzipdir=self.folder.name)
            self.fmu = FMU2Slave(guid=md.guid, unzipDirectory=self.folder.name,
                                 modelIdentifier=md.coSimulation.modelIdentifier, instanceName="EasyTwin")
            self.fmu.instantiate()
            self.fmu.setupExperiment(startTime=0)
            self.fmu.enterInitializationMode()
            self.fmu.exitInitializationMode()
        except Exception:
            self.close()
            raise

    def set(self, values):
        for kind, group in self.groups.items():
            keys = [k for k in values if k in group]
            if keys:
                getattr(self.fmu, "set" + kind)([group[k] for k in keys], [values[k] for k in keys])

    def advance(self, t):
        self.fmu.doStep(currentCommunicationPoint=t, communicationStepSize=self.step)

    def read(self):
        result = {}
        for kind, group in self.groups.items():
            data = getattr(self.fmu, "get" + kind)(list(group.values()))
            result.update(zip(group, map(bool, data) if kind == "Boolean" else data))
        return result

    def close(self):
        try:
            if self.fmu and self.fmu.component:
                try:
                    self.fmu.terminate()
                finally:
                    self.fmu.freeInstance()
        finally:
            self.folder.cleanup()


def encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()


class ModelServer(ThreadingHTTPServer):
    """Network threads read immutable snapshots. Only the simulation thread drives the model."""
    def __init__(self, model, port=4197, origins=ORIGINS, token="", writable=False):
        self.model, self.origins = model, set(origins)
        if not 1 <= len(model.fields) <= 5000 or any(
                not isinstance(name, str) or name.strip() != name or not re.fullmatch(r"[^\x00-\x1f\x7f]{1,512}", name)
                for name in [model.name, *(f["name"] for f in model.fields)]):
            raise ValueError("Modelo incompatible con el explorador de Señales.")
        self.auth = ("Bearer " + token).encode() if token else b""
        self.inputs = {f["name"]: f["type"] for f in model.fields if f["causality"] == "input"}
        self.writable = bool(writable and self.inputs)
        self.metadata = encode(dict(name=model.name, fmiVersion=model.version,
                                    variables=model.fields, writable=self.writable))
        if len(self.metadata) > 2 * 1024**2:
            raise ValueError("Los metadatos de /model superan los 2 MiB.")
        self.pending = queue.Queue(maxsize=8)
        self.steps = 0
        self.failed = False
        self.publish()
        super().__init__(("127.0.0.1", port), Handler)

    def publish(self):
        snapshot = encode(dict(time=self.steps * self.model.step, values=self.model.read()))
        if len(snapshot) > 2 * 1024**2:
            raise ValueError("La muestra de /values supera los 2 MiB.")
        self.snapshot = snapshot

    def validate(self, obj):
        if not isinstance(obj, dict) or set(obj) != {"values"}:
            raise ValueError
        values = obj["values"]
        if not isinstance(values, dict) or not values:
            raise ValueError
        for key, x in values.items():
            kind = self.inputs.get(key)
            if kind == "Real":
                number(x)
            elif kind == "Integer" and type(x) is int and -(2**31) <= x < 2**31:
                continue
            elif kind != "Boolean" or type(x) is not bool:
                raise ValueError
        return values

    def serve_forever(self, poll_interval=.01):
        self.start = time.monotonic()
        super().serve_forever(poll_interval)

    def service_actions(self):
        if self.failed:
            return
        task = None
        try:
            # Keep fixed communication steps. Don't skip physics when a request arrives late.
            due = int((time.monotonic() - self.start) / self.model.step) - self.steps
            if due > 0:
                for _ in range(min(due, 1000)):
                    self.model.advance(self.steps * self.model.step)
                    self.steps += 1
                self.publish()
            try:
                values, task = self.pending.get_nowait()
            except queue.Empty:
                return
            if not task.set_running_or_notify_cancel():
                return
            try:
                self.model.set(values)
            except (ArithmeticError, ValueError):
                if isinstance(self.model, NativeFMU):
                    raise
                task.set_result(None)
                return
            self.publish()
            task.set_result(self.snapshot)
        except Exception as exc:
            self.failed = True
            print("Modelo detenido por un error de simulación.", type(exc).__name__, flush=True)
            if task and not task.done():
                task.set_result(None)


class Handler(BaseHTTPRequestHandler):
    timeout = 4

    def log_message(self, *args):
        pass

    def respond(self, status, data=b""):
        self.send_response(status)
        origin = self.headers.get("Origin")
        if origin in self.server.origins:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if data:
            self.wfile.write(data)

    def error(self, code, text):
        self.respond(code, encode({"error": text}))

    def dispatch(self):
        s = self.server
        if self.headers.get("Host") not in {f"127.0.0.1:{s.server_port}", f"localhost:{s.server_port}"}:
            return self.error(403, "Host no permitido.")
        if "Origin" in self.headers and self.headers["Origin"] not in s.origins:
            return self.error(403, "Origen no permitido.")
        if self.path not in ("/model", "/values", "/inputs"):
            return self.error(404, "Ruta desconocida.")
        if self.command == "OPTIONS":
            return self.respond(204)
        if s.auth and not hmac.compare_digest(self.headers.get("Authorization", "").encode(), s.auth):
            return self.error(401, "Falta el token o no coincide.")
        if s.failed:
            return self.error(503, "Modelo detenido. Consulta el proceso del servidor.")
        if self.command == "GET" and self.path != "/inputs":
            return self.respond(200, s.metadata if self.path == "/model" else s.snapshot)
        if self.command != "POST" or self.path != "/inputs" or not s.writable:
            return self.error(405, "Operación no disponible.")
        if self.headers.get_content_type() != "application/json":
            return self.error(415, "Envía un objeto JSON.")
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= MAX_BODY or "Transfer-Encoding" in self.headers:
                return self.error(413, "Tamaño no admitido.")
            values = s.validate(json.loads(self.rfile.read(n).decode()))
        except (ValueError, RecursionError, OverflowError):
            return self.error(400, "Revisa las entradas, sus tipos y sus valores.")
        task = Future()
        try:
            s.pending.put_nowait((values, task))
            result = task.result(timeout=3)
        except (FutureTimeout, queue.Full):
            task.cancel()
            return self.error(503, "El simulador no responde a tiempo. Comprueba el valor antes de reintentar.")
        if s.failed:
            return self.error(503, "Error del simulador. Verifica el proceso del servidor.")
        if result is None:
            return self.error(422, "Valor de entrada fuera del dominio del modelo.")
        self.respond(200, result)

    do_GET = do_OPTIONS = do_POST = dispatch


def main():
    p = argparse.ArgumentParser(description="Adaptador de un modelo local para Señales de Easy Twin.")
    source = p.add_mutually_exclusive_group()
    source.add_argument("--model", type=Path, help="Modelo JSON o FMU editable de Easy Twin.")
    source.add_argument("--trusted-fmu", type=Path, help="Ejecutar una FMU binaria de confianza FMI 2.0 CS con FMPy.")
    p.add_argument("--step", type=float, help="Paso en segundos de la FMU binaria.")
    p.add_argument("--allow-inputs", action="store_true", help="Habilitar la escritura de entradas de simulación.")
    p.add_argument("--port", type=int, default=4197)
    p.add_argument("--origin", action="append", help="Origen permitido del editor. Repetible. Reemplaza la lista local.")
    args = p.parse_args()
    token = os.environ.get("EASY_TWIN_MODEL_TOKEN", "")
    if token and not re.fullmatch(r"[a-zA-Z0-9._~+/-]{1,4096}={0,2}", token):
        p.error("Usa un token Bearer compatible sin el prefijo ni espacios.")
    if args.step is not None and not args.trusted_fmu:
        p.error("--step requiere --trusted-fmu.")
    for origin in args.origin or []:
        url = urlsplit(origin)
        local = url.hostname in ("localhost", "127.0.0.1")
        if (not url.hostname or url.username or origin != f"{url.scheme}://{url.netloc}"
                or not (url.scheme == "https" or local and url.scheme == "http")):
            p.error("Indica un origen HTTPS exacto o un origen HTTP local, sin ruta ni barra final.")
        if not local and not token:
            p.error("Define EASY_TWIN_MODEL_TOKEN para un origen externo.")
    model = None
    try:
        if args.trusted_fmu:
            model = NativeFMU(args.trusted_fmu, args.step)
        elif args.model:
            model = Equations(args.model)
        else:
            model = Tank()
        with ModelServer(model, args.port, args.origin or ORIGINS, token, args.allow_inputs) as server:
            print(f"Easy Twin · http://127.0.0.1:{server.server_port} · {model.name}", flush=True)
            print("Entradas habilitadas" if server.writable else "Solo lectura", flush=True)
            server.serve_forever()
    except KeyboardInterrupt:
        pass
    except ImportError:
        p.error("Para utilizar --trusted-fmu instala FMPy con python -m pip install fmpy.")
    except Exception as exc:
        p.error(f"No se pudo iniciar el modelo. {exc}")
    finally:
        if isinstance(model, NativeFMU):
            model.close()


if __name__ == "__main__":
    main()
