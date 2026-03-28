"""Prometheus Exporter connector — scrapes /metrics endpoints."""

import re
import time
from typing import Any

import httpx

from app.connectors.base import BaseConnector

# Regex to parse Prometheus text format
_METRIC_LINE_RE = re.compile(
    r'^(?P<name>[a-zA-Z_:][a-zA-Z0-9_:]*)'
    r'(?:\{(?P<labels>[^}]*)\})?\s+'
    r'(?P<value>\S+)'
    r'(?:\s+(?P<timestamp>\S+))?$'
)
_HELP_RE = re.compile(r'^#\s+HELP\s+(\S+)\s+(.*)')
_TYPE_RE = re.compile(r'^#\s+TYPE\s+(\S+)\s+(.*)')


def parse_prometheus_text(text: str) -> list[dict]:
    """Parse Prometheus exposition format into a list of metric dicts."""
    metrics = []
    help_map = {}
    type_map = {}

    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue

        help_match = _HELP_RE.match(line)
        if help_match:
            help_map[help_match.group(1)] = help_match.group(2)
            continue

        type_match = _TYPE_RE.match(line)
        if type_match:
            type_map[type_match.group(1)] = type_match.group(2)
            continue

        if line.startswith("#"):
            continue

        m = _METRIC_LINE_RE.match(line)
        if m:
            name = m.group("name")
            labels_str = m.group("labels") or ""
            value_str = m.group("value")

            # Parse labels
            labels = {}
            if labels_str:
                for part in labels_str.split(","):
                    k, _, v = part.partition("=")
                    labels[k.strip()] = v.strip().strip('"')

            try:
                value = float(value_str)
            except ValueError:
                value = value_str

            metrics.append({
                "name": name,
                "labels": labels,
                "value": value,
                "help": help_map.get(name, ""),
                "type": type_map.get(name, "untyped"),
            })

    return metrics


class ExporterConnector(BaseConnector):
    """Scrapes Prometheus-style /metrics endpoints."""

    def __init__(self, config: dict):
        self.url = config.get("exporter_url", "")
        self.metrics_path = config.get("exporter_metrics_path", "/metrics")
        self._client = None

    def _get_url(self) -> str:
        base = self.url.rstrip("/")
        path = self.metrics_path if self.metrics_path.startswith("/") else f"/{self.metrics_path}"
        return f"{base}{path}"

    def _get_client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(timeout=15.0, follow_redirects=True)
        return self._client

    async def test_connection(self) -> dict:
        start = time.time()
        try:
            client = self._get_client()
            response = await client.get(self._get_url())
            latency = (time.time() - start) * 1000
            metric_count = len(parse_prometheus_text(response.text))
            return {
                "success": response.status_code < 400,
                "message": f"HTTP {response.status_code}, {metric_count} metrics found",
                "latency_ms": round(latency, 2),
            }
        except Exception as e:
            latency = (time.time() - start) * 1000
            return {"success": False, "message": str(e), "latency_ms": round(latency, 2)}

    async def fetch_data(self, query_config: dict) -> dict[str, Any]:
        try:
            client = self._get_client()
            start = time.time()
            response = await client.get(self._get_url())
            latency = (time.time() - start) * 1000

            all_metrics = parse_prometheus_text(response.text)

            # Filter by metric name if specified
            metric_name = query_config.get("metric_name")
            if metric_name:
                all_metrics = [m for m in all_metrics if m["name"] == metric_name]

            # Convert to table format
            if all_metrics:
                # Collect all label keys
                all_labels = set()
                for m in all_metrics:
                    all_labels.update(m["labels"].keys())
                all_labels = sorted(all_labels)

                columns = ["name"] + all_labels + ["value", "type"]
                rows = []
                for m in all_metrics:
                    row = [m["name"]]
                    for lbl in all_labels:
                        row.append(m["labels"].get(lbl, ""))
                    row.extend([m["value"], m["type"]])
                    rows.append(row)
            else:
                columns = ["name", "value", "type"]
                rows = []

            return {
                "columns": columns,
                "rows": rows,
                "metadata": {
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
