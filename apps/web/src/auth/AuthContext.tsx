import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import * as authApi from "../api/auth";
import {
  refreshAccessToken,
  setAccessToken,
  setSessionLostHandler,
} from "../api/client";
import type { User } from "../api/types";

interface AuthState {
  user: User | null;
  status: "loading" | "authenticated" | "anonymous";
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthState["status"]>("loading");
  const queryClient = useQueryClient();

  // Runs once on load: if the refresh cookie is valid, restore the session.
  useEffect(() => {
    const effectState: { cancelled: boolean } = { cancelled: false };
  
    void (async () => {
      try {
        const token = await refreshAccessToken();
  
        if (effectState.cancelled) return;
  
        if (token) {
          const me = await authApi.me().catch(() => null);
  
          
  
          setUser(me);
          setStatus(me ? "authenticated" : "anonymous");
        } else {
          setUser(null);
          setStatus("anonymous");
        }
      } catch {
        if (effectState.cancelled) return;
  
        setUser(null);
        setStatus("anonymous");
      }
    })();
  
    return () => {
      effectState.cancelled = true;
    };
  }, []);

  // Any failed refresh anywhere in the app drops the session.
  useEffect(() => {
    setSessionLostHandler(() => {
      setAccessToken(null);
      setUser(null);
      setStatus("anonymous");
      queryClient.clear();
    });
  }, [queryClient]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      status,
      login: async (email, password) => {
        const res = await authApi.login(email, password);
        setAccessToken(res.accessToken);
        setUser(res.user);
        setStatus("authenticated");
      },
      register: async (email, password) => {
        await authApi.register(email, password);
        // Registration does not sign in; the caller logs in next.
      },
      logout: async () => {
        await authApi.logout().catch(() => undefined);
        setAccessToken(null);
        setUser(null);
        setStatus("anonymous");
        queryClient.clear();
      },
    }),
    [user, status, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}