import http.server
import json
import os
import tempfile
import threading
import unittest
from pathlib import Path

from niubigeo import NiubiGEOClient, NiubiGEOError
from niubigeo.cli import main as cli_main


class _MockGatewayHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, format, *args):  # noqa: A002
        return

    def _send_json(self, payload, status=200):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):  # noqa: N802
        if self.headers.get("Authorization") != "Bearer ngk_live_test":
            self._send_json({"error": {"code": "unauthorized", "message": "Invalid key"}}, status=401)
            return
        if self.path == "/v1/me":
            self._send_json({"credits": {"available": 420, "used": 80}, "plan": "payg"})
        elif self.path == "/v1/usage":
            self._send_json({"credits_used": 80})
        elif self.path.startswith("/v1/leads/orders/lf_1/export"):
            payload = b"id,company\n1,Acme\n"
            self.send_response(200)
            self.send_header("Content-Type", "text/csv")
            self.send_header("Content-Disposition", 'attachment; filename="leads.csv"')
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        elif self.path.startswith("/v1/leads/pool"):
            self._send_json({"total_unlocked": 1, "leads": [{"id": 101, "company_name": "Acme"}]})
        elif self.path == "/v1/agent/runs/ag_1/events":
            sse = (
                "event: step_started\n"
                "id: 1\n"
                'data: {"step": 1, "tool": "profile"}\n\n'
                "event: completed\n"
                "id: 2\n"
                'data: {"status": "completed", "summary": "Done"}\n\n'
            ).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Content-Length", str(len(sse)))
            self.end_headers()
            self.wfile.write(sse)
        else:
            self._send_json({"error": {"code": "not_found", "message": "Not found"}}, status=404)

    def do_POST(self):  # noqa: N802
        if self.headers.get("Authorization") != "Bearer ngk_live_test":
            self._send_json({"error": {"code": "unauthorized", "message": "Invalid key"}}, status=401)
            return
        length = int(self.headers.get("Content-Length", "0"))
        _ = self.rfile.read(length)
        if not self.headers.get("Idempotency-Key"):
            self._send_json({"error": {"code": "missing_idempotency", "message": "Missing key"}}, status=400)
            return
        if self.path == "/v1/leads/discover":
            self._send_json({"order_id": "lf_1", "status": "PREVIEW", "matched_pool_estimate": 42})
        elif self.path == "/v1/leads/orders/lf_1/unlock":
            self._send_json({"order_id": "lf_1", "status": "SETTLED", "valid_delivered_count": 10})
        elif self.path == "/v1/agent/runs":
            self._send_json({"agent_run_id": "ag_1", "status": "running"})
        else:
            self._send_json({"ok": True})


class TestNiubiGEOPythonPackage(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _MockGatewayHandler)
        cls.port = cls.server.server_address[1]
        cls.base_url = f"http://127.0.0.1:{cls.port}"
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def test_sdk_leads_export_and_sse(self):
        client = NiubiGEOClient("ngk_live_test", base_url=self.base_url)
        me = client.get_me()
        self.assertEqual(me["credits"]["available"], 420)

        preview = client.discover_leads("posthog.com")
        self.assertEqual(preview["order_id"], "lf_1")

        settled = client.unlock_lead_order("lf_1", tier="standard", requested_count=10)
        self.assertEqual(settled["valid_delivered_count"], 10)

        data, filename = client.export_lead_order("lf_1", fmt="csv")
        self.assertEqual(filename, "leads.csv")
        self.assertIn(b"Acme", data)

        run = client.create_agent_run("Audit posthog.com", max_credits=20)
        events = list(client.stream_agent_events(run["agent_run_id"]))
        self.assertEqual(len(events), 2)
        self.assertEqual(events[0]["event"], "step_started")
        self.assertEqual(events[1]["data"]["status"], "completed")

    def test_error_handling(self):
        bad = NiubiGEOClient("ngk_live_wrong", base_url=self.base_url)
        with self.assertRaises(NiubiGEOError) as ctx:
            bad.get_me()
        self.assertEqual(ctx.exception.status, 401)

    def test_cli_auth_and_leads(self):
        with tempfile.TemporaryDirectory() as tmp:
            os.environ["NIUBIGEO_CONFIG_PATH"] = str(Path(tmp) / "config.json")
            out_csv = str(Path(tmp) / "exported.csv")
            try:
                self.assertEqual(cli_main(["auth", "set", "ngk_live_test", "--api-url", self.base_url, "--json"]), 0)
                self.assertEqual(cli_main(["usage", "--json"]), 0)
                self.assertEqual(cli_main(["leads", "find", "posthog.com", "--json"]), 0)
                self.assertEqual(cli_main(["leads", "unlock", "lf_1", "--count", "10", "--out", out_csv, "--json"]), 0)
                self.assertTrue(Path(out_csv).exists())
                self.assertEqual(cli_main(["leads", "pool", "--json"]), 0)
                self.assertEqual(cli_main(["agent", "Audit posthog.com", "--json"]), 0)
            finally:
                os.environ.pop("NIUBIGEO_CONFIG_PATH", None)


if __name__ == "__main__":
    unittest.main()
