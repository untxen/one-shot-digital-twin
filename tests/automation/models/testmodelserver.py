"""Loopback HTTP, live updates and editable FMU tests. No equipment or account required."""
from contextlib import contextmanager
import http.client
import json
import math
import threading
import time
import unittest

import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[3] / 'server/models'))
import model_server


@contextmanager
def serve(model=None, **options):
    with model_server.ModelServer(model or model_server.Tank(), port=0, **options) as server:
        def request(path, method="GET", body=None, **headers):
            conn = http.client.HTTPConnection(*server.server_address, timeout=5)
            if body is not None:
                body = json.dumps(body).encode()
                headers.setdefault("Content-Type", "application/json")
            try:
                conn.request(method, path, body=body, headers=headers)
                reply = conn.getresponse()
                data = reply.read()
                return reply.status, json.loads(data) if data else None, reply.headers
            finally:
                conn.close()
        thread = threading.Thread(target=server.serve_forever)
        thread.start()
        try:
            yield request
        finally:
            server.shutdown()
            thread.join(3)


class TestServer(unittest.TestCase):
    def test_running_tank(self):
        with serve() as request:
            status, desc, headers = request("/model", Origin="http://127.0.0.1:4173")
            self.assertEqual(status, 200)
            self.assertEqual(headers["Access-Control-Allow-Origin"], "http://127.0.0.1:4173")
            self.assertEqual(headers["Cache-Control"], "no-store")
            self.assertFalse(desc["writable"])
            start = request("/values")[1]
            time.sleep(.09)
            end = request("/values")[1]
            self.assertGreater(end["time"], start["time"])
            self.assertGreater(end["values"]["nivel"], start["values"]["nivel"])
            self.assertIsInstance(end["values"]["alarma"], bool)
            self.assertEqual(set(end["values"]), {x["name"] for x in desc["variables"]})
            self.assertEqual(request("/inputs", "POST", {"values": {"caudal": 0}})[0], 405)

    def test_authorization_and_origin(self):
        with serve(token="demo", origins={"https://editor.example"}, writable=True) as request:
            origin = "https://editor.example"
            status, _, headers = request("/inputs", "OPTIONS", Origin=origin)
            self.assertEqual(status, 204)
            self.assertIn("Authorization", headers["Access-Control-Allow-Headers"])
            self.assertEqual(request("/model")[0], 401)
            self.assertEqual(request("/values", Authorization="Bearer other")[0], 401)
            self.assertEqual(request("/inputs", "POST", {"values": {"caudal": 0}})[0], 401)
            auth = {"Authorization": "Bearer demo"}
            self.assertEqual(request("/model", Origin=origin, **auth)[0], 200)
            self.assertEqual(request("/values", Origin="https://other.example", **auth)[0], 403)
            self.assertEqual(request("/values", Host="example.org", **auth)[0], 403)
            self.assertEqual(request("/model?file=custom.fmu", **auth)[0], 404)
            self.assertEqual(request("/model", "POST", {}, **auth)[0], 405)

    def test_input_validation(self):
        with serve(writable=True) as request:
            self.assertTrue(request("/model")[1]["writable"])
            bad = [{"nivel": 40}, {"caudal": True}, {"caudal": "1"}, {"caudal": math.inf},
                   {"caudal": 7, "capacidad": 3}, {}, ["caudal", 1]]
            for value in bad:
                self.assertEqual(request("/inputs", "POST", {"values": value})[0], 400)
            self.assertEqual(request("/inputs", "POST", {"values": {"caudal": -1}})[0], 422)
            self.assertEqual(request("/inputs", "POST", {"raw": "a" * 17000})[0], 413)
            self.assertEqual(request("/inputs", "POST", {}, **{"Content-Type": "text/plain"})[0], 415)
            self.assertEqual(request("/values")[1]["values"]["caudal"], 5.5)
            status, data, _ = request("/inputs", "POST", {"values": {"caudal": 0}})
            self.assertEqual(status, 200)
            self.assertEqual(data["values"]["caudal"], 0)
            time.sleep(.08)
            self.assertLess(request("/values")[1]["values"]["volumen"], data["values"]["volumen"])

    def test_fmu_and_json(self):
        tank = model_server.Equations("examples/Deposito.fmu")
        for i in range(500):
            tank.advance(i * tank.step)
        self.assertAlmostEqual(tank.read()["volumen"], 50 - 44 * math.exp(-.8), places=9)
        motor = model_server.Equations("examples/Motor.model.json")
        with serve(motor, writable=True) as request:
            self.assertEqual(request("/inputs", "POST", {"values": {"par": 0}})[0], 200)
            self.assertEqual(request("/values")[1]["values"]["potencia"], 0)
        with serve(model_server.Equations("examples/Deposito.fmu")) as request:
            self.assertEqual(request("/model")[1]["fmiVersion"], "2.0")

    def test_expression_repertoire(self):
        fn, refs = model_server.expression("cos(t)+x^2+2^3^2-min(2, 1)", {"t", "x"})
        self.assertEqual(refs, {"t", "x"})
        self.assertEqual(fn({"x": 3, "t": 0}), 521)
        for expr in ("unknown(1)", "max.__name__", "x[0]", "x * 2; 4", "1 // 2", "__import__(x)"):
            with self.assertRaises((ValueError, SyntaxError)):
                model_server.expression(expr, {"x"})


if __name__ == "__main__":
    unittest.main()
