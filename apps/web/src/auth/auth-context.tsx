import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Me } from "@scaffold/shared";
import { api, setCsrfToken } from "@/lib/api";

type AuthState = {
  /** `loading` until the first /me answer arrives. */
  status: "loading" | "ready";
  user: Me | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthState["status"]>("loading");
  const [user, setUser] = useState<Me | null>(null);

  const load = useCallback(async () => {
    try {
      const me = await api.me();
      setCsrfToken(me.csrfToken);
      setUser(me);
    } catch {
      setUser(null);
    }
    setStatus("ready");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await api.login(email, password);
      setCsrfToken(result.csrfToken);
      await load();
    },
    [load],
  );

  const signOut = useCallback(async () => {
    await api.logout().catch(() => undefined);
    setCsrfToken("");
    setUser(null);
  }, []);

  const value = useMemo(() => ({ status, user, signIn, signOut }), [status, user, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
