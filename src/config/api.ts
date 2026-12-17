const FALLBACK_BASE_URL = '/proxy';

const configuredBaseUrl =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ??
  (import.meta.env.VITE_AUTH_URL as string | undefined) ??
  FALLBACK_BASE_URL;

const apiBaseUrl = import.meta.env.DEV ? '/proxy' : configuredBaseUrl;

export const API_CONFIG = {
  baseUrl: apiBaseUrl.replace(/\/$/, ''),
  installersEndpoint: '/api/installers',
  processesEndpoint: '/api/processes',
  processInfoEndpoint: '/api/processes',
  documentTypesEndpoint: '/api/document-types',
  lotsEndpoint: '/api/lots',
  uploadEndpoint: '/api/process-upload/direct',
} as const;
