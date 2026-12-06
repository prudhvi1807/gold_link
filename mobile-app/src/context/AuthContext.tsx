import React, { createContext, useContext, useEffect, useState } from 'react';
import { mobileLocalStore, MobileUserAccount } from '../lib/localStore';
import { RetailerProfile } from '../types';

interface AuthContextValue {
  account: MobileUserAccount | null;
  retailer: RetailerProfile | null;
  initializing: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerRetailer: (input: {
    ownerName: string;
    shopName: string;
    mobileNumber: string;
    email: string;
    password: string;
    shopAddress: string;
    gstin?: string;
    businessRegistrationDetails: string;
    shopPhotoUri?: string | null;
    shopPhotoName?: string;
    verificationFiles?: Array<{ uri: string; name: string }>;
  }) => Promise<void>;
  refreshAccount: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [account, setAccount] = useState<MobileUserAccount | null>(null);
  const [initializing, setInitializing] = useState(true);

  const refreshAccount = async () => {
    const current = await mobileLocalStore.getCurrentAccount();
    setAccount(current);
  };

  useEffect(() => {
    refreshAccount().finally(() => setInitializing(false));
  }, []);

  const loginWithEmail = async (email: string, password: string) => {
    const loggedIn = await mobileLocalStore.login(email, password);
    setAccount(loggedIn);
  };

  const registerRetailer: AuthContextValue['registerRetailer'] = async (input) => {
    const created = await mobileLocalStore.registerRetailer(input);
    setAccount(created);
  };

  const logout = async () => {
    await mobileLocalStore.logout();
    setAccount(null);
  };

  return (
    <AuthContext.Provider
      value={{
        account,
        retailer: account?.retailer || null,
        initializing,
        loginWithEmail,
        registerRetailer,
        refreshAccount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useMobileAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useMobileAuth must be used within AuthProvider');
  }
  return ctx;
}
