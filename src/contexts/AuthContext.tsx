import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

// ضمان تحميل React
const { createContext: reactCreateContext } = React;

interface User {
  id: string;
  email?: string;
  role?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = reactCreateContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check active sessions and sets the user
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email,
        });
      }
      setLoading(false);
    });

    // Listen for changes on auth state
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email,
        });
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signOut = async () => {
    try {
  const signOut = async () => {
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) {
        console.error('Error fetching session:', sessionError);
        return;
      }
      if (!session) {
        console.warn('No active session found. User may already be logged out.');
        return;
      }
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error('Error during sign out:', error);
        // If it's a 403 error, clear the session locally and redirect
        if (error.message.includes('403') || error.status === 403) {
          console.warn('403 Forbidden during sign out. Clearing session locally.');
          // Clear local session data
          localStorage.removeItem('sb-jtnqcyouncjoebqcalzh-auth-token');
          sessionStorage.removeItem('noor_browser_session');
          setUser(null);
          window.location.href = '/admin/login';
          return;
        }
        throw error;
      }
    } catch (error) {
      console.error('Unexpected error during sign out:', error);
      // Fallback: Clear local session data and redirect
      localStorage.removeItem('sb-jtnqcyouncjoebqcalzh-auth-token');
      sessionStorage.removeItem('noor_browser_session');
      setUser(null);
      window.location.href = '/admin/login';
    }
  };
    } catch (error) {
      console.error('Unexpected error during sign out:', error);
      // Fallback: Clear local session data and redirect
      localStorage.removeItem('sb-jtnqcyouncjoebqcalzh-auth-token');
      sessionStorage.removeItem('noor_browser_session');
      setUser(null);
      window.location.href = '/admin/login';
    }
  };

  const value = {
    user,
    loading,
    signIn,
    signOut,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context || !context.signIn) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};