/**
 * CervixAI API client with Axios + JWT interceptors.
 * Automatically refreshes access token on 401.
 */
import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:80/api/v1';

const STORAGE_KEYS = {
  ACCESS_TOKEN: 'cervixai_access_token',
  REFRESH_TOKEN: 'cervixai_refresh_token',
} as const;

// ── Token storage helpers ────────────────────────────────────
export const tokenStorage = {
  async getAccess(): Promise<string | null> {
    return SecureStore.getItemAsync(STORAGE_KEYS.ACCESS_TOKEN);
  },
  async getRefresh(): Promise<string | null> {
    return SecureStore.getItemAsync(STORAGE_KEYS.REFRESH_TOKEN);
  },
  async setTokens(access: string, refresh: string): Promise<void> {
    await Promise.all([
      SecureStore.setItemAsync(STORAGE_KEYS.ACCESS_TOKEN, access),
      SecureStore.setItemAsync(STORAGE_KEYS.REFRESH_TOKEN, refresh),
    ]);
  },
  async clear(): Promise<void> {
    await Promise.all([
      SecureStore.deleteItemAsync(STORAGE_KEYS.ACCESS_TOKEN),
      SecureStore.deleteItemAsync(STORAGE_KEYS.REFRESH_TOKEN),
    ]);
  },
};

// ── Create Axios instance ────────────────────────────────────
const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor: attach access token ─────────────────
api.interceptors.request.use(async (config) => {
  const token = await tokenStorage.getAccess();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Response interceptor: auto-refresh on 401 ────────────────
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: string) => void;
  reject: (err: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(token!);
  });
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers = {
            ...originalRequest.headers,
            Authorization: `Bearer ${token}`,
          };
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = await tokenStorage.getRefresh();
        if (!refreshToken) throw new Error('No refresh token');

        const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refresh_token: refreshToken,
        });

        await tokenStorage.setTokens(data.access_token, data.refresh_token);
        processQueue(null, data.access_token);

        originalRequest.headers = {
          ...originalRequest.headers,
          Authorization: `Bearer ${data.access_token}`,
        };
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        await tokenStorage.clear();
        // Redirect to login — handled by authStore subscriber
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// ── Typed API helpers ────────────────────────────────────────
export interface LoginPayload { email: string; password: string }
export interface TokenResponse { access_token: string; refresh_token: string; expires_in: number }
export interface Patient {
  id: string; full_name: string; cpf: string;
  date_of_birth: string; phone?: string; email?: string;
  medical_history: Record<string, unknown>; risk_factors: Record<string, unknown>;
  created_at: string; updated_at: string;
}
export interface AIResult {
  id: string; exam_id: string; risk_level: 'normal' | 'intermediary' | 'high' | 'inconclusive';
  confidence_score: number; class_probabilities: { normal: number; intermediary: number; high: number };
  model_version: string; inference_time_ms?: number; clinical_review?: string; reviewed_at?: string;
}
export interface Exam {
  id: string; patient_id: string; performed_by: string;
  image_url?: string; notes?: string; status: 'pending' | 'processing' | 'completed' | 'failed';
  disclaimer_accepted: boolean; created_at: string; updated_at: string; ai_result?: AIResult;
}

export const authApi = {
  login: (payload: LoginPayload) =>
    api.post<TokenResponse>('/auth/login', payload).then((r) => r.data),
  logout: (refreshToken: string) =>
    api.post('/auth/logout', { refresh_token: refreshToken }),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const patientsApi = {
  list: (params?: { skip?: number; limit?: number; search?: string }) =>
    api.get<Patient[]>('/patients/', { params }).then((r) => r.data),
  get: (id: string) => api.get<Patient>(`/patients/${id}`).then((r) => r.data),
  create: (data: Omit<Patient, 'id' | 'created_at' | 'updated_at'>) =>
    api.post<Patient>('/patients/', data).then((r) => r.data),
  exams: (id: string) => api.get<Exam[]>(`/patients/${id}/exams`).then((r) => r.data),
};

export const examsApi = {
  upload: (formData: FormData) =>
    api.post<Exam>('/exams/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => r.data),
  get: (id: string) => api.get<Exam>(`/exams/${id}`).then((r) => r.data),
  review: (id: string, clinicalReview: string) =>
    api.put<Exam>(`/exams/${id}/review`, { clinical_review: clinicalReview }).then((r) => r.data),
};

export const reportsApi = {
  /** Downloads the PDF report as an ArrayBuffer (use with expo-file-system). */
  download: (examId: string) =>
    api.get(`/reports/${examId}`, { responseType: 'arraybuffer' }).then((r) => r.data as ArrayBuffer),
};

export default api;
