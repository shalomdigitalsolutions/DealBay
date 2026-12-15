"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api, clearStoredTokens, getStoredAccessToken, getStoredRefreshToken, setStoredTokens } from "@/lib/api";
import type { UserSummary } from "@/types/dealbay";

interface AuthContextValue {
  user: UserSummary | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  setAuthSession: (tokens: { access: string; refresh: string }, userData: UserSummary) => void;
  logout: () => Promise<void>;
  hasRole: (code: string) => boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshUser: async () => {},
  setAuthSession: () => {},
  logout: async () => {},
  hasRole: () => false,
  isAdmin: false,
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function Providers({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredAccessToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api.get<UserSummary>("/auth/me/");
      setUser(me);
    } catch {
      clearStoredTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setAuthSession = useCallback((tokens: { access: string; refresh: string }, userData: UserSummary) => {
    setStoredTokens(tokens.access, tokens.refresh);
    setUser(userData);
  }, []);

  const logout = useCallback(async () => {
    const refresh = getStoredRefreshToken();
    try {
      await api.post("/auth/logout/", { refresh });
    } catch {
      // ignore
    }
    clearStoredTokens();
    setUser(null);
    queryClient.clear();
  }, []);

  const hasRole = useCallback(
    (code: string) => {
      if (!user) return false;
      if (user.is_superuser) return true;
      return user.approved_roles.includes(code);
    },
    [user]
  );

  const isAdmin = Boolean(
    user &&
      (user.is_superuser ||
        user.is_staff ||
        user.approved_roles.some((r) => ["admin", "super_admin", "moderator", "support_staff"].includes(r)))
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={{ user, loading, refreshUser, setAuthSession, logout, hasRole, isAdmin }}>
        {children}
      </AuthContext.Provider>
    </QueryClientProvider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
