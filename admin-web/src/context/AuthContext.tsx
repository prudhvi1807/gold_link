import React, { createContext, useContext, useEffect, useState } from 'react';
import { localStore } from '../lib/localStore';
import { AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  loginWithEmail: (email: string, password: string) => Promise<AuthUser>;
  registerRetailer: (input: {
    ownerName: string;
    shopName: string;
    mobileNumber: string;
    email: string;
    password: string;
    shopAddress: string;
    gstin?: string;
    businessRegistrationDetails: string;
    shopPhotoFile?: File | null;
    verificationFiles?: File[];
  }) => Promise<string>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasPermission: (perm: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshProfile = async () => {
    try {
      const current = await localStore.getCurrentUser();
      setUser(current);
      setError(null);
    } catch (err) {
      setUser(null);
      setError(err instanceof Error ? err.message : 'Unable to load session');
    }
  };

  useEffect(() => {
    refreshProfile().finally(() => setLoading(false));

    const handleStorageSync = () => {
      refreshProfile();
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  const loginWithEmail = async (email: string, password: string) => {
    setError(null);
    const loggedIn = await localStore.login(email, password);
    setUser(loggedIn);
    return loggedIn;
  };

  const registerRetailer: AuthContextValue['registerRetailer'] = async (input) => {
    setError(null);
    const res = await localStore.registerRetailer(input);
    setUser(res.user);
    return res.message;
  };

  const logout = async () => {
    await localStore.logout();
    setUser(null);
    setError(null);
  };

  const hasPermission = (perm: string) => {
    if (!user) return false;
    if (user.isSuperAdmin || user.roleType === 'SUPER_ADMIN') return true;
    return user.permissions.includes(perm);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        loginWithEmail,
        registerRetailer,
        logout,
        refreshProfile,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
