"""DBMS connector using SQLAlchemy for dynamic database connections."""

import time
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

from app.connectors.base import BaseConnector


# Mapping of driver names to SQLAlchemy async URL prefixes
DRIVER_MAP = {
    "postgresql": "postgresql+asyncpg",
    "mysql": "mysql+aiomysql",
    "sqlite": "sqlite+aiosqlite",
}


class DBMSConnector(BaseConnector):
    """Connects to relational databases via SQLAlchemy async engine."""

    def __init__(self, config: dict):
        self.driver = config.get("db_driver", "postgresql")
        self.host = config.get("db_host", "localhost")
        self.port = config.get("db_port", 5432)
        self.db_name = config.get("db_name", "")
        self.user = config.get("db_user", "")
        self.password = config.get("db_password", "")
        self._engine = None

    def _build_url(self) -> str:
        prefix = DRIVER_MAP.get(self.driver, self.driver)
        if self.driver == "sqlite":
            return f"{prefix}:///{self.db_name}"
        return f"{prefix}://{self.user}:{self.password}@{self.host}:{self.port}/{self.db_name}"

    def _get_engine(self):
        if self._engine is None:
            self._engine = create_async_engine(
                self._build_url(),
                pool_size=5,
                max_overflow=2,
                pool_timeout=10,
                pool_recycle=300,
            )
        return self._engine

    async def test_connection(self) -> dict:
        start = time.time()
        try:
            engine = self._get_engine()
            async with engine.connect() as conn:
                await conn.execute(text("SELECT 1"))
            latency = (time.time() - start) * 1000
            return {"success": True, "message": "Connection successful", "latency_ms": round(latency, 2)}
        except Exception as e:
            latency = (time.time() - start) * 1000
            return {"success": False, "message": str(e), "latency_ms": round(latency, 2)}

    async def fetch_data(self, query_config: dict) -> dict[str, Any]:
        sql = query_config.get("sql", "")
        if not sql:
            return {"columns": [], "rows": [], "metadata": {"error": "No SQL query provided"}}

        try:
            engine = self._get_engine()
            async with engine.connect() as conn:
                start = time.time()
                result = await conn.execute(text(sql))
                latency = (time.time() - start) * 1000
                columns = list(result.keys())
                rows = [list(row) for row in result.fetchall()]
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
        if self._engine:
            await self._engine.dispose()
            self._engine = None
