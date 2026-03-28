"""Pydantic schemas for API request/response validation."""

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field


# ─── DataSource Schemas ───


class DataSourceBase(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    type: str  # dbms, rest_api, exporter
    description: str = ""

    # DBMS
    db_driver: Optional[str] = None
    db_host: Optional[str] = None
    db_port: Optional[int] = None
    db_name: Optional[str] = None
    db_user: Optional[str] = None
    db_password: Optional[str] = None

    # REST API
    api_url: Optional[str] = None
    api_method: str = "GET"
    api_headers: str = "{}"
    api_body: str = ""
    api_auth_type: Optional[str] = "none"
    api_auth_value: Optional[str] = None

    # Exporter
    exporter_url: Optional[str] = None
    exporter_metrics_path: str = "/metrics"


class DataSourceCreate(DataSourceBase):
    pass


class DataSourceUpdate(DataSourceBase):
    name: Optional[str] = None  # type: ignore[assignment]
    type: Optional[str] = None  # type: ignore[assignment]


class DataSourceResponse(DataSourceBase):
    id: int
    is_active: bool
    last_tested: Optional[datetime] = None
    last_test_success: Optional[bool] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class ConnectionTestResult(BaseModel):
    success: bool
    message: str
    latency_ms: float


# ─── Dashboard Schemas ───


class WidgetBase(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    type: str  # number_card, line_chart, bar_chart, pie_chart, table, gauge
    datasource_id: Optional[int] = None
    query_config: str = "{}"
    display_config: str = "{}"
    grid_x: int = 0
    grid_y: int = 0
    grid_w: int = 4
    grid_h: int = 3


class WidgetCreate(WidgetBase):
    pass


class WidgetUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    datasource_id: Optional[int] = None
    query_config: Optional[str] = None
    display_config: Optional[str] = None
    grid_x: Optional[int] = None
    grid_y: Optional[int] = None
    grid_w: Optional[int] = None
    grid_h: Optional[int] = None


class WidgetResponse(WidgetBase):
    id: int
    dashboard_id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class DashboardBase(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: str = ""
    slug: str = Field(min_length=1, max_length=255)
    refresh_interval: int = 60
    layout: str = "[]"


class DashboardCreate(DashboardBase):
    widgets: list[WidgetCreate] = []


class DashboardUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    slug: Optional[str] = None
    refresh_interval: Optional[int] = None
    layout: Optional[str] = None


class DashboardResponse(DashboardBase):
    id: int
    is_active: bool
    widgets: list[WidgetResponse] = []
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class DashboardSummary(BaseModel):
    id: int
    name: str
    slug: str
    description: str
    is_active: bool
    widget_count: int = 0
    refresh_interval: int = 60
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


# ─── Home Schemas ───


class HomeSummary(BaseModel):
    total_dashboards: int = 0
    active_dashboards: int = 0
    total_datasources: int = 0
    active_datasources: int = 0
    total_widgets: int = 0
    datasource_types: dict[str, int] = {}
    dashboards: list[DashboardSummary] = []
