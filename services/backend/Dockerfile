FROM python:3.11-slim

WORKDIR /app

# System dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Application code
COPY app/ ./app/
COPY migrations/ ./migrations/
COPY alembic.ini .

# Run Alembic migrations then start server
CMD ["sh", "-c", "if ! alembic upgrade head; then alembic stamp head; fi && uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 2"]
