import { useState } from 'react';
import { API_CONFIG } from '@/config/api';

interface LoginRequest {
  email: string;
  password: string;
  clientCode?: string;
}

interface LoginResponse {
  accessToken: string;
}

export function useAuth() {
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const login = async ({ email, password, clientCode }: LoginRequest) => {
    setAuthLoading(true);
    setAuthError(null);

    try {
      const response = await fetch(`${API_CONFIG.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
          ...(clientCode ? { client_code: clientCode } : {}),
        }),
      });

      if (!response.ok) {
        let detail = '';
        try {
          const body = await response.json();
          detail = body.message || body.detail || body.error || '';
          if (typeof detail !== 'string') detail = '';
        } catch {
          detail = '';
        }
        const suffix = detail ? `: ${detail}` : '';
        throw new Error(`Authentication failed (${response.status})${suffix}`);
      }

      const data: LoginResponse = await response.json();
      if (!data.accessToken) throw new Error('Missing access token in login response');
      return data.accessToken;
    } catch (error: any) {
      const message =
        error.message === 'Failed to fetch'
          ? 'Authentication failed (network/CORS). Ensure dev proxy is running and retry.'
          : error.message || 'Authentication failed';
      setAuthError(message);
      throw error;
    } finally {
      setAuthLoading(false);
    }
  };

  return { login, authLoading, authError };
}
