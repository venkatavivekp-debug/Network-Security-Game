import React, { createContext, useEffect, useCallback, useContext, useMemo, useState } from "react";
import type { AuthResponse, Role } from "../../api/types";
import { authApi } from "../../api/auth";

import { apiRequest } from "../../api/client";

type AuthState = {
  user: { username: string; role: Role } | null;
  login: (username: string, password: string) => Promise<AuthResponse>;
  register: (username: string, password: string, role: Role) => Promise<AuthResponse>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthState["user"] | undefined>();
  useEffect(() => {
    let active = true;
    const end = () => setUser(null);
    window.addEventListener("session-ended", end);
    apiRequest<AuthResponse>("/auth/me").then(
      me => { if (active) setUser(me); },
      () => { if (active) end(); },
    );
    return () => {
      active = false;
      window.removeEventListener("session-ended", end);
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await authApi.login({ username, password });
    const next = { username: res.username, role: res.role };
    setUser(next);
    return res;
  }, []);

  const register = useCallback(async (username: string, password: string, role: Role) => {
    const res = await authApi.register({ username, password, role });
    return res;
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
  }, []);

  const value = useMemo<AuthState>(() => ({ user: user ?? null, login, register, logout }), [user, login, register, logout]);

  if (user === undefined) return <main>Checking session...</main>;
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components -- paired context hook
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

