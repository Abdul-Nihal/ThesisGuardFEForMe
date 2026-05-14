import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { scanApi, type ScanUser } from "@/integrations/scanApi/client";

// When using thesis API auth, we expose a session-like object so existing code (session?.user) still works.
export type ApiSession = { user: UserLike };
export type UserLike = User | (ScanUser & { user_metadata?: { full_name?: string }; isAdmin?: boolean });

interface AuthContextType {
  session: Session | ApiSession | null;
  user: UserLike | null;
  loading: boolean;
  signOut: () => Promise<void>;
  /** Set session after successful scan API login (only used when VITE_USE_SCAN_API=true). */
  setApiSession?: (token: string, user: ScanUser) => void;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  loading: true,
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

function thesisUserToUserLike(u: ScanUser): UserLike {
  return {
    id: u.id,
    email: u.email ?? "",
    user_metadata: { full_name: u.fullName ?? undefined },
    app_metadata: {},
    aud: "authenticated",
    created_at: new Date().toISOString(),
    isAdmin: u.isAdmin,
  } as UserLike;
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | ApiSession | null>(null);
  const [loading, setLoading] = useState(true);

  const setApiSession = useCallback((token: string, user: ScanUser) => {
    scanApi.setToken(token);
    setSession({ user: thesisUserToUserLike(user) });
  }, []);

  useEffect(() => {
    try {
      const token = scanApi.getToken();
      if (token) {
        scanApi
          .me()
          .then((u) => {
            setSession({ user: thesisUserToUserLike(u) });
          })
          .catch(() => {
            scanApi.setToken(null);
            setSession(null);
          })
          .finally(() => setLoading(false));
      } else {
        setSession(null);
        setLoading(false);
      }
    } catch {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    scanApi.setToken(null);
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.clear();
      }
      if (typeof sessionStorage !== "undefined") {
        sessionStorage.clear();
      }
    } catch {
      // Ignore storage-clear errors during logout.
    }
    setSession(null);
  }, []);

  const user = session?.user ?? null;

  return (
    <AuthContext.Provider value={{ session, user, loading, signOut, setApiSession }}>
      {children}
    </AuthContext.Provider>
  );
};
