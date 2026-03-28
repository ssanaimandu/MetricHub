"""Factory for creating connector instances based on data source type."""

from app.connectors.base import BaseConnector
from app.connectors.dbms import DBMSConnector
from app.connectors.rest_api import RestAPIConnector
from app.connectors.exporter import ExporterConnector
from app.models.datasource import DataSource, DataSourceType


def create_connector(datasource: DataSource) -> BaseConnector:
    """Create a connector instance from a DataSource model object."""
    config = {
        "db_driver": datasource.db_driver,
        "db_host": datasource.db_host,
        "db_port": datasource.db_port,
        "db_name": datasource.db_name,
        "db_user": datasource.db_user,
        "db_password": datasource.db_password,
        "api_url": datasource.api_url,
        "api_method": datasource.api_method,
        "api_headers": datasource.api_headers,
        "api_body": datasource.api_body,
        "api_auth_type": datasource.api_auth_type,
        "api_auth_value": datasource.api_auth_value,
        "exporter_url": datasource.exporter_url,
        "exporter_metrics_path": datasource.exporter_metrics_path,
    }

    if datasource.type == DataSourceType.DBMS:
        return DBMSConnector(config)
    elif datasource.type == DataSourceType.REST_API:
        return RestAPIConnector(config)
    elif datasource.type == DataSourceType.EXPORTER:
        return ExporterConnector(config)
    else:
        raise ValueError(f"Unknown data source type: {datasource.type}")
