# CervixAI — Contexto de Desenvolvimento para Claude

## Visão geral
Sistema fullstack de triagem cervical com IA (EfficientNetB0).
Desenvolvido em sessões colaborativas com Claude Code.

---

## Stack

| Camada | Tecnologia |
|--------|------------|
| Mobile | Expo SDK 54 + Expo Router v6 |
| Web Dashboard | Next.js 14 + Tailwind CSS |
| Backend API | FastAPI 0.115 + SQLAlchemy 2.0 async |
| ML Service | FastAPI + TensorFlow 2.15 + EfficientNetB0 |
| Banco de dados | PostgreSQL 16 |
| Object Storage | MinIO |
| Cache | Redis 7 |
| Auth | JWT HS256 (access 30min + refresh 7d) |
| PDF | ReportLab |

---

## Como rodar o projeto

```bash
# 1. Subir todos os serviços Docker
cd infrastructure
docker compose up --build

# 2. Iniciar o app mobile (Expo Go SDK 54)
cd apps/mobile
npx expo start --lan --port 8082

# Login padrão
# email: admin@cervixai.com
# senha: Admin@123
```

**IP da máquina de desenvolvimento:** `192.168.0.58`
**URL da API no .env mobile:** `http://192.168.0.58/api/v1`
**Porta Metro:** 8082 (8081 pode estar ocupada — usar --port 8082)

---

## Status dos serviços Docker

Todos os containers estão healthy e rodando:
- `cervixai-postgres` — porta 5432
- `cervixai-redis` — porta 6379
- `cervixai-minio` — portas 9000/9001
- `cervixai-ml-service` — porta 8001
- `cervixai-backend` — porta 8000
- `cervixai-nginx` — portas 80/443
- `cervixai-web` — porta 3000

---

## O que já foi implementado (sessões anteriores)

### Sessão 1 — Correção de bugs mobile
- `app/(auth)/_layout.tsx` — **CRIADO** (estava faltando, causava tela branca)
- `app/(tabs)/history.tsx` — try-catch em `loadPatientExams` + estado `examErrors`
- `app/_layout.tsx` — dependências corrigidas nos `useEffect`
- `app/(tabs)/capture.tsx` — distinção de erros de upload (413, 401, sem rede)
- `stores/authStore.ts` — `console.warn` no erro de logout
- `app.json` — adicionado `splash.image`

### Sessão 2 — Watermark nas imagens de exame
- `services/backend/app/services/watermark.py` — **CRIADO**
  - Usa Pillow 10 (`ImageFont.load_default(size=N)`) sem dependências externas
  - Faixa azul `#1e3a5f` no topo da imagem com: `CervixAI | <nome> | DD/MM/YYYY HH:MM:SS`
- `services/backend/app/api/v1/exams.py` — aceita `patient_name` e `captured_at` no upload, aplica watermark antes do MinIO
- `app/(tabs)/capture.tsx` — **REESCRITO**
  - Novo modo `preview` após captura (câmera ou galeria)
  - Overlay visual do watermark na tela de preview
  - Envia `patient_name` e `captured_at` no FormData
- `components/DisclaimerModal.tsx` — removido `presentationStyle="pageSheet"` incompatível
- `app/(tabs)/capture.tsx` — `MediaTypeOptions` → `MediaType` (API atualizada)

### Sessão 4 — Tela de paciente completa
- `app/patient/[id].tsx` — **REESCRITO**
  - `NewPatientForm`: formatação de telefone `(XX) XXXXX-XXXX`, tratamento de conflito CPF 409
  - `PatientDetailScreen`: miniaturas de imagem (56×44px) nos cards de exame
  - Botão **"+ Novo Exame"** agora passa `patientId` como parâmetro para a tela de captura
- `app/(tabs)/capture.tsx` — lê parâmetro `patientId` da URL e pré-seleciona a paciente automaticamente (via `patientsApi.get`)

### Sessão 8 — Correção de roteamento nginx para BFF + fix do cookie Secure
- `infrastructure/nginx/nginx.conf` — adicionados blocos `location /api/auth/` e `location /api/proxy/` **antes** do bloco genérico `location /api/` em ambos os server blocks (HTTP e HTTPS):
  - `/api/auth/` → encaminha para `web` (Next.js BFF) com rate limit `api_auth`
  - `/api/proxy/` → encaminha para `web` (Next.js BFF) com rate limit `api_general`
  - `/api/v1/auth/` e `/api/v1/` continuam indo direto ao `backend` (FastAPI) — usado pelo app mobile
  - **Causa do bug**: o bloco genérico `/api/` capturava todas as rotas BFF do Next.js, retornando 404 do FastAPI
  - **Aplicação sem rebuild**: `docker cp nginx.conf cervixai-nginx:/etc/nginx/nginx.conf && nginx -s reload`
- `apps/web/app/api/auth/login/route.ts` — corrigido flag `Secure` nos cookies:
  - **Bug**: `secure: process.env.NODE_ENV === 'production'` → sempre `true` porque `next start` roda com `NODE_ENV=production`; browser rejeita silenciosamente cookies `Secure` em HTTP, impedindo o login
  - **Fix**: `secure: req.headers.get('x-forwarded-proto') === 'https'` — detecta protocolo real via header injetado pelo nginx; HTTP → `secure: false`, HTTPS → `secure: true`
- **Testado e validado (browser + curl)**:
  - `POST /api/auth/login` → 200, seta `cervixai_token` (httpOnly, sem Secure em HTTP) + `cervixai_authenticated`
  - `GET /api/proxy/v1/auth/me` (com cookie) → 200, dados do usuário
  - `POST /api/auth/logout` → 200, expira ambos os cookies (`Expires: 01 Jan 1970`)
  - `GET /api/proxy/v1/auth/me` (pós-logout) → 403 `"Not authenticated"`
  - Login via browser (`http://localhost/login`) → redirecionamento para dashboard ✅

### Sessão 7 — JWT em httpOnly cookie (BFF pattern) + segredos de produção
- `apps/web/app/api/auth/login/route.ts` — **CRIADO**: Route Handler que chama FastAPI e seta dois cookies:
  - `cervixai_token` (httpOnly=true) — JWT inacessível ao JS
  - `cervixai_authenticated=1` (httpOnly=false) — flag de estado para o client
- `apps/web/app/api/auth/logout/route.ts` — **CRIADO**: limpa ambos os cookies
- `apps/web/app/api/proxy/[...path]/route.ts` — **CRIADO**: proxy catch-all que lê o cookie httpOnly server-side e injeta `Authorization: Bearer` antes de encaminhar ao FastAPI
- `apps/web/lib/session.ts` — **REESCRITO**: lê apenas a flag `cervixai_authenticated`; `saveToken` é no-op; `clearToken` limpa a flag do client
- `apps/web/lib/api.ts` — **REESCRITO**: baseURL → `/api/proxy/v1`; login/logout usam fetch direto; sem interceptor de token no cliente
- `apps/web/app/login/page.tsx` — remove `saveToken` (não mais necessário)
- `apps/web/app/(dashboard)/layout.tsx` — logout chama `authApi.logout()` + `clearToken()`
- `infrastructure/docker-compose.yml` — add `FASTAPI_INTERNAL_URL=http://backend:8000` ao serviço web
- `scripts/generate-secrets.sh` — **CRIADO**: gera `.env` com segredos aleatórios via `openssl rand`
- `services/backend/app/core/config.py` — validação em startup: aborta se `ENVIRONMENT=production` e segredos padrão ainda em uso

### Sessão 6 — HTTPS, CSP e hardening do nginx
- `infrastructure/nginx/Dockerfile` — **CRIADO**: gera cert autoassinado RSA 2048 / 10 anos com openssl no build
- `infrastructure/nginx/nginx.conf` — **REESCRITO**:
  - `Content-Security-Policy` header adicionado (mitigação de XSS + clickjacking via `frame-ancestors 'none'`)
  - Bloco HTTPS na porta 443: TLS 1.2/1.3, ciphers HIGH, `ssl_session_cache`, HSTS (`Strict-Transport-Security`)
  - Porta 80 mantida para compatibilidade com app mobile (Expo Go não confia em certs autoassinados)
  - Rate limiting preservado: 60r/m geral, 10r/m auth, 5r/m upload
- `infrastructure/docker-compose.yml` — nginx usa `build: context: ./nginx` em vez de `image: nginx:alpine`
- **Nota produção**: substituir cert autoassinado por Let's Encrypt; forçar HTTP→HTTPS redirect no bloco porta 80

### Sessão 5 — Correções backend/ML (qualidade e segurança)
- `services/backend/app/schemas/exam.py` — `status: str` substituído por `ExamStatus = Literal["pending","processing","completed","failed"]` em `ExamOut` e `ExamStatusOut`
- `services/ml-service/app/main.py` — limite de 20 MB no endpoint `/predict` (HTTP 413 com mensagem informativa)
- `services/ml-service/app/model/predictor.py` — flag `_is_trained` (True apenas com modelo real); campo `warning` adicionado ao resultado quando modelo não está treinado
- `services/backend/app/api/v1/auth.py` — limpeza automática de tokens expirados/revogados no login ("piggyback cleanup" via `DELETE ... WHERE expires_at < now OR revoked = true`)

### Sessão 3 — Imagens no histórico, resultado e laudo PDF
- `services/backend/app/api/v1/patients.py` — refresh de `image_url` (presigned 2h) na listagem de exames da paciente
- `services/backend/app/api/v1/exams.py` — refresh de `image_url` no endpoint de exame único
- `services/backend/app/services/pdf_service.py` — imagem embutida no PDF (seção "Imagem do Exame" antes do resultado da IA)
- `services/backend/app/api/v1/reports.py` — baixa imagem do MinIO e passa para o PDF
- `apps/mobile/services/api.ts` — adicionado `reportsApi.download(examId)`
- `apps/mobile/app/(tabs)/results.tsx` — **REESCRITO**
  - Exibe imagem do exame em card
  - Botão "Baixar Laudo PDF" com `expo-file-system` + `expo-sharing`
- `apps/mobile/app/(tabs)/history.tsx` — miniaturas de imagem (52×40px) em cada exame do histórico

---

## Problemas conhecidos / próximos passos

### Alta prioridade
- [x] **Segurança**: senhas padrão no `.env` — `config.py` aborta em produção se detectar `changeme_*`; `scripts/generate-secrets.sh` gera segredos via openssl
- [x] **Segurança**: XSS no web app — mitigado com `Content-Security-Policy` header no nginx (CSP + `frame-ancestors 'none'`)
  - Token migrado de `sessionStorage` para httpOnly cookie via BFF pattern (Sessão 7)
- [x] **Infraestrutura**: HTTPS no nginx — cert autoassinado no Dockerfile; produção precisa de Let's Encrypt/CA
  - `infrastructure/nginx/Dockerfile` — gera cert RSA 2048 com openssl
  - `infrastructure/nginx/nginx.conf` — bloco SSL na porta 443 (TLS 1.2/1.3, HSTS)
  - `infrastructure/docker-compose.yml` — nginx agora usa `build:` em vez de `image:`
- ~~**Backend**: `flush()` ao invés de `commit()` em `auth.py`~~ — investigado: `get_db()` auto-commita, seguro

### Média prioridade
- [x] **ML Service**: modelo não treinado → agora expõe `_is_trained` flag e adiciona campo `warning` no resultado (`predictor.py`)
- [x] **ML Service**: validação de tamanho de arquivo — limite de 20 MB em `/predict` (`main.py`)
- [x] **Backend**: tokens de refresh expirados — limpeza automática ("piggyback") no login (`auth.py`)
- [x] **Backend**: rate limiting — já estava implementado no nginx.conf (60r/m geral, 10r/m auth, 5r/m upload)

### Baixa prioridade
- [x] **Mobile**: tela de cadastro e detalhe de paciente completas (`/patient/[id].tsx`)
- [ ] **Mobile**: tela de detalhes da paciente (`/patient/[id]`) não tem conteúdo verificado
- [x] **Backend**: `status: str` em `schemas/exam.py` → `Literal["pending","processing","completed","failed"]`

---

## Arquitetura de imagens

```
Mobile captura foto
  └─> tela de preview com overlay (React Native View)
  └─> confirma → POST /exams/upload
        ├─ FormData: file, patient_id, patient_name, captured_at, disclaimer_accepted
        └─ Backend:
              1. apply_exam_watermark() — Pillow embute texto nos pixels
              2. MinIO: exams/{patient_id}/{uuid}.jpg
              3. DB: image_key (path MinIO), image_url (presigned 24h)

Listagem de exames (GET /patients/{id}/exams)
  └─> Backend regenera presigned URL (2h) de cada exame antes de retornar

Tela de resultados (results.tsx)
  └─> Image source={{ uri: exam.image_url }}
  └─> Botão "Baixar Laudo PDF":
        ├─ GET /reports/{exam_id}
        ├─ Backend: download MinIO → Pillow watermark → ReportLab PDF
        └─ expo-file-system + expo-sharing

PDF do laudo contém:
  1. Cabeçalho CervixAI
  2. Aviso médico obrigatório (CFM/Lei 13.787/2018)
  3. Dados da paciente
  4. IMAGEM DO EXAME (seção nova)
  5. Resultado da IA (badge colorido + tabela de probabilidades)
  6. Observações + revisão clínica
  7. Assinatura do médico
```

---

## Treinamento do modelo ML

```bash
# O modelo NÃO está treinado — usa pesos aleatórios em dev!
# Para treinar com dataset real:
kaggle competitions download -c intel-mobileodt-cervical-cancer-screening
unzip intel-mobileodt-cervical-cancer-screening.zip -d services/ml-service/data/intel-mobileodt/
cd services/ml-service
python training/train.py --data-dir ./data/intel-mobileodt/train --output-dir ./models
# Modelo salvo em: services/ml-service/models/efficientnet_cervix_best.h5
```

---

## Convenções do projeto

- **Cores principais**: `#1e3a5f` (azul escuro), `#93c5fd` (azul claro), `#f8fafc` (fundo)
- **Risco**: normal=verde, intermediário=amarelo, alto=vermelho, inconclusivo=cinza
- **Disclaimer**: obrigatório em 3 pontos — modal mobile, banner de resultado, PDF
- **CPF**: mascarado nos PDFs (`XXX.XXX.XXX-XX`)
- **Idioma**: português brasileiro em toda a UI
