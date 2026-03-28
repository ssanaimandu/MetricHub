"""Dashboard and widget models."""

import enum
from sqlalchemy import Column, DateTime, Enum, ForeignKey, Integer, String, Text, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class WidgetType(str, enum.Enum):
    NUMBER_CARD = "number_card"
    LINE_CHART = "line_chart"
    BAR_CHART = "bar_chart"
    PIE_CHART = "pie_chart"
    TABLE = "table"
    GAUGE = "gauge"


class Dashboard(Base):
    __tablename__ = "dashboards"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(255), nullable=False)
    description = Column(Text, default="")
    slug = Column(String(255), nullable=False, unique=True)
    is_active = Column(Boolean, default=True)
    refresh_interval = Column(Integer, default=60)  # seconds, 0 = manual
    layout = Column(Text, default="[]")  # JSON grid layout
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    widgets = relationship("Widget", back_populates="dashboard", cascade="all, delete-orphan")


class Widget(Base):
    __tablename__ = "widgets"

    id = Column(Integer, primary_key=True, autoincrement=True)
    dashboard_id = Column(Integer, ForeignKey("dashboards.id", ondelete="CASCADE"), nullable=False)
    datasource_id = Column(Integer, ForeignKey("datasources.id"), nullable=True)
    name = Column(String(255), nullable=False)
    type = Column(Enum(WidgetType), nullable=False)

    # Query / data config (JSON)
    query_config = Column(Text, default="{}")
    # e.g., {"sql": "SELECT ...", "metric_name": "...", "jmespath": "..."}

    # Display config (JSON)
    display_config = Column(Text, default="{}")
    # e.g., {"color": "#...", "unit": "GB", "thresholds": [...]}

    # Grid position
    grid_x = Column(Integer, default=0)
    grid_y = Column(Integer, default=0)
    grid_w = Column(Integer, default=4)
    grid_h = Column(Integer, default=3)

    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    dashboard = relationship("Dashboard", back_populates="widgets")
