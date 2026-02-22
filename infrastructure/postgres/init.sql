-- =========================================================
-- CervixAI — PostgreSQL 16 Schema
-- Run automatically on first container start
-- =========================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";  -- For text search on names

-- ─────────────────────────────────────────────────────────
-- ENUMS
-- ─────────────────────────────────────────────────────────
CREATE TYPE user_role AS ENUM ('physician', 'nurse', 'admin');

CREATE TYPE exam_status AS ENUM (
    'pending',
    'processing',
    'completed',
    'failed'
);

CREATE TYPE risk_level AS ENUM (
    'normal',
    'intermediary',
    'high',
    'inconclusive'
);

-- ─────────────────────────────────────────────────────────
-- USERS (health professionals)
-- ─────────────────────────────────────────────────────────
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email           VARCHAR(255) UNIQUE NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    full_name       VARCHAR(255) NOT NULL,
    crm_coren       VARCHAR(50),          -- CRM for physicians, COREN for nurses
    role            user_role NOT NULL DEFAULT 'physician',
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users (email);
CREATE INDEX idx_users_role  ON users (role);

-- ─────────────────────────────────────────────────────────
-- PATIENTS
-- ─────────────────────────────────────────────────────────
CREATE TABLE patients (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name       VARCHAR(255) NOT NULL,
    cpf             CHAR(11) UNIQUE NOT NULL,   -- Brazilian tax ID (digits only)
    date_of_birth   DATE NOT NULL,
    phone           VARCHAR(20),
    email           VARCHAR(255),
    medical_history JSONB NOT NULL DEFAULT '{}',
    risk_factors    JSONB NOT NULL DEFAULT '{}',
    created_by      UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_patients_cpf       ON patients (cpf);
CREATE INDEX idx_patients_full_name ON patients USING gin (full_name gin_trgm_ops);
CREATE INDEX idx_patients_created_by ON patients (created_by);

-- ─────────────────────────────────────────────────────────
-- EXAMS
-- ─────────────────────────────────────────────────────────
CREATE TABLE exams (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id      UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    performed_by    UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    image_url       TEXT,                       -- Public/pre-signed URL
    image_key       TEXT,                       -- MinIO object key
    image_size_bytes BIGINT,
    notes           TEXT,
    status          exam_status NOT NULL DEFAULT 'pending',
    disclaimer_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    disclaimer_accepted_at TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_exams_patient_id   ON exams (patient_id);
CREATE INDEX idx_exams_performed_by ON exams (performed_by);
CREATE INDEX idx_exams_status       ON exams (status);
CREATE INDEX idx_exams_created_at   ON exams (created_at DESC);

-- ─────────────────────────────────────────────────────────
-- AI RESULTS
-- ─────────────────────────────────────────────────────────
CREATE TABLE ai_results (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    exam_id             UUID UNIQUE NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    risk_level          risk_level NOT NULL,
    confidence_score    NUMERIC(5, 4) NOT NULL CHECK (confidence_score BETWEEN 0 AND 1),
    class_probabilities JSONB NOT NULL,
    -- {"normal": 0.xx, "intermediary": 0.xx, "high": 0.xx}
    model_version       VARCHAR(50) NOT NULL DEFAULT '1.0.0',
    inference_time_ms   INTEGER,
    clinical_review     TEXT,               -- physician's clinical notes
    reviewed_by         UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_results_exam_id    ON ai_results (exam_id);
CREATE INDEX idx_ai_results_risk_level ON ai_results (risk_level);

-- ─────────────────────────────────────────────────────────
-- REFRESH TOKENS (JWT session management)
-- ─────────────────────────────────────────────────────────
CREATE TABLE refresh_tokens (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  VARCHAR(255) UNIQUE NOT NULL,   -- SHA-256 of the actual token
    expires_at  TIMESTAMPTZ NOT NULL,
    revoked     BOOLEAN NOT NULL DEFAULT FALSE,
    user_agent  TEXT,
    ip_address  INET,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user_id    ON refresh_tokens (user_id);
CREATE INDEX idx_refresh_tokens_token_hash ON refresh_tokens (token_hash);
CREATE INDEX idx_refresh_tokens_expires_at ON refresh_tokens (expires_at);

-- ─────────────────────────────────────────────────────────
-- TRIGGER: auto-update updated_at on all tables
-- ─────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_patients_updated_at
    BEFORE UPDATE ON patients
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_exams_updated_at
    BEFORE UPDATE ON exams
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─────────────────────────────────────────────────────────
-- SEED: default admin user
-- Password: Admin@123 (bcrypt — change before production!)
-- ─────────────────────────────────────────────────────────
INSERT INTO users (email, hashed_password, full_name, crm_coren, role)
VALUES (
    'admin@cervixai.com',
    '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',
    'Admin CervixAI',
    'CRM-00000',
    'admin'
)
ON CONFLICT (email) DO NOTHING;
