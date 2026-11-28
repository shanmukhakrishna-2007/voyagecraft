import axios from 'axios';
import { useAuthStore } from '../store/authStore';

export const GATEWAY_URL = 'http://localhost:8080';

export const apiClient = axios.create({
  baseURL: GATEWAY_URL,
  headers: { 'Content-Type': 'application/json' },
});

export function createAuthSession(data) {
  const allowedRoles = ['CUSTOMER', 'ADMIN', 'SUPER_ADMIN'];
  if (!data?.accessToken || !data?.refreshToken || !data?.userId || !data?.email || !allowedRoles.includes(data?.role)) {
    throw new Error('The authentication service returned an incomplete session.');
  }

  return {
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    user: {
      id: data.userId,
      fullName: data.fullName,
      email: data.email,
      role: data.role,
      mustChangePassword: data.mustChangePassword,
    },
  };
}

export function getApiErrorMessage(error) {
  const response = error?.response?.data;
  return response?.message || response?.detail || response?.error || error?.message || 'Request failed.';
}

export function getAuthRedirectPath(role) {
  const paths = {
    SUPER_ADMIN: '/superadmin',
    ADMIN: '/admin',
    CUSTOMER: '/dashboard',
  };
  if (!paths[role]) {
    throw new Error(`Unsupported account role: ${role || 'unknown'}`);
  }
  return paths[role];
}

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().session?.accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    if (error.response?.status === 401 && !error.config._retry) {
      error.config._retry = true;
      const refreshToken = useAuthStore.getState().session?.refreshToken;
      if (refreshToken) {
        try {
          const { data } = await axios.post(`${GATEWAY_URL}/api/auth/refresh`, { refreshToken });
          const session = createAuthSession(data);
          useAuthStore.getState().setSession(session);
          error.config.headers.Authorization = `Bearer ${session.accessToken}`;
          return apiClient(error.config);
        } catch {
          useAuthStore.getState().logout();
        }
      }
    }
    return Promise.reject(error);
  }
);
export default apiClient;
