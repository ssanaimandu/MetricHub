FROM python:3.12-slim

WORKDIR /app

# Install dependencies
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend code
COPY backend/app ./app

# Copy frontend
COPY frontend ./frontend

# Create data directory
RUN mkdir -p /app/data

# Environment defaults
ENV METRICHUB_HOST=0.0.0.0
ENV METRICHUB_PORT=8080
ENV METRICHUB_DATABASE_URL=sqlite+aiosqlite:///./data/metrichub.db
ENV METRICHUB_DATA_DIR=/app/data

EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8080/api/health')" || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]
