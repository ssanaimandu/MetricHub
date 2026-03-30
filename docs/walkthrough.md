# MetricHub — Walkthrough

## What Was Built

**MetricHub**는 DBMS, REST API, Prometheus Exporter에서 데이터를 수집·가공하여 대시보드를 렌더링하는 Docker 컨테이너 애플리케이션입니다.

## Project Structure

```
MetricHub/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI entry point
│   │   ├── config.py            # Settings (env vars)
│   │   ├── database.py          # SQLite async engine
│   │   ├── schemas.py           # Pydantic models
│   │   ├── models/
│   │   │   ├── datasource.py    # DataSource ORM model
│   │   │   └── dashboard.py     # Dashboard & Widget models
│   │   ├── connectors/
│   │   │   ├── base.py          # Abstract connector
│   │   │   ├── dbms.py          # SQLAlchemy DBMS connector
│   │   │   ├── rest_api.py      # httpx REST API connector
│   │   │   ├── exporter.py      # Prometheus exporter parser
│   │   │   └── factory.py       # Connector factory
│   │   └── routes/
│   │       ├── datasources.py   # CRUD + test + query
│   │       ├── dashboards.py    # CRUD + widgets + data
│   │       └── home.py          # Summary endpoint
│   └── requirements.txt
├── frontend/
│   ├── index.html               # SPA entry
│   └── static/
│       ├── css/index.css         # Dark theme design system
│       └── js/
│           ├── api.js            # API client
│           ├── utils.js          # Toast, modal, helpers
│           ├── widgets.js        # Chart.js rendering
│           ├── app.js            # SPA router
│           └── pages/
│               ├── home.js       # Overview page
│               ├── settings.js   # Data source settings
│               ├── dashboard-editor.js
│               └── dashboard-view.js
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```

## Key URLs

| URL | 용도 |
|-----|------|
| `/` | 홈 — 대시보드 현황 |
| `/settings` | 데이터 소스 관리 |
| `/dashboard/{id}` | 대시보드 뷰 |
| `/dashboard/{id}?embed=true` | iframe 임베드용 |
| `/api/dashboards/{id}/data` | JSON API |

## Verification Results

### API Tests

✅ Health check: `/api/health` → `{"status": "ok"}`

✅ DataSource CRUD: 생성, 조회, 업데이트, 삭제 확인

✅ Connection Test: JSONPlaceholder REST API → 성공 (492ms)

✅ Dashboard CRUD: 생성, 위젯 포함, 데이터 조회 확인

✅ Dashboard Data API: 실제 외부 데이터 (JSONPlaceholder users) 반환 확인

### Frontend Serving

✅ HTML SPA 제공 확인 (`index.html` with sidebar, navigation)

✅ CSS/JS 정적 파일 제공 확인

### Docker

✅ `Dockerfile` — Python 3.12 slim, 멀티스테이지 불필요 (Python-only), health check 포함

✅ `docker-compose.yml` — 볼륨 마운트, 환경변수, restart policy
