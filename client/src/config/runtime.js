const normalizeBase = (value) => {
  if (!value || value === '/') return '';
  const withLeadingSlash = value.startsWith('/') ? value : `/${value}`;
  return withLeadingSlash.replace(/\/+$/, '');
};

const normalizePath = (value) => {
  if (!value || value === '/') return '/';
  return value.startsWith('/') ? value : `/${value}`;
};

export const APP_BASE = normalizeBase(import.meta.env.VITE_PUBLIC_BASE_PATH || '');
export const API_BASE = normalizeBase(import.meta.env.VITE_API_BASE_URL || '/api') || '/api';
export const USE_X_PROJECT_LOGIN = import.meta.env.VITE_USE_X_PROJECT_LOGIN === 'true';
export const X_PROJECT_LOGIN_PATH = normalizePath(
  import.meta.env.VITE_X_PROJECT_LOGIN_PATH || APP_BASE || '/'
);

export const routePath = (path) => {
  const normalized = normalizePath(path);
  if (APP_BASE && (normalized === APP_BASE || normalized.startsWith(`${APP_BASE}/`))) {
    return normalized.slice(APP_BASE.length) || '/';
  }
  return normalized;
};

export const publicPath = (path = '/') => {
  const normalized = normalizePath(path);
  if (!APP_BASE) return normalized;
  return normalized === '/' ? `${APP_BASE}/` : `${APP_BASE}${normalized}`;
};

export const apiPath = (path) => `${API_BASE}${normalizePath(path)}`;

export const redirectToProjectLogin = () => {
  window.location.replace(X_PROJECT_LOGIN_PATH);
};
