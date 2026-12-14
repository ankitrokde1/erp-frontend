import axios from 'axios';
import type { ApiResponse } from '../types/erp';

export interface ParsedApiError {
  status?: number;
  message: string;
  fieldErrors?: Record<string, string>;
  retryAfter?: string;
}

export function parseApiError(err: unknown): ParsedApiError {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const body = err.response?.data as ApiResponse<unknown> | undefined;
    const retryAfter = err.response?.headers?.['retry-after'] as string | undefined;

    if (body) {
      const fieldErrors =
        status === 400 && body.data && typeof body.data === 'object' && !Array.isArray(body.data)
          ? (body.data as Record<string, string>)
          : undefined;
      const baseMsg = body.message || err.message || 'Request failed';
      const msg =
        status === 429 && retryAfter
          ? `${baseMsg} (Retry after ${retryAfter}s)`
          : baseMsg;
      return { status, message: msg, fieldErrors, retryAfter };
    }
    if (err.code === 'ERR_NETWORK') {
      return {
        message: 'Cannot reach backend server. Please verify the API is online or wait a moment if it is waking up.',
      };
    }
    return { status, message: err.message || 'Unexpected network error' };
  }
  if (err instanceof Error) {
    return { message: err.message };
  }
  return { message: 'An unexpected error occurred' };
}

export function formatCurrency(amount: number | null | undefined, currency = 'INR'): string {
  const value = typeof amount === 'number' ? amount : 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
