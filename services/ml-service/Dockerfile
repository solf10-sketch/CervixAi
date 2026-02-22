FROM python:3.11-slim

WORKDIR /app

# System deps for OpenCV + TensorFlow
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    libgomp1 \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Application code
COPY app/ ./app/
COPY training/ ./training/

# Model directory (mounted as volume in prod)
RUN mkdir -p /models

ENV MODEL_PATH=/models/efficientnet_cervix_best.h5
ENV PYTHONUNBUFFERED=1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]
