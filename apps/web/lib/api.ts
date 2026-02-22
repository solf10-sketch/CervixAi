/**
 * API client — web dashboard.
 *
 * Todas as chamadas de dados passam por /api/proxy/v1 (Next.js BFF).
 * O proxy lê o cookie httpOnly cervixai_token e adiciona o header
 * Authorization: Bearer no servidor — JS nunca toca no token.
 *
 * Login e logout usam seus próprios Route Handlers em /api/auth/*.
 */
import axios from 'axios';

const api = axios.create({
  baseURL: '/api/proxy/v1',
  timeout: 30_000,
});

// Sem interceptor de token: o proxy Next.js injeta o Bearer header server-side.

export interface Patient {
  id: string; full_name: string; cpf: string; date_of_birth: string;
  phone?: string; email?: string;
  medical_history: Record<string, unknown>; risk_factors: Record<string, unknown>;
  created_at: string; updated_at: string;
}

export interface AIResult {
  id: string; exam_id: string;
  risk_level: 'normal' | 'intermediary' | 'high' | 'inconclusive';
  confidence_score: number;
  class_probabilities: { normal: number; intermediary: number; high: number };
  model_version: string; inference_time_ms?: number;
  clinical_review?: string; reviewed_at?: string; created_at: string;
}

export interface Exam {
  id: string; patient_id: string; performed_by: string;
  image_url?: string; notes?: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  disclaimer_accepted: boolean; created_at: string; updated_at: string;
  ai_result?: AIResult;
}

export const authApi = {
  login: (email: string, password: string) =>
    fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw { response: { status: r.status, data } };
      return data as { ok: boolean; expires_in: number };
    }),

  logout: () =>
    fetch('/api/auth/logout', { method: 'POST' }).then(() => undefined),

  me: () =>
    api.get<{ id: string; email: string; full_name: string; role: string }>('/auth/me')
      .then((r) => r.data),
};

export const patientsApi = {
  list: (params?: { skip?: number; limit?: number; search?: string }) =>
    api.get<Patient[]>('/patients/', { params }).then((r) => r.data),
  get: (id: string) => api.get<Patient>(`/patients/${id}`).then((r) => r.data),
  exams: (id: string) => api.get<Exam[]>(`/patients/${id}/exams`).then((r) => r.data),
};

export const examsApi = {
  list: (params?: { skip?: number; limit?: number }) =>
    api.get<Exam[]>('/exams/', { params }).then((r) => r.data),
  get: (id: string) => api.get<Exam>(`/exams/${id}`).then((r) => r.data),
  review: (id: string, review: string) =>
    api.put<Exam>(`/exams/${id}/review`, { clinical_review: review }).then((r) => r.data),
};

export const reportsApi = {
  download: (examId: string) =>
    api.get(`/reports/${examId}`, { responseType: 'blob' }).then((r) => r.data as Blob),
};

export default api;
