# MetricHub

DBMS, REST API, Prometheus Exporter에서 데이터를 수집·가공하여 대시보드를 렌더링하는 Docker 컨테이너 애플리케이션.

## Features

- **Multi-source Data**: DBMS (PostgreSQL, MySQL, SQLite), REST API, Prometheus Exporter 연동
- **Dashboard Builder**: 위젯 기반 대시보드 생성 (숫자 카드, 라인/바/파이 차트, 테이블, 게이지)
- **Embeddable**: iframe 삽입용 URL 제공 (`?embed=true`)
- **API Access**: 대시보드 데이터 JSON API 엔드포인트
- **Auto-refresh**: 설정 가능한 자동 갱신 주기
- **Docker Ready**: 단일 컨테이너 배포

## Quick Start

### Docker Compose
```bash
docker-compose up -d
```

### Local Development
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8080
```

Open http://localhost:8080

## URL Structure

| URL | Description |
|-----|-------------|
| `/` | Home — dashboard overview |
| `/settings` | Data source management |
| `/dashboards/new` | Create dashboard |
| `/dashboard/{id}` | View dashboard |
| `/dashboard/{id}?embed=true` | Embed view (iframe) |
| `/api/dashboards/{id}/data` | Dashboard data API |
| `/api/datasources` | Data source API |
| `/api/health` | Health check |
