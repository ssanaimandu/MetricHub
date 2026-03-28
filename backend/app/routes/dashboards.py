"""Dashboard CRUD, data, and embed routes."""

import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import HTMLResponse
from sqlalchemy import select, func as sqlfunc
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.dashboard import Dashboard, Widget
from app.models.datasource import DataSource
from app.schemas import (
    DashboardCreate,
    DashboardResponse,
    DashboardUpdate,
    WidgetCreate,
    WidgetUpdate,
    WidgetResponse,
)
from app.connectors.factory import create_connector

router = APIRouter(prefix="/api/dashboards", tags=["dashboards"])


# ─── Dashboard CRUD ───


@router.get("", response_model=list[DashboardResponse])
async def list_dashboards(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Dashboard).options(selectinload(Dashboard.widgets)).order_by(Dashboard.created_at.desc())
    )
    return result.scalars().all()


@router.get("/{dashboard_id}", response_model=DashboardResponse)
async def get_dashboard(dashboard_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Dashboard).options(selectinload(Dashboard.widgets)).where(Dashboard.id == dashboard_id)
    )
    dash = result.scalars().first()
    if not dash:
        raise HTTPException(status_code=404, detail="Dashboard not found")
    return dash


@router.post("", response_model=DashboardResponse, status_code=201)
async def create_dashboard(data: DashboardCreate, db: AsyncSession = Depends(get_db)):
    widgets_data = data.widgets
    dash_data = data.model_dump(exclude={"widgets"})
    dash = Dashboard(**dash_data)
    db.add(dash)
    await db.flush()

    for w in widgets_data:
        widget = Widget(**w.model_dump(), dashboard_id=dash.id)
        db.add(widget)

    await db.commit()

    # Reload with widgets
    result = await db.execute(
        select(Dashboard).options(selectinload(Dashboard.widgets)).where(Dashboard.id == dash.id)
    )
    return result.scalars().first()


@router.put("/{dashboard_id}", response_model=DashboardResponse)
async def update_dashboard(dashboard_id: int, data: DashboardUpdate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Dashboard).options(selectinload(Dashboard.widgets)).where(Dashboard.id == dashboard_id)
    )
    dash = result.scalars().first()
    if not dash:
        raise HTTPException(status_code=404, detail="Dashboard not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(dash, key, value)

    await db.commit()
    await db.refresh(dash)
    return dash


@router.delete("/{dashboard_id}", status_code=204)
async def delete_dashboard(dashboard_id: int, db: AsyncSession = Depends(get_db)):
    dash = await db.get(Dashboard, dashboard_id)
    if not dash:
        raise HTTPException(status_code=404, detail="Dashboard not found")
    await db.delete(dash)
    await db.commit()


# ─── Widget CRUD ───


@router.post("/{dashboard_id}/widgets", response_model=WidgetResponse, status_code=201)
async def add_widget(dashboard_id: int, data: WidgetCreate, db: AsyncSession = Depends(get_db)):
    dash = await db.get(Dashboard, dashboard_id)
    if not dash:
        raise HTTPException(status_code=404, detail="Dashboard not found")

    widget = Widget(**data.model_dump(), dashboard_id=dashboard_id)
    db.add(widget)
    await db.commit()
    await db.refresh(widget)
    return widget


@router.put("/{dashboard_id}/widgets/{widget_id}", response_model=WidgetResponse)
async def update_widget(
    dashboard_id: int, widget_id: int, data: WidgetUpdate, db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Widget).where(Widget.id == widget_id, Widget.dashboard_id == dashboard_id)
    )
    widget = result.scalars().first()
    if not widget:
        raise HTTPException(status_code=404, detail="Widget not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(widget, key, value)

    await db.commit()
    await db.refresh(widget)
    return widget


@router.delete("/{dashboard_id}/widgets/{widget_id}", status_code=204)
async def delete_widget(dashboard_id: int, widget_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Widget).where(Widget.id == widget_id, Widget.dashboard_id == dashboard_id)
    )
    widget = result.scalars().first()
    if not widget:
        raise HTTPException(status_code=404, detail="Widget not found")
    await db.delete(widget)
    await db.commit()


# ─── Dashboard Data (API consumption) ───


@router.get("/{dashboard_id}/data")
async def get_dashboard_data(dashboard_id: int, db: AsyncSession = Depends(get_db)):
    """Fetch live data for all widgets in a dashboard — for API consumers."""
    result = await db.execute(
        select(Dashboard).options(selectinload(Dashboard.widgets)).where(Dashboard.id == dashboard_id)
    )
    dash = result.scalars().first()
    if not dash:
        raise HTTPException(status_code=404, detail="Dashboard not found")

    widgets_data = []
    for widget in dash.widgets:
        widget_result = {"widget_id": widget.id, "name": widget.name, "type": widget.type.value}

        if widget.datasource_id:
            ds = await db.get(DataSource, widget.datasource_id)
            if ds:
                connector = create_connector(ds)
                try:
                    query_config = json.loads(widget.query_config) if widget.query_config else {}
                    data = await connector.fetch_data(query_config)
                    widget_result["data"] = data
                except Exception as e:
                    widget_result["data"] = {"error": str(e)}
                finally:
                    await connector.close()
            else:
                widget_result["data"] = {"error": "DataSource not found"}
        else:
            widget_result["data"] = {"columns": [], "rows": []}

        display_config = json.loads(widget.display_config) if widget.display_config else {}
        widget_result["display_config"] = display_config
        widget_result["grid"] = {
            "x": widget.grid_x,
            "y": widget.grid_y,
            "w": widget.grid_w,
            "h": widget.grid_h,
        }
        widgets_data.append(widget_result)

    return {
        "dashboard": {
            "id": dash.id,
            "name": dash.name,
            "slug": dash.slug,
            "refresh_interval": dash.refresh_interval,
        },
        "widgets": widgets_data,
    }
