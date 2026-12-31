// Carbon API client — fetch wrapper with a configurable API base.
// On the website the API is same-origin. Inside the mobile/desktop apps the
// frontend is bundled locally, so requests go to DEFAULT_API_BASE unless the
// user overrides it in the app (footer -> server settings), which is stored
// in localStorage under carbon_api_base. A build-time VITE_API_BASE_URL also
// works. This lets the server move to a new domain without rebuilding apps.
// Auth token lives in localStorage (carbon_token) and is sent as a Bearer header.
// Server errors arrive as { error: string } or { message: string } (Persian) and
// are re-thrown as Error so the UI can show them verbatim.

export type Role = 'user' | 'admin';
export type Category = 'gaming' | 'football' | 'news' | 'tech' | 'general';
export type VoicePreset = 'studio' | 'esports' | 'low-latency';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: number;
  lastSeenAt: number;
  banned: boolean;
}

export interface Article {
  id: string;
  title: string;
  summary: string;
  body: string;
  category: Category;
  coverUrl: string;
  authorName: string;
  authorId: string;
  createdAt: number;
  readMinutes: number;
  views: number;
  featured: boolean;
  commentCount: number;
  likeCount: number;
  likedByMe: boolean;
}

export interface ArticleComment {
  id: string;
  articleId: string;
  authorName: string;
  authorId: string;
  text: string;
  createdAt: number;
}

export interface VoiceParticipant {
  userId: string;
  name: string;
  role: Role;
  muted: boolean;
  adminMuted: boolean;
  deafened: boolean;
  speaking: boolean;
  joinedAt: number;
  lastSeenAt: number;
}

export interface VoiceGroup {
  id: string;
  name: string;
  topic: string;
  category: Category;
  createdBy: string;
  creatorId: string;
  createdAt: number;
  maxMembers: number;
  isLocked: boolean;
  preset: VoicePreset;
  participants: VoiceParticipant[];
}

export interface VoiceSignal {
  id: number;
  fromUserId: string;
  toUserId: string;
  kind: string;
  payload: unknown;
  createdAt: number;
}

export interface LoginLog {
  id: string;
  identifier: string;
  email: string;
  role: Role;
  status: string;
  note: string;
  createdAt: number;
}

export interface AdminOverview {
  stats: { users: number; articles: number; comments: number; voiceGroups: number; online: number };
  online: User[];
  users: (User & { articleCount: number })[];
  logs: LoginLog[];
  articles: Article[];
  groups: VoiceGroup[];
}

const TOKEN_KEY = 'carbon_token';
const API_BASE_KEY = 'carbon_api_base';
export const DEFAULT_API_BASE = 'https://carbon.nikancraft33.workers.dev';

function isBundledApp(): boolean {
  try {
    const w = window as unknown as Record<string, unknown>;
    return (
      window.location.protocol === 'file:' ||
      window.location.protocol === 'capacitor:' ||
      window.location.protocol === 'tauri:' ||
      !!w.Capacitor ||
      !!w.carbonDesktop ||
      // Capacitor serves the app from https://localhost (Android) /
      // capacitor://localhost (iOS); a plain localhost dev server has a port.
      (window.location.hostname === 'localhost' && !window.location.port)
    );
  } catch {
    return false;
  }
}

export function getApiBase(): string {
  try {
    const saved = localStorage.getItem(API_BASE_KEY);
    if (saved) return saved.replace(/\/+$/, '');
  } catch { /* ignore */ }
  const fromEnv = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  return isBundledApp() ? DEFAULT_API_BASE : '';
}

export function setApiBase(base: string | null): void {
  try {
    if (base && base.trim()) localStorage.setItem(API_BASE_KEY, base.trim().replace(/\/+$/, ''));
    else localStorage.removeItem(API_BASE_KEY);
  } catch { /* ignore */ }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable — session just won't persist */
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) headers.set('Content-Type', 'application/json');
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let res: Response;
  try {
    res = await fetch(`${getApiBase()}${path}`, { ...init, headers });
  } catch {
    throw new ApiError('ارتباط با سرور برقرار نشد. اتصال اینترنت خود را بررسی کنید.', 0);
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const obj = (data ?? {}) as { error?: unknown; message?: unknown };
    const msg =
      (typeof obj.error === 'string' && obj.error) ||
      (typeof obj.message === 'string' && obj.message) ||
      'خطایی در سرور رخ داد. کمی بعد دوباره تلاش کنید.';
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
const put = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'PUT', body: JSON.stringify(body) });
const del = <T>(path: string) => request<T>(path, { method: 'DELETE' });
const get = <T>(path: string) => request<T>(path);

export interface ArticleInput {
  title: string;
  summary: string;
  body: string;
  category: Category;
  coverUrl: string;
}

export const api = {
  // ---- auth ----
  register: (name: string, email: string, password: string) =>
    post<{ token: string; user: User }>('/api/auth/register', { name, email, password }),
  login: (email: string, password: string) =>
    post<{ token: string; user: User }>('/api/auth/login', { email, password }),
  adminLogin: (username: string, password: string) =>
    post<{ token: string; user: User }>('/api/auth/admin-login', { username, password }),
  logout: () => post<{ ok: boolean }>('/api/auth/logout'),
  me: () => get<{ user: User | null }>('/api/me'),

  // ---- articles ----
  listArticles: (params: { category?: string; q?: string; sort?: 'new' | 'views' } = {}) => {
    const qs = new URLSearchParams();
    if (params.category) qs.set('category', params.category);
    if (params.q) qs.set('q', params.q);
    if (params.sort) qs.set('sort', params.sort);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return get<{ articles: Article[] }>(`/api/articles${suffix}`);
  },
  createArticle: (input: ArticleInput) => post<{ article: Article }>('/api/articles', input),
  getArticle: (id: string) =>
    get<{ article: Article; comments: ArticleComment[] }>(`/api/articles/${encodeURIComponent(id)}`),
  viewArticle: (id: string) => post<{ ok: boolean }>(`/api/articles/${encodeURIComponent(id)}/view`),
  updateArticle: (id: string, input: ArticleInput) =>
    put<{ article: Article }>(`/api/articles/${encodeURIComponent(id)}`, input),
  deleteArticle: (id: string) => del<{ ok: boolean }>(`/api/articles/${encodeURIComponent(id)}`),
  likeArticle: (id: string) =>
    post<{ liked: boolean; likeCount: number }>(`/api/articles/${encodeURIComponent(id)}/like`),
  addComment: (id: string, text: string) =>
    post<{ comment: ArticleComment }>(`/api/articles/${encodeURIComponent(id)}/comments`, { text }),
  deleteComment: (id: string) => del<{ ok: boolean }>(`/api/comments/${encodeURIComponent(id)}`),

  // ---- voice ----
  listGroups: () => get<{ groups: VoiceGroup[] }>('/api/voice/groups'),
  createGroup: (input: { name: string; topic: string; category: Category; maxMembers: number; preset: VoicePreset }) =>
    post<{ group: VoiceGroup }>('/api/voice/groups', input),
  joinGroup: (id: string) =>
    post<{
      participants: VoiceParticipant[];
      self: { userId: string; adminMuted: boolean; present: boolean };
      signalCursor?: number;
    }>(`/api/voice/groups/${encodeURIComponent(id)}/join`),
  iceServers: () => get<{ iceServers: RTCIceServer[] }>('/api/voice/ice-servers'),
  leaveGroup: (id: string) => post<{ ok: boolean }>(`/api/voice/groups/${encodeURIComponent(id)}/leave`),
  heartbeat: (id: string, state: { muted: boolean; deafened: boolean; speaking: boolean }) =>
    post<{ participants: VoiceParticipant[]; self: { present: boolean; adminMuted: boolean } }>(
      `/api/voice/groups/${encodeURIComponent(id)}/heartbeat`,
      state,
    ),
  sendSignal: (id: string, toUserId: string, kind: string, payload: unknown) =>
    post<{ ok: boolean }>(`/api/voice/groups/${encodeURIComponent(id)}/signals`, { toUserId, kind, payload }),
  pollSignals: (id: string, since: number) =>
    get<{ signals: VoiceSignal[] }>(`/api/voice/groups/${encodeURIComponent(id)}/signals?since=${since}`),
  muteParticipant: (groupId: string, userId: string, muted: boolean) =>
    post<{ ok: boolean }>(
      `/api/voice/groups/${encodeURIComponent(groupId)}/participants/${encodeURIComponent(userId)}/mute`,
      { muted },
    ),
  kickParticipant: (groupId: string, userId: string) =>
    post<{ ok: boolean }>(
      `/api/voice/groups/${encodeURIComponent(groupId)}/participants/${encodeURIComponent(userId)}/kick`,
    ),

  // ---- admin ----
  adminOverview: () => get<AdminOverview>('/api/admin/overview'),
  banUser: (id: string, banned: boolean) =>
    post<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}/ban`, { banned }),
  setUserRole: (id: string, role: Role) =>
    post<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}/role`, { role }),
  deleteUser: (id: string) => del<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}`),
  featureArticle: (id: string, featured: boolean) =>
    post<{ ok: boolean }>(`/api/admin/articles/${encodeURIComponent(id)}/feature`, { featured }),
  lockGroup: (id: string, locked: boolean) =>
    post<{ ok: boolean }>(`/api/admin/voice/groups/${encodeURIComponent(id)}/lock`, { locked }),
  deleteGroup: (id: string) => del<{ ok: boolean }>(`/api/admin/voice/groups/${encodeURIComponent(id)}`),
  changePassword: (currentPassword: string, newPassword: string) =>
    post<{ ok: boolean }>('/api/admin/change-password', { currentPassword, newPassword }),
};
