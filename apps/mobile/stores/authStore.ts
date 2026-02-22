import { create } from 'zustand';
import { authApi, tokenStorage } from '../services/api';

interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  crm_coren?: string;
  role: string;
}

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  loadUser: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const tokens = await authApi.login({ email, password });
      await tokenStorage.setTokens(tokens.access_token, tokens.refresh_token);
      const user = await authApi.me();
      set({ user, isAuthenticated: true, isLoading: false });
    } catch (err: any) {
      const message = err?.response?.data?.detail ?? 'Login failed. Check your credentials.';
      set({ error: message, isLoading: false });
    }
  },

  logout: async () => {
    const refreshToken = await tokenStorage.getRefresh();
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch (err) {
        // Servidor indisponível — limpa tokens locais mesmo assim
        console.warn('[authStore] logout remoto falhou:', err);
      }
    }
    await tokenStorage.clear();
    set({ user: null, isAuthenticated: false });
  },

  loadUser: async () => {
    set({ isLoading: true });
    const accessToken = await tokenStorage.getAccess();
    if (!accessToken) {
      set({ isAuthenticated: false, isLoading: false });
      return;
    }
    try {
      const user = await authApi.me();
      set({ user, isAuthenticated: true, isLoading: false });
    } catch {
      await tokenStorage.clear();
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },

  clearError: () => set({ error: null }),
}));
