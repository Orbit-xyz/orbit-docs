"""A small client for the Orbit Merchant API. Uses only the Python standard library."""

import json
import time
import urllib.error
import urllib.request

RETRYABLE = {409, 429, 500, 502, 503, 504}


class OrbitError(Exception):
    """The API answered with an error status."""

    def __init__(self, status, message):
        super().__init__(f"{status}: {message}")
        self.status = status
        self.message = message


class OrbitClient:
    def __init__(self, api_key, base_url="http://localhost:3001", timeout=30, max_attempts=4, sleep=time.sleep):
        self._api_key = api_key
        self._base_url = base_url.rstrip("/")
        self._timeout = timeout
        self._max_attempts = max_attempts
        self._sleep = sleep

    def create_plan(self, name, usdc_amount, interval_seconds, *, idempotency_key):
        """Create a USDC plan. `usdc_amount` is in raw units: 290000000 is 29 USDC."""
        body = {"name": name, "usdc_amount": usdc_amount, "interval_seconds": interval_seconds}
        return self.request("POST", "/plans", body, idempotency_key=idempotency_key)["plan"]

    def get_plan(self, plan_id):
        return self.request("GET", f"/plans/{plan_id}")

    def request(self, method, path, body=None, *, idempotency_key=None):
        """Send a request and return the decoded JSON.

        GET requests, and requests with an idempotency key, are retried after a network
        error or a temporary failure. The key makes that safe: the API runs the request once.
        """
        headers = {"Authorization": f"Bearer {self._api_key}", "Accept": "application/json"}
        data = None
        if body is not None:
            headers["Content-Type"] = "application/json"
            data = json.dumps(body).encode()
        if idempotency_key is not None:
            headers["Idempotency-Key"] = idempotency_key
        attempts = self._max_attempts if method == "GET" or idempotency_key else 1

        for attempt in range(1, attempts + 1):
            request = urllib.request.Request(self._base_url + path, data=data, headers=headers, method=method)
            wait = 2 ** (attempt - 1)
            try:
                with urllib.request.urlopen(request, timeout=self._timeout) as response:
                    return json.load(response)
            except urllib.error.HTTPError as error:
                with error:
                    text = error.read().decode(errors="replace")
                if error.code not in RETRYABLE or attempt == attempts:
                    raise OrbitError(error.code, _message(text)) from None
                retry_after = error.headers.get("Retry-After", "")
                if retry_after.isdigit():
                    wait = int(retry_after)
            except OSError:
                # URLError, timeouts and dropped connections.
                if attempt == attempts:
                    raise
            self._sleep(wait)


def _message(text):
    try:
        return json.loads(text)["error"]
    except (ValueError, KeyError, TypeError):
        return text[:200]
