import axios from 'axios';
import type { ApiResponse } from '../types/erp';

export interface ParsedApiError {
  status?: number;
  message: string;
  baseMessage?: string;
  fieldErrors?: Record<string, string>;
  retryAfter?: string;
}

function getStatusMessage(status?: number): string | undefined {
  switch (status) {
    case 400:
      return 'The request is invalid. Please check the information and try again.';
    case 401:
      return 'Authentication failed. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested resource was not found.';
    case 409:
      return 'This request conflicts with the current data. Please refresh and try again.';
    case 422:
      return 'The submitted information could not be processed.';
    case 429:
      return 'Too many requests. Please wait a moment before trying again.';
    case 500:
    case 502:
    case 503:
    case 504:
      return 'The server is temporarily unavailable. Please try again later.';
    default:
      return status ? `The request failed (HTTP ${status}).` : undefined;
  }
}

export function parseApiError(err: unknown): ParsedApiError {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const responseBody: unknown = err.response?.data;
    const body =
      responseBody && typeof responseBody === 'object' && !Array.isArray(responseBody)
        ? (responseBody as Partial<ApiResponse<unknown>>)
        : undefined;
    const bodyMessage =
      typeof responseBody === 'string'
        ? responseBody.trim()
        : typeof body?.message === 'string' && body.message.trim()
          ? body.message.trim()
          : typeof body?.error === 'string' && body.error.trim()
            ? body.error.trim()
            : undefined;
    const retryAfter = err.response?.headers?.['retry-after'] as string | undefined;

    if (status === 429) {
      const baseMsg =
        bodyMessage || getStatusMessage(status) || 'Too many requests. Please try again later.';
      const retryMessage = retryAfter
        ? Number.isFinite(Number(retryAfter))
          ? ` Retry after ${retryAfter} seconds.`
          : ` Retry after ${retryAfter}.`
        : '';
      const msg = `${baseMsg}${retryMessage}`;
      return { status, message: msg, baseMessage: baseMsg, retryAfter };
    }

    if (body) {
      const fieldErrors =
        status === 400 && body.data && typeof body.data === 'object' && !Array.isArray(body.data)
          ? (body.data as Record<string, string>)
          : undefined;
      const baseMsg = bodyMessage || getStatusMessage(status) || err.message || 'Request failed';
      return { status, message: baseMsg, fieldErrors, retryAfter };
    }
    if (bodyMessage) {
      return { status, message: bodyMessage, retryAfter };
    }
    if (status) {
      return { status, message: getStatusMessage(status) || err.message, retryAfter };
    }
    if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
      return { message: 'The request timed out. Please try again.' };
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
