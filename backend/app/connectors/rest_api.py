"""REST API connector using httpx for async HTTP requests."""

import json
import time
from typing import Any

import httpx

from app.connectors.base import BaseConnector


class RestAPIConnector(BaseConnector):
    """Fetches data from REST API endpoints."""

    def __init__(self, config: dict):
        self.url = config.get("api_url", "")
        self.method = config.get("api_method", "GET").upper()
        self.headers = self._parse_headers(config.get("api_headers", "{}"))
        self.body = config.get("api_body", "")
        self.auth_type = config.get("api_auth_type", "none")
        self.auth_value = config.get("api_auth_value", "")
        self._client = None

    @staticmethod
    def _parse_headers(headers_str: str) -> dict:
        if isinstance(headers_str, dict):
            return headers_str
        try:
            return json.loads(headers_str) if headers_str else {}
        except (json.JSONDecodeError, TypeError):
            return {}

    def _get_client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(timeout=30.0, follow_redirects=True)
        return self._client

    def _apply_auth(self, headers: dict) -> dict:
        headers = dict(headers)
        if self.auth_type == "bearer":
            headers["Authorization"] = f"Bearer {self.auth_value}"
        elif self.auth_type == "api_key":
            headers["X-API-Key"] = self.auth_value
        elif self.auth_type == "basic":
            import base64
            headers["Authorization"] = f"Basic {base64.b64encode(self.auth_value.encode()).decode()}"
        return headers

    async def test_connection(self) -> dict:
        start = time.time()
        try:
            client = self._get_client()
            headers = self._apply_auth(self.headers)
            response = await client.request(self.method, self.url, headers=headers)
            latency = (time.time() - start) * 1000
            return {
                "success": response.status_code < 400,
                "message": f"HTTP {response.status_code}",
                "latency_ms": round(latency, 2),
            }
        except Exception as e:
            latency = (time.time() - start) * 1000
            return {"success": False, "message": str(e), "latency_ms": round(latency, 2)}

    async def fetch_data(self, query_config: dict) -> dict[str, Any]:
        try:
            client = self._get_client()
            headers = self._apply_auth(self.headers)
            url = query_config.get("url", self.url)
            method = query_config.get("method", self.method)
            body = query_config.get("body", self.body)

            kwargs = {"headers": headers}
            if body and method in ("POST", "PUT", "PATCH"):
                try:
                    kwargs["json"] = json.loads(body) if isinstance(body, str) else body
                except json.JSONDecodeError:
                    kwargs["content"] = body

            start = time.time()
            response = await client.request(method, url, **kwargs)
            latency = (time.time() - start) * 1000

            data = response.json()

            # Extract JMESPath if specified
            jmespath_expr = query_config.get("jmespath")
            if jmespath_expr:
                try:
                    import jmespath as jp
                    data = jp.search(jmespath_expr, data)
                except ImportError:
                    pass

            # Normalize to table format
            if isinstance(data, list) and len(data) > 0 and isinstance(data[0], dict):
                columns = list(data[0].keys())
                rows = [[item.get(c) for c in columns] for item in data]
            elif isinstance(data, dict):
                columns = list(data.keys())
                rows = [[data[c] for c in columns]]
            else:
                columns = ["value"]
                rows = [[data]]

            return {
                "columns": columns,
                "rows": rows,
                "metadata": {
                    "status_code": response.status_code,
                    "row_count": len(rows),
                    "latency_ms": round(latency, 2),
                },
            }
        except Exception as e:
            return {"columns": [], "rows": [], "metadata": {"error": str(e)}}

    async def close(self):
        if self._client:
            await self._client.aclose()
            self._client = None
