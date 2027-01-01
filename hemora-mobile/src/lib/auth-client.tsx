import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, hemoraFetch, setUnauthorizedHandler } from "@/lib/api";
import {
  clearSession,
  loadSession,
  saveSession,
  updateStoredUser,
} from "@/lib/auth-storage";
import type { AuthResponse, BloodGroup, UserSummary } from "@/types/api";

interface SignUpInput {
  name: string;
  email: string;
  password: string;
  bloodGroup?: BloodGroup;
  phoneNumber?: string;
  whatsappNumber?: string;
  location?: string;
  age?: number;
}

interface AuthContextValue {
  user: UserSummary | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<UserSummary>;
  signUp: (input: SignUpInput) => Promise<UserSummary>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<UserSummary>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();

  const handleForcedLogout = useCallback(() => {
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(handleForcedLogout);
    return () => setUnauthorizedHandler(null);
  }, [handleForcedLogout]);

  const refreshUser = useCallback(async (): Promise<UserSummary> => {
    const res = await hemoraFetch<{ user: UserSummary }>("/api/auth/me");
    setUser(res.user);
    await updateStoredUser(res.user);
    return res.user;
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const session = await loadSession();
        if (!session) return;
        if (active) setUser(session.user);
        // Verify session and role with backend (no silent DONOR fallback)
        const res = await hemoraFetch<{ user: UserSummary }>("/api/auth/me");
        if (active) {
          setUser(res.user);
          await updateStoredUser(res.user);
        }
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          await clearSession();
          if (active) setUser(null);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(
    async (email: string, password: string, rememberMe = true) => {
      const data = await hemoraFetch<AuthResponse>("/api/auth/login", {
        method: "POST",
        auth: false,
        body: { email, password },
      });
      await saveSession(
        {
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          user: data.user,
        },
        rememberMe
      );
      queryClient.clear();
      setUser(data.user);
      return data.user;
    },
    [queryClient]
  );

  const signUp = useCallback(
    async (input: SignUpInput) => {
      const data = await hemoraFetch<AuthResponse>("/api/auth/register", {
        method: "POST",
        auth: false,
        body: input,
      });
      await saveSession(
        {
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          user: data.user,
        },
        true
      );
      queryClient.clear();
      setUser(data.user);
      return data.user;
    },
    [queryClient]
  );

  const signOut = useCallback(async () => {
    const session = await loadSession();
    if (session?.refreshToken) {
      await hemoraFetch("/api/auth/logout", {
        method: "POST",
        auth: false,
        retryOn401: false,
        body: { refresh_token: session.refreshToken },
      }).catch(() => {});
    }
    await clearSession();
    queryClient.clear();
    setUser(null);
  }, [queryClient]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        signIn,
        signUp,
        signOut,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
