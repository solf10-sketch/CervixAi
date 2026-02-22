# CervixAI — Sistema de Triagem Cervical com IA

Sistema fullstack para auxiliar profissionais de saúde na triagem do câncer cervical usando EfficientNetB0.

> **⚠ AVISO MÉDICO:** Este sistema utiliza IA como ferramenta auxiliar de triagem. Os resultados NÃO constituem diagnóstico médico e NÃO substituem a avaliação clínica de profissional habilitado. Decisão diagnóstica e terapêutica é de responsabilidade exclusiva do médico assistente (CFM / Lei 13.787/2018).

---

## Stack

| Camada | Tecnologia |
|--------|------------|
| Mobile | Expo SDK 52 + Expo Router v4 |
| Web Dashboard | Next.js 14 + Tailwind CSS |
| Backend API | FastAPI 0.115 + SQLAlchemy 2.0 async |
| ML Service | FastAPI + TensorFlow 2.15 + EfficientNetB0 |
| Banco de dados | PostgreSQL 16 |
| Object Storage | MinIO |
| Cache | Redis 7 |
| Auth | JWT HS256 (access 30min + refresh 7d) |
| PDF | ReportLab (server) + @react-pdf/renderer (preview) |

---

## Início Rápido

### 1. Configurar variáveis de ambiente

```bash
cp .env.example .env
# Edite o .env com suas credenciais
```

### 2. Subir todos os serviços

```bash
cd infrastructure
docker compose up --build
```

### 3. Verificar serviços

| Serviço | URL |
|---------|-----|
| Backend API | http://localhost:8000/docs |
| ML Service | http://localhost:8001/docs |
| Web Dashboard | http://localhost:3000 |
| MinIO Console | http://localhost:9001 |

### 4. Login padrão

```
E-mail: admin@cervixai.com
Senha:  Admin@123
```

---

## Treinamento do Modelo ML

```bash
# 1. Baixar dataset Intel MobileODT (Kaggle)
kaggle competitions download -c intel-mobileodt-cervical-cancer-screening
unzip intel-mobileodt-cervical-cancer-screening.zip -d services/ml-service/data/intel-mobileodt/

# 2. Treinar EfficientNetB0 (2 fases)
cd services/ml-service
python training/train.py --data-dir ./data/intel-mobileodt/train --output-dir ./models

# 3. O modelo é salvo em: services/ml-service/models/efficientnet_cervix_best.h5
```

---

## Verificação End-to-End

```bash
# 1. Login
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@cervixai.com","password":"Admin@123"}'

# 2. Cadastrar paciente
curl -X POST http://localhost:8000/api/v1/patients/ \
  -H "Authorization: Bearer <access_token>" \
  -H "Content-Type: application/json" \
  -d '{"full_name":"Paciente Teste","cpf":"12345678901","date_of_birth":"1990-01-01"}'

# 3. Upload de exame
curl -X POST http://localhost:8000/api/v1/exams/upload \
  -H "Authorization: Bearer <access_token>" \
  -F "patient_id=<patient_id>" \
  -F "disclaimer_accepted=true" \
  -F "file=@colposcopy_image.jpg"

# 4. Polling de resultado (~2s)
curl http://localhost:8000/api/v1/exams/<exam_id> \
  -H "Authorization: Bearer <access_token>"

# 5. Baixar PDF
curl http://localhost:8000/api/v1/reports/<exam_id> \
  -H "Authorization: Bearer <access_token>" \
  -o laudo.pdf
```

---

## Estrutura de Diretórios

```
cervix-ai/
├── apps/
│   ├── mobile/          # Expo Router (React Native)
│   └── web/             # Next.js 14 Dashboard
├── services/
│   ├── backend/         # FastAPI + SQLAlchemy
│   └── ml-service/      # TensorFlow + EfficientNetB0
└── infrastructure/
    ├── docker-compose.yml
    ├── postgres/init.sql
    └── nginx/nginx.conf
```

---

## Classes de Risco

| Classe | Risco | Mapeamento MobileODT |
|--------|-------|----------------------|
| normal | Baixo | Type 1 — zona totalmente visível |
| intermediary | Intermediário | Type 2 — zona parcialmente visível |
| high | Alto | Type 3 — zona não visível |
| inconclusive | — | Confiança < 50% |

---

## Compliance

- **LGPD**: CPF mascarado nos PDFs, dados armazenados em PostgreSQL com acesso controlado por JWT.
- **CFM**: Disclaimer obrigatório em 3 pontos (modal mobile, banner de resultados, PDF).
- **Lei 13.787/2018**: Prontuário eletrônico — cada exame registra o profissional e aceite do disclaimer.
