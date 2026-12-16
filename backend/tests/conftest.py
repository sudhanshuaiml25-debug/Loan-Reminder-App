"""Test client setup.

By default the API runs in-process against an in-memory MongoDB (mongomock), so the
suite needs no running server or database:

    pytest

To test a real, running deployment instead, set API_BASE_URL:

    API_BASE_URL=http://localhost:8001 pytest
"""
import os
import sys
from pathlib import Path

import requests

BASE_URL = os.environ.get("API_BASE_URL", "").rstrip("/")


class _LiveClient:
    """Minimal requests-based client with the same call style as Starlette's TestClient."""

    def request(self, method, url, **kwargs):
        return requests.request(method, f"{BASE_URL}{url}", timeout=15, **kwargs)

    def get(self, url, **kw): return self.request("GET", url, **kw)
    def post(self, url, **kw): return self.request("POST", url, **kw)
    def delete(self, url, **kw): return self.request("DELETE", url, **kw)


def _in_process_client():
    os.environ.setdefault("MONGO_URL", "mongodb://localhost:27017")
    os.environ.setdefault("DB_NAME", "loan_reminder_test")
    os.environ.setdefault("JWT_SECRET", "test-secret")
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

    import motor.motor_asyncio
    from mongomock_motor import AsyncMongoMockClient

    motor.motor_asyncio.AsyncIOMotorClient = AsyncMongoMockClient  # swap in the in-memory DB before import
    from fastapi.testclient import TestClient

    import server

    return TestClient(server.app)


http = _LiveClient() if BASE_URL else _in_process_client()
