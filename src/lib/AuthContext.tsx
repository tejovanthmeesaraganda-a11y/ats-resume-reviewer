import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isConfigured: boolean;
  signInWithPassword: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null; message?: string }>;
  signInWithOtp: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<{ error: string | null }>;
  refreshAuth: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(isSupabaseConfigured());

  const initAuth = () => {
    const isConfig = isSupabaseConfigured();
    setConfigured(isConfig);

    if (!isConfig) {
      setUser(null);
      setSession(null);
      setLoading(false);
      return () => {};
    }

    const client = getSupabaseClient();
    if (!client) {
      setUser(null);
      setSession(null);
      setLoading(false);
      return () => {};
    }

    setLoading(true);
    client.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    }).catch(() => {
      setLoading(false);
    });

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  };

  useEffect(() => {
    const cleanup = initAuth();

    const handleConfigChange = () => {
      initAuth();
    };

    window.addEventListener('supabase_config_changed', handleConfigChange);
    return () => {
      cleanup();
      window.removeEventListener('supabase_config_changed', handleConfigChange);
    };
  }, []);

  const signInWithPassword = async (email: string, password: string): Promise<{ error: string | null }> => {
    const client = getSupabaseClient();
    if (!client) return { error: 'Supabase is not configured' };

    try {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      return { error: null };
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : 'Sign in failed' };
    }
  };

  const signUp = async (email: string, password: string): Promise<{ error: string | null; message?: string }> => {
    const client = getSupabaseClient();
    if (!client) return { error: 'Supabase is not configured' };

    try {
      const { data, error } = await client.auth.signUp({ email, password });
      if (error) return { error: error.message };
      if (data.user && !data.session) {
        return { error: null, message: 'Check your email for confirmation link!' };
      }
      return { error: null };
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : 'Sign up failed' };
    }
  };

  const signInWithOtp = async (email: string): Promise<{ error: string | null }> => {
    const client = getSupabaseClient();
    if (!client) return { error: 'Supabase is not configured' };

    try {
      const { error } = await client.auth.signInWithOtp({ email });
      if (error) return { error: error.message };
      return { error: null };
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : 'Magic link request failed' };
    }
  };

  const signOut = async (): Promise<{ error: string | null }> => {
    const client = getSupabaseClient();
    if (!client) return { error: null };

    try {
      const { error } = await client.auth.signOut();
      if (error) return { error: error.message };
      setUser(null);
      setSession(null);
      return { error: null };
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : 'Sign out failed' };
    }
  };

  const refreshAuth = () => {
    initAuth();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isConfigured: configured,
        signInWithPassword,
        signUp,
        signInWithOtp,
        signOut,
        refreshAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
