"""Create a plan. Running it twice with the same key returns the same plan."""

import os
import sys

from orbit_client import OrbitClient, OrbitError

api_key = os.environ.get("ORBIT_API_KEY")
if not api_key:
    sys.exit("Set ORBIT_API_KEY to a key such as orb_test_...")

client = OrbitClient(api_key, os.environ.get("ORBIT_API_URL", "http://localhost:3001"))
try:
    plan = client.create_plan("Pro Monthly", 290_000_000, 2_592_000, idempotency_key="create-pro-monthly")
except OrbitError as error:
    sys.exit(f"The API refused the request. {error}")
except OSError as error:
    sys.exit(f"Could not reach the API: {error}")
print(f"Plan {plan['id']}: {plan['name']}")
