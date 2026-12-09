import { API_URL } from './config';
import type {
  AdminDiscount, AdminStatus, AuthResponse, Business, BusinessAccount, Category, DiscountDetail,
  DiscountInput, DiscountSummary, NewDiscount, User,
} from './types';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

type Options = { method?: string; body?: unknown; token?: string | null; signal?: AbortSignal };

async function request<T>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    });
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') throw e;
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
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
    const message = (data as { error?: string } | null)?.error ?? `Request failed (${res.status})`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}

const q = encodeURIComponent;

export const api = {
  // ---- public
  categories: (signal?: AbortSignal) => request<Category[]>('/categories', { signal }),
  cities: (signal?: AbortSignal) => request<string[]>('/cities', { signal }),
  discounts: (
    f: { q?: string; categoryId?: number | null; city?: string | null },
    signal?: AbortSignal,
  ) => {
    const parts: string[] = [];
    if (f.q) parts.push(`q=${q(f.q)}`);
    if (f.categoryId) parts.push(`category=${f.categoryId}`);
    if (f.city) parts.push(`city=${q(f.city)}`);
    return request<DiscountSummary[]>(`/discounts${parts.length ? `?${parts.join('&')}` : ''}`, { signal });
  },
  discount: (id: number, signal?: AbortSignal) => request<DiscountDetail>(`/discounts/${id}`, { signal }),

  // ---- account
  register: (email: string, password: string) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: { email, password } }),
  login: (email: string, password: string) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } }),
  me: (token: string) => request<User>('/auth/me', { token }),
  verifyStudent: (token: string, studentNumber: string) =>
    request<User>('/auth/verify-student', { method: 'POST', token, body: { studentNumber } }),
  deleteAccount: (token: string, password: string) =>
    request<null>('/auth/me', { method: 'DELETE', token, body: { password } }),

  // ---- favourites
  favourites: (token: string, signal?: AbortSignal) => request<DiscountSummary[]>('/favourites', { token, signal }),
  addFavourite: (token: string, id: number) => request<null>(`/favourites/${id}`, { method: 'PUT', token }),
  removeFavourite: (token: string, id: number) => request<null>(`/favourites/${id}`, { method: 'DELETE', token }),

  // ---- admin (the server checks the admin role on every call)
  admin: {
    discounts: (token: string, status: AdminStatus, signal?: AbortSignal) =>
      request<AdminDiscount[]>(`/admin/discounts?status=${status}`, { token, signal }),
    createDiscount: (token: string, body: NewDiscount) =>
      request<{ id: number; title: string; status: AdminStatus }>('/admin/discounts', { method: 'POST', token, body }),
    updateDiscount: (token: string, id: number, body: Partial<DiscountInput & { businessId: number }>) =>
      request<{ id: number; title: string; status: AdminStatus }>(`/admin/discounts/${id}`, { method: 'PATCH', token, body }),
    createBusinessAccount: (token: string, body: { email: string; password: string; businessId: number }) =>
      request<BusinessAccount>('/admin/business-accounts', { method: 'POST', token, body }),
    setStatus: (token: string, id: number, status: 'approved' | 'rejected') =>
      request<{ id: number; title: string; status: AdminStatus }>(`/admin/discounts/${id}/status`, {
        method: 'PATCH', token, body: { status },
      }),
    businesses: (token: string, signal?: AbortSignal) => request<Business[]>('/admin/businesses', { token, signal }),
    createBusiness: (token: string, body: { name: string; city: string; address?: string }) =>
      request<Business>('/admin/businesses', { method: 'POST', token, body }),
  },

  // ---- business (a business account manages the offers of its own business only)
  business: {
    discounts: (token: string, signal?: AbortSignal) => request<AdminDiscount[]>('/business/discounts', { token, signal }),
    createDiscount: (token: string, body: DiscountInput) =>
      request<{ id: number; title: string; status: AdminStatus }>('/business/discounts', { method: 'POST', token, body }),
    updateDiscount: (token: string, id: number, body: Partial<DiscountInput>) =>
      request<{ id: number; title: string; status: AdminStatus }>(`/business/discounts/${id}`, { method: 'PATCH', token, body }),
  },
};
