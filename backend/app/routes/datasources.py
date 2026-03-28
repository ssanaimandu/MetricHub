"""Data source CRUD and test routes."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.datasource import DataSource
from app.schemas import DataSourceCreate, DataSourceResponse, DataSourceUpdate, ConnectionTestResult
from app.connectors.factory import create_connector

router = APIRouter(prefix="/api/datasources", tags=["datasources"])


@router.get("", response_model=list[DataSourceResponse])
async def list_datasources(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(DataSource).order_by(DataSource.created_at.desc()))
    return result.scalars().all()


@router.get("/{ds_id}", response_model=DataSourceResponse)
async def get_datasource(ds_id: int, db: AsyncSession = Depends(get_db)):
    ds = await db.get(DataSource, ds_id)
    if not ds:
        raise HTTPException(status_code=404, detail="DataSource not found")
    return ds


@router.post("", response_model=DataSourceResponse, status_code=201)
async def create_datasource(data: DataSourceCreate, db: AsyncSession = Depends(get_db)):
    ds = DataSource(**data.model_dump())
    db.add(ds)
    await db.commit()
    await db.refresh(ds)
    return ds


@router.put("/{ds_id}", response_model=DataSourceResponse)
async def update_datasource(ds_id: int, data: DataSourceUpdate, db: AsyncSession = Depends(get_db)):
    ds = await db.get(DataSource, ds_id)
    if not ds:
        raise HTTPException(status_code=404, detail="DataSource not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(ds, key, value)

    await db.commit()
    await db.refresh(ds)
    return ds


@router.delete("/{ds_id}", status_code=204)
async def delete_datasource(ds_id: int, db: AsyncSession = Depends(get_db)):
    ds = await db.get(DataSource, ds_id)
    if not ds:
        raise HTTPException(status_code=404, detail="DataSource not found")
    await db.delete(ds)
    await db.commit()


@router.post("/{ds_id}/test", response_model=ConnectionTestResult)
async def test_datasource(ds_id: int, db: AsyncSession = Depends(get_db)):
    ds = await db.get(DataSource, ds_id)
    if not ds:
        raise HTTPException(status_code=404, detail="DataSource not found")

    connector = create_connector(ds)
    try:
        result = await connector.test_connection()
    finally:
        await connector.close()

    # Update test status
    ds.last_tested = datetime.utcnow()
    ds.last_test_success = result["success"]
    await db.commit()

    return ConnectionTestResult(**result)


@router.post("/{ds_id}/query")
async def query_datasource(ds_id: int, query_config: dict, db: AsyncSession = Depends(get_db)):
    """Execute a query against a data source and return raw results."""
    ds = await db.get(DataSource, ds_id)
    if not ds:
        raise HTTPException(status_code=404, detail="DataSource not found")

    connector = create_connector(ds)
    try:
        result = await connector.fetch_data(query_config)
    finally:
        await connector.close()

    return result
