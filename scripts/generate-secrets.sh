#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────
# CervixAI — Gerador de segredos para produção
# Gera um .env com valores aleatórios seguros.
# Uso:  bash scripts/generate-secrets.sh > .env
# ─────────────────────────────────────────────────────────────────
set -euo pipefail

gen() { openssl rand -base64 "${1:-32}" | tr -d '\n=/+' | head -c "${1:-32}"; }

cat <<EOF
# ─────────────────────────────────────────────────────────────────
# CervixAI — .env gerado em $(date -u '+%Y-%m-%dT%H:%M:%SZ')
# ATENÇÃO: Mantenha este arquivo fora do controle de versão!
# ─────────────────────────────────────────────────────────────────

# PostgreSQL
POSTGRES_HOST=postgres
POSTGRES_PORT=5432
POSTGRES_DB=cervixai
POSTGRES_USER=cervixai
POSTGRES_PASSWORD=$(gen 32)

# Redis
REDIS_URL=redis://redis:6379/0

# MinIO (S3-compatible)
MINIO_ENDPOINT=minio:9000
MINIO_ACCESS_KEY=cervixai_minio
MINIO_SECRET_KEY=$(gen 40)
MINIO_BUCKET_EXAMS=exams
MINIO_SECURE=false

# JWT
JWT_SECRET_KEY=$(gen 64)
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=7

# ML Service
ML_SERVICE_URL=http://ml-service:8001

# Backend
BACKEND_CORS_ORIGINS=["https://SEU_DOMINIO"]
ENVIRONMENT=production
LOG_LEVEL=WARNING

# Web (Next.js)
NEXT_PUBLIC_API_URL=https://SEU_DOMINIO/api/v1
FASTAPI_INTERNAL_URL=http://backend:8000
NEXTAUTH_SECRET=$(gen 64)
NEXTAUTH_URL=https://SEU_DOMINIO

# ─── Lembre-se de: ───────────────────────────────────────────────
# 1. Substituir SEU_DOMINIO pelo domínio real
# 2. Configurar certificado TLS real no nginx (Let's Encrypt)
# 3. Alterar MINIO_SECURE=true se MinIO estiver atrás de HTTPS
# 4. Revisar BACKEND_CORS_ORIGINS com as origens corretas
EOF
