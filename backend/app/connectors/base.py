"""Abstract base class for all data source connectors."""

from abc import ABC, abstractmethod
from typing import Any


class BaseConnector(ABC):
    """Base connector interface for all data sources."""

    @abstractmethod
    async def test_connection(self) -> dict:
        """Test the connection and return status.

        Returns:
            dict with keys: success (bool), message (str), latency_ms (float)
        """
        ...

    @abstractmethod
    async def fetch_data(self, query_config: dict) -> dict[str, Any]:
        """Execute query and return structured data.

        Args:
            query_config: Dict with query parameters specific to this connector type.

        Returns:
            dict with keys: columns (list[str]), rows (list[list]), metadata (dict)
        """
        ...

    @abstractmethod
    async def close(self):
        """Clean up resources."""
        ...
