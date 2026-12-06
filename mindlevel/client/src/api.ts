import type { UserProfile } from './types';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

function buildApiUrl(path: string): string {
  if (!API_BASE_URL) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

const TOKEN_KEY = 'mindlevel_auth_token';
let cachedUser: UserProfile | null = null;

type AuthListener = (event: { type: 'expired' | 'logout' | 'user'; user: UserProfile | null }) => void;
const listeners = new Set<AuthListener>();

export function subscribeAuthEvents(fn: AuthListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emitAuthEvent(event: { type: 'expired' | 'logout' | 'user'; user: UserProfile | null }) {
  listeners.forEach((fn) => fn(event));
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string, rememberMe = true) {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  if (rememberMe) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
  }
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  cachedUser = null;
}

export function setCachedUser(user: UserProfile | null) {
  cachedUser = user;
  emitAuthEvent({ type: 'user', user });
}

export function getCachedUser(): UserProfile | null {
  return cachedUser;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  { handleAuthFailure = true }: { handleAuthFailure?: boolean } = {}
): Promise<T> {
  const token = getStoredToken();
  const isAuthEndpoint = path.startsWith('/api/auth/');

  if (!token && !isAuthEndpoint) {
    if (handleAuthFailure) {
      clearStoredToken();
      emitAuthEvent({ type: 'expired', user: null });
    }
    throw new Error('Authentication required. Please sign in.');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(buildApiUrl(path), { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && !isAuthEndpoint) {
    clearStoredToken();
    if (handleAuthFailure) {
      emitAuthEvent({ type: 'expired', user: null });
    }
    throw new Error(data.error || 'Your session has expired. Please sign in again.');
  }

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function restoreSession(): Promise<UserProfile | null> {
  const token = getStoredToken();
  if (!token) {
    cachedUser = null;
    return null;
  }
  if (cachedUser) {
    return cachedUser;
  }
  try {
    const prof = await request<{ user: UserProfile }>('/api/profile', {}, { handleAuthFailure: false });
    cachedUser = prof.user;
    return prof.user;
  } catch {
    clearStoredToken();
    return null;
  }
}

export const api = {
  restoreSession,
  login: async (payload: { identifier: string; password: string; rememberMe?: boolean }) => {
    const res = await request<{ token: string; user: UserProfile; rememberMe: boolean }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredToken(res.token, payload.rememberMe !== false);
    setCachedUser(res.user);
    return res.user;
  },
  register: async (payload: {
    fullName: string;
    email: string;
    password: string;
    username?: string;
    trainingGoal?: string;
  }) => {
    const res = await request<{ ok: boolean; message: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res;
  },
  forgotPassword: (email: string) =>
    request<{
      ok: boolean;
      message: string;
      expiresInMinutes: number;
      emailDeliveryConfigured: boolean;
      previewResetToken?: string;
    }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  verifyResetToken: (token: string) =>
    request<{ valid: boolean; email: string }>('/api/auth/verify-reset-token', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
  resetPassword: (payload: { token: string; newPassword: string }) =>
    request<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: async () => {
    try {
      await fetch(buildApiUrl('/api/auth/logout'), { method: 'POST' });
    } catch {
      // ignore network error on stateless logout
    }
    clearStoredToken();
    emitAuthEvent({ type: 'logout', user: null });
  },
  getProfile: async () => {
    const res = await request<any>('/api/profile');
    if (res.user) setCachedUser(res.user);
    return res;
  },
  updateProfile: async (payload: { displayName?: string; email?: string; trainingGoal?: string }) => {
    const res = await request<{ user: UserProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    setCachedUser(res.user);
    return res;
  },
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean; message: string }>('/api/profile/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getDashboard: async () => {
    const res = await request<any>('/api/dashboard');
    if (res.user) setCachedUser(res.user);
    return res;
  },
  getLevels: () => request<any>('/api/levels'),
  startLevel: (levelNumber?: number) =>
    request<any>('/api/game/start-level', {
      method: 'POST',
      body: JSON.stringify({ levelNumber }),
    }),
  submitAnswer: async (payload: {
    sessionId: number;
    challengeIndex: number;
    selectedAnswer: string;
    responseTimeMs: number;
    challengeToken?: string | null;
  }) => {
    const res = await request<any>('/api/game/submit-answer', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.user) setCachedUser(res.user);
    return res;
  },
  completeSession: async (sessionId: number) => {
    const res = await request<any>('/api/game/complete-session', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    });
    if (res.user) setCachedUser(res.user);
    return res;
  },
  getReport: async (sessionId?: number | null) => {
    const res = await request<any>(sessionId ? `/api/report?sessionId=${sessionId}` : '/api/report');
    if (res.user) setCachedUser(res.user);
    return res;
  },
  seedDemo: async () => {
    const res = await request<any>('/api/demo/seed', { method: 'POST', body: JSON.stringify({}) });
    if (res.user) setCachedUser(res.user);
    return res;
  },
  clearDemo: async () => {
    const res = await request<any>('/api/demo/clear', { method: 'POST', body: JSON.stringify({}) });
    if (res.user) setCachedUser(res.user);
    return res;
  },
};
