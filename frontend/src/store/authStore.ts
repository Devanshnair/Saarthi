import { useState, useEffect, useCallback } from "react";
import type { User } from "@/types";
import { demoUser } from "@/data/mockData";

const AUTH_KEY = "supportos_auth";

function getStoredAuth(): User | null {
  try {
    const stored = localStorage.getItem(AUTH_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(getStoredAuth);

  const login = useCallback((email: string, password: string): boolean => {
    if (email === "demo@acme.com" && password === "demo1234") {
      localStorage.setItem(AUTH_KEY, JSON.stringify(demoUser));
      setUser(demoUser);
      return true;
    }
    return false;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_KEY);
    setUser(null);
  }, []);

  return { user, isAuthenticated: !!user, login, logout };
}
