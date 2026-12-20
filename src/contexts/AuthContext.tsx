import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";

import { authenticateBiometric, getSavedBiometricEmail } from "../services/biometric";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  isSupabaseConfigured: boolean;
  biometricLocked: boolean;
  signUp: (email: string, password: string, fullName: string) => Promise<{
    session: Session | null;
    user: User | null;
  }>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  unlockWithBiometric: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function requireSupabase() {
  if (!supabase) {
    throw new Error(
      "Supabase belum dikonfigurasi. Isi URL project dan publishable key di .env.local, lalu mulai ulang Expo."
    );
  }
  return supabase;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [biometricLocked, setBiometricLocked] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;

      setSession(nextSession);
      if (event === "INITIAL_SESSION") {
        void getSavedBiometricEmail()
          .then((savedEmail) => {
            if (!mounted) return;
            const sessionEmail = nextSession?.user.email?.toLowerCase();
            setBiometricLocked(Boolean(sessionEmail && savedEmail?.toLowerCase() === sessionEmail));
            setLoading(false);
          })
          .catch(() => {
            if (!mounted) return;
            setBiometricLocked(false);
            setLoading(false);
          });
        return;
      }

      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        setBiometricLocked(false);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    const client = requireSupabase();
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName.trim() } },
    });
    if (error) throw error;
    return { session: data.session, user: data.user };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const client = requireSupabase();
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    const client = requireSupabase();
    const { error } = await client.auth.signOut();
    if (error) throw error;
  }, []);

  const unlockWithBiometric = useCallback(async () => {
    if (!session || !biometricLocked) return false;
    const unlocked = await authenticateBiometric("Buka Bidly");
    if (unlocked) setBiometricLocked(false);
    return unlocked;
  }, [biometricLocked, session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      isSupabaseConfigured,
      biometricLocked,
      signUp,
      signIn,
      signOut,
      unlockWithBiometric,
    }),
    [session, loading, biometricLocked, signUp, signIn, signOut, unlockWithBiometric]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth harus dipakai di dalam AuthProvider.");
  return context;
}
