import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer

from orbit_client import OrbitClient, OrbitError


class FakeApi(BaseHTTPRequestHandler):
    """Answers with the queued (status, headers, body) tuples and records each request."""

    def _handle(self):
        length = int(self.headers.get("Content-Length", 0))
        self.server.requests.append((self.command, self.path, dict(self.headers), self.rfile.read(length)))
        status, headers, body = self.server.answers.pop(0)
        if status is None:  # Drop the connection.
            self.close_connection = True
            return
        payload = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(status)
        for name, value in headers.items():
            self.send_header(name, value)
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    do_GET = do_POST = _handle

    def log_message(self, *args):
        pass


class OrbitClientTest(unittest.TestCase):
    def setUp(self):
        self.server = HTTPServer(("127.0.0.1", 0), FakeApi)
        self.server.requests, self.server.answers = [], []
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        self.waits = []
        self.client = OrbitClient(
            "orb_test_x", f"http://127.0.0.1:{self.server.server_port}/", sleep=self.waits.append
        )

    def create(self):
        return self.client.create_plan("Pro", 290000000, 2592000, idempotency_key="k1")

    def test_create_plan_sends_key_and_body(self):
        self.server.answers = [(201, {}, {"message": "ok", "plan": {"id": "p1"}})]
        self.assertEqual(self.create(), {"id": "p1"})
        method, path, headers, body = self.server.requests[0]
        self.assertEqual((method, path), ("POST", "/plans"))
        self.assertEqual(headers["Authorization"], "Bearer orb_test_x")
        self.assertEqual(headers["Idempotency-Key"], "k1")
        self.assertEqual(json.loads(body), {"name": "Pro", "usdc_amount": 290000000, "interval_seconds": 2592000})

    def test_retries_with_the_same_key(self):
        self.server.answers = [
            (None, {}, b""),
            (429, {"Retry-After": "7"}, {"error": "slow down"}),
            (503, {}, {"error": "down"}),
            (201, {}, {"plan": {"id": "p1"}}),
        ]
        self.assertEqual(self.create(), {"id": "p1"})
        self.assertEqual(self.waits, [1, 7, 4])
        self.assertEqual({headers["Idempotency-Key"] for _, _, headers, _ in self.server.requests}, {"k1"})

    def test_does_not_retry_a_rejected_request(self):
        self.server.answers = [(422, {}, {"error": "key already used"})]
        with self.assertRaises(OrbitError) as caught:
            self.create()
        self.assertEqual((caught.exception.status, caught.exception.message), (422, "key already used"))

    def test_does_not_retry_a_post_without_a_key(self):
        self.server.answers = [(500, {}, b"<html>")]
        with self.assertRaises(OrbitError) as caught:
            self.client.request("POST", "/plans", {})
        self.assertEqual(caught.exception.message, "<html>")
        self.assertEqual(len(self.server.requests), 1)

    def test_gives_up_after_the_last_attempt(self):
        self.server.answers = [(500, {}, {"error": "down"})] * 4
        with self.assertRaises(OrbitError):
            self.client.get_plan("p1")
        self.assertEqual(self.waits, [1, 2, 4])


if __name__ == "__main__":
    unittest.main()
