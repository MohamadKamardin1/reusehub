/**
 * Typed wrappers around the Prompt 02 auth endpoints.
 *
 * The refresh call is intentionally NOT routed through `client` — it is
 * handled inside the response interceptor (see client.ts) to avoid recursion.
 */
import { client } from './client';
import type { AuthResponse, LoginPayload, RegisterPayload, User } from './types';

export async function loginRequest(payload: LoginPayload): Promise<AuthResponse> {
  const { data } = await client.post<AuthResponse>('/auth/login/', payload);
  return data;
}

export async function registerRequest(payload: RegisterPayload): Promise<AuthResponse> {
  const { data } = await client.post<AuthResponse>('/auth/register/', payload);
  return data;
}

/** POST /api/auth/logout/ — called with a valid Bearer token; blacklists refresh. */
export async function logoutRequest(refresh: string): Promise<void> {
  await client.post('/auth/logout/', { refresh });
}

export async function fetchCurrentUser(): Promise<User> {
  const { data } = await client.get<User>('/users/me/');
  return data;
}
