"""Data source model."""

import enum
from datetime import datetime

from sqlalchemy import Column, DateTime, Enum, Integer, String, Text, Boolean
from sqlalchemy.sql import func

from app.database import Base


class DataSourceType(str, enum.Enum):
    DBMS = "dbms"
    REST_API = "rest_api"
    EXPORTER = "exporter"


class DataSource(Base):
    __tablename__ = "datasources"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(255), nullable=False, unique=True)
    type = Column(Enum(DataSourceType), nullable=False)
    description = Column(Text, default="")

    # DBMS specific
    db_driver = Column(String(100))  # postgresql, mysql, sqlite
    db_host = Column(String(255))
    db_port = Column(Integer)
    db_name = Column(String(255))
    db_user = Column(String(255))
    db_password = Column(String(255))

    # REST API specific
    api_url = Column(String(1024))
    api_method = Column(String(10), default="GET")
    api_headers = Column(Text, default="{}")  # JSON string
    api_body = Column(Text, default="")
    api_auth_type = Column(String(50))  # none, bearer, basic, api_key
    api_auth_value = Column(String(1024))

    # Exporter specific
    exporter_url = Column(String(1024))
    exporter_metrics_path = Column(String(255), default="/metrics")

    # Common
    is_active = Column(Boolean, default=True)
    last_tested = Column(DateTime)
    last_test_success = Column(Boolean)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
