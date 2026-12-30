"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  adminApi,
  clearAdminTokens,
  getAdminAccessToken,
  getAdminRefreshToken,
  setAdminTokens,
} from "@/lib/adminApi";

export interface AdminAssignment {
  id: number;
  module_code: string;
  module_name: string;
  admin_route: string;
  permissions: string[];
}

export interface AdminSessionUser {
  id: number;
  admin_profile_id: number | null;
  admin_code: string;
  full_name: string;
  email: string;
  mobile: string;
  title: string;
  department: string;
  is_super_admin: boolean;
  is_active: boolean;
  role_code: string;
  role_label: string;
  assigned_modules: string[];
  assignments: AdminAssignment[];
  default_route: string;
  last_login_at: string | null;
  unread_notifications: number;
}

interface AdminAuthContextValue {
  admin: AdminSessionUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AdminSessionUser>;
  logout: () => Promise<void>;
  refreshAdmin: () => Promise<void>;
  canAccessModule: (moduleCode: string) => boolean;
}

const AdminAuthContext = createContext<AdminAuthContextValue>({
  admin: null,
  loading: true,
  login: async () => {
    throw new Error("AdminAuthProvider not mounted");
  },
  logout: async () => {},
  refreshAdmin: async () => {},
  canAccessModule: () => false,
});

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<AdminSessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAdmin = useCallback(async () => {
    const token = getAdminAccessToken();
    if (!token) {
      setAdmin(null);
      setLoading(false);
      return;
    }
    try {
      const me = await adminApi.get<AdminSessionUser>("/admin-portal/auth/me/");
      setAdmin(me);
    } catch {
      clearAdminTokens();
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAdmin();
  }, [refreshAdmin]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await adminApi.post<{
      tokens: { access: string; refresh: string };
      admin: AdminSessionUser;
    }>("/admin-portal/auth/login/", { email, password }, true);
    setAdminTokens(res.tokens.access, res.tokens.refresh);
    setAdmin(res.admin);
    return res.admin;
  }, []);

  const logout = useCallback(async () => {
    try {
      await adminApi.post("/admin-portal/auth/logout/", { refresh: getAdminRefreshToken() });
    } catch {
      // ignore
    }
    clearAdminTokens();
    setAdmin(null);
  }, []);

  const canAccessModule = useCallback(
    (moduleCode: string) => {
      if (!admin) return false;
      if (admin.is_super_admin) return true;
      return admin.assigned_modules.includes(moduleCode);
    },
    [admin]
  );

  return (
    <AdminAuthContext.Provider value={{ admin, loading, login, logout, refreshAdmin, canAccessModule }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  return useContext(AdminAuthContext);
}
