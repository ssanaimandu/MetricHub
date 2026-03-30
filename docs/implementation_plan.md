# MetricHub — Dashboard Container Application

데이터 소스(DBMS, REST API, Exporter)에서 데이터를 수집·가공하여 대시보드를 렌더링하고, iframe 삽입용 URL과 API 엔드포인트를 제공하는 Docker 컨테이너 애플리케이션.

---

## User Review Required

> [!IMPORTANT]
> 아래 설계 사항에 대해 확인/결정이 필요합니다.

### 1. 백엔드 언어 선택
**Python (FastAPI)** 또는 **Node.js (Express)** 중 어느 쪽을 선호하시나요?
- **Python (FastAPI) 추천 이유**: 다양한 DBMS 드라이버 지원 풍부, 데이터 가공 라이브러리(pandas 등) 활용 용이, 비동기 지원
- **Node.js**: 프론트엔드와 동일 언어 사용 가능

### 2. 지원 DBMS 범위
초기 버전에서 지원할 DBMS를 확정해주세요:
- PostgreSQL, MySQL/MariaDB, Oracle, MS SQL Server, SQLite
- 그 외에 필요한 DBMS가 있으면 알려주세요

### 3. Exporter 연동 형식
"익스포터"는 **Prometheus Exporter** (metrics 엔드포인트 스크래핑) 형식을 의미하나요?
- 아니면 별도의 커스텀 포맷이 있나요?

### 4. 인증/보안
- 설정 페이지에 **로그인 인증**이 필요한가요? (admin 비밀번호, LDAP 등)
- iframe/API 호출 시 **API Key 또는 토큰 인증**이 필요한가요?

### 5. 대시보드 위젯 종류
초기 버전에서 지원할 위젯 유형을 확정해주세요:
- 숫자 카드 (KPI), 라인 차트, 바 차트, 파이 차트, 테이블, 게이지
- 그 외 필요한 위젯이 있으면 알려주세요

### 6. 데이터 갱신 방식
- **주기적 자동 갱신** (폴링 간격 설정) vs **수동 새로고침**
- **실시간 WebSocket 푸시**까지 필요한가요?

### 7. 설정 저장소
설정(데이터 소스, 대시보드 레이아웃 등)을 어디에 저장할까요?
- **SQLite 파일** (컨테이너 볼륨 마운트) — 추천: 별도 DB 불필요
- **PostgreSQL 등 외부 DB**
- **JSON/YAML 파일**

---

## Architecture Overview

```mermaid
graph TB
    subgraph Docker Container
        FE["Frontend (SPA)"]
        BE["Backend API (FastAPI/Express)"]
        CFG["Config Manager"]
        ENG["Dashboard Engine"]
        
        subgraph Data Source Connectors
            DBMS["DBMS Connector"]
            REST["REST API Connector"]
            EXP["Exporter Connector"]
        end
    end
    
    subgraph External
        DB1[(PostgreSQL)]
        DB2[(MySQL)]
        API1[REST APIs]
        EX1[Exporters]
    end
    
    FE -->|Settings, Dashboard UI| BE
    BE --> CFG
    BE --> ENG
    ENG --> DBMS
    ENG --> REST
    ENG --> EXP
    DBMS --> DB1
    DBMS --> DB2
    REST --> API1
    EXP --> EX1
    
    IFRAME["External App (iframe)"] -->|embed URL| FE
    APICLIENT["External App (API)"] -->|REST API| BE
```

---

## Proposed Changes

### Backend Core

#### [NEW] `backend/app/main.py`
FastAPI 애플리케이션 엔트리포인트. CORS, 라우터 등록, 정적 파일 서빙.

#### [NEW] `backend/app/config.py`
앱 설정 관리 (환경변수, 기본값).

#### [NEW] `backend/app/database.py`
내부 설정 저장용 SQLite 세션 및 모델.

---

### Data Source Connectors

#### [NEW] `backend/app/connectors/base.py`
모든 커넥터의 추상 베이스 클래스.

```python
class BaseConnector(ABC):
    @abstractmethod
    async def test_connection(self) -> bool: ...
    @abstractmethod
    async def fetch_data(self, query: dict) -> pd.DataFrame: ...
```

#### [NEW] `backend/app/connectors/dbms.py`
DBMS 커넥터 — SQLAlchemy 기반, 동적 드라이버 로딩, 쿼리 실행 및 결과를 DataFrame 반환.

#### [NEW] `backend/app/connectors/rest_api.py`
REST API 커넥터 — httpx 기반, 인증 헤더/파라미터 지원, JSON 응답 파싱.

#### [NEW] `backend/app/connectors/exporter.py`
Exporter 커넥터 — Prometheus 메트릭 엔드포인트 스크래핑 및 파싱.

---

### API Routes

#### [NEW] `backend/app/routes/datasources.py`
데이터 소스 CRUD API:
- `GET/POST/PUT/DELETE /api/datasources`
- `POST /api/datasources/{id}/test` — 연결 테스트

#### [NEW] `backend/app/routes/dashboards.py`
대시보드 CRUD API:
- `GET/POST/PUT/DELETE /api/dashboards`
- `GET /api/dashboards/{id}/data` — 대시보드 데이터 조회 (API 소비용)
- `GET /api/dashboards/{id}/embed` — iframe용 최소 HTML 반환

#### [NEW] `backend/app/routes/home.py`
홈 대시보드 현황 API:
- `GET /api/home/summary` — 전체 대시보드 수, 데이터 소스 수, 상태 등

---

### Dashboard Engine

#### [NEW] `backend/app/engine/processor.py`
데이터 가공 엔진 — 커넥터에서 받은 원시 데이터를 위젯별 포맷으로 변환.

#### [NEW] `backend/app/engine/scheduler.py`
주기적 데이터 갱신 스케줄러 (BackgroundTasks 또는 APScheduler).

---

### Frontend

#### [NEW] `frontend/index.html`
SPA 엔트리포인트.

#### [NEW] `frontend/src/app.js`
메인 라우터 및 앱 초기화.

#### [NEW] `frontend/src/pages/home.js`
**홈 페이지** — 대시보드 현황 개요:
- 전체 대시보드 수, 활성 데이터 소스, 최근 업데이트 시간
- 각 대시보드 카드 (이름, 상태, 미니 프리뷰)

#### [NEW] `frontend/src/pages/settings.js`
**설정 페이지**:
- 데이터 소스 추가/수정/삭제 (DBMS, REST API, Exporter 탭)
- 연결 테스트 버튼
- 쿼리/엔드포인트 설정

#### [NEW] `frontend/src/pages/dashboard-editor.js`
**대시보드 편집 페이지**:
- 위젯 추가/배치/설정
- 데이터 소스 & 쿼리 매핑
- 레이아웃 드래그앤드롭

#### [NEW] `frontend/src/pages/dashboard-view.js`
**대시보드 뷰 페이지**:
- 렌더링된 대시보드 표시
- `?embed=true` 파라미터 시 네비게이션 숨김 (iframe용)

#### [NEW] `frontend/src/components/widgets/`
차트 위젯 컴포넌트들 (Chart.js 기반):
- `number-card.js`, `line-chart.js`, `bar-chart.js`, `pie-chart.js`, `table.js`, `gauge.js`

#### [NEW] `frontend/src/styles/index.css`
디자인 시스템 — 다크 모드 기반 프리미엄 UI, CSS 변수, 애니메이션.

---

### Docker

#### [NEW] `Dockerfile`
멀티스테이지 빌드:
1. Frontend 빌드 스테이지
2. Python 런타임 스테이지 (frontend 정적 파일 포함)

#### [NEW] `docker-compose.yml`
개발/배포용 compose 파일 — 환경변수, 볼륨 매핑.

#### [NEW] `.env.example`
환경변수 템플릿.

---

## Key URL Structure

| URL | 용도 |
|-----|------|
| `/` | 홈 — 대시보드 현황 |
| `/settings` | 데이터 소스 & 대시보드 설정 |
| `/dashboard/{id}` | 대시보드 뷰 (풀 UI) |
| `/dashboard/{id}?embed=true` | 대시보드 (iframe 임베드용, 네비 숨김) |
| `/api/dashboards/{id}/data` | 대시보드 데이터 JSON API |
| `/api/datasources` | 데이터 소스 관리 API |

---

## Tech Stack (제안)

| Layer | Technology |
|-------|------------|
| Backend | Python 3.12 + FastAPI |
| DBMS Driver | SQLAlchemy + asyncpg, aiomysql, etc. |
| HTTP Client | httpx (async) |
| Data Processing | pandas |
| Frontend | Vanilla JS SPA + Chart.js |
| Styling | Vanilla CSS (다크 모드, glassmorphism) |
| Settings DB | SQLite (via SQLAlchemy) |
| Container | Docker + docker-compose |

---

## Verification Plan

### Automated Tests
```bash
# Backend 단위 테스트
cd /root/projects/MetricHub
python -m pytest backend/tests/ -v

# API 통합 테스트
python -m pytest backend/tests/integration/ -v
```

### Browser Tests
- 홈 페이지 로드 확인
- 설정 페이지에서 데이터 소스 추가/테스트
- 대시보드 생성 및 렌더링 확인
- `?embed=true` URL의 iframe 삽입 동작 확인

### Docker Tests
```bash
# Docker 빌드
docker build -t metrichub .

# Docker 실행
docker run -p 8080:8080 metrichub

# 헬스체크
curl http://localhost:8080/api/health
```
