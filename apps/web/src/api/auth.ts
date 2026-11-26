import { api } from "./client";
import type { User } from "./types";

export function register(email: string, password: string): Promise<User> {
  return api<User>("/v1/auth/register", {
    method: "POST",
    body: { email, password },
    anonymous: true,
  });
}

export function login(
  email: string,
  password: string,
): Promise<{ accessToken: string; user: User }> {
  return api("/v1/auth/login", {
    method: "POST",
    body: { email, password },
    anonymous: true,
  });
}

export async function logout(): Promise<void> {
  await api<undefined>("/v1/auth/logout", {
    method: "POST",
    anonymous: true,
  });
}

/**
 * The API has no /me route. The user is identified from the access token, so we
 * decode the subject for display only. Email is fetched from a projects call is not
 * possible, so the session stores the email entered at login.
 */
export function me(): Promise<User> {
  return api<User>("/v1/auth/me");
}
