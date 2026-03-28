"""Home summary route."""

from fastapi import APIRouter, Depends
from sqlalchemy import select, func as sqlfunc
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.dashboard import Dashboard, Widget
from app.models.datasource import DataSource
from app.schemas import HomeSummary, DashboardSummary

router = APIRouter(prefix="/api/home", tags=["home"])


@router.get("/summary", response_model=HomeSummary)
async def get_home_summary(db: AsyncSession = Depends(get_db)):
    """Overview of all dashboards and data sources for the home page."""

    # Dashboards
    dash_result = await db.execute(select(Dashboard).order_by(Dashboard.updated_at.desc()))
    dashboards = dash_result.scalars().all()

    # Widget counts per dashboard
    widget_counts = {}
    wc_result = await db.execute(
        select(Widget.dashboard_id, sqlfunc.count(Widget.id)).group_by(Widget.dashboard_id)
    )
    for row in wc_result.all():
        widget_counts[row[0]] = row[1]

    # DataSources
    ds_result = await db.execute(select(DataSource))
    datasources = ds_result.scalars().all()

    # Type breakdown
    type_counts: dict[str, int] = {}
    active_ds = 0
    for ds in datasources:
        t = ds.type.value if hasattr(ds.type, "value") else str(ds.type)
        type_counts[t] = type_counts.get(t, 0) + 1
        if ds.is_active:
            active_ds += 1

    # Total widgets
    total_widgets_result = await db.execute(select(sqlfunc.count(Widget.id)))
    total_widgets = total_widgets_result.scalar() or 0

    dash_summaries = []
    active_dash = 0
    for d in dashboards:
        if d.is_active:
            active_dash += 1
        dash_summaries.append(
            DashboardSummary(
                id=d.id,
                name=d.name,
                slug=d.slug,
                description=d.description or "",
                is_active=d.is_active,
                widget_count=widget_counts.get(d.id, 0),
                refresh_interval=d.refresh_interval,
                created_at=d.created_at,
                updated_at=d.updated_at,
            )
        )

    return HomeSummary(
        total_dashboards=len(dashboards),
        active_dashboards=active_dash,
        total_datasources=len(datasources),
        active_datasources=active_ds,
        total_widgets=total_widgets,
        datasource_types=type_counts,
        dashboards=dash_summaries,
    )
