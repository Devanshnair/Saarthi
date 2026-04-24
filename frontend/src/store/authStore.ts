import { useState, useEffect, useCallback } from "react";
import type { User } from "@/types";
import { demoUser } from "@/data/mockData";

const AUTH_KEY = "supportos_auth";
const TOKEN_KEY = "supportos_token";
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";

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

  const login = useCallback(async (username: string, password: string): Promise<boolean> => {
    try {
      const formData = new URLSearchParams();
      formData.append('username', username);
      formData.append('password', password);

      const res = await fetch(`${BACKEND_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString()
      });

      if (!res.ok) return false;
      const data = await res.json();
      
      localStorage.setItem(TOKEN_KEY, data.access_token);
      
      const meRes = await fetch(`${BACKEND_URL}/me`, {
        headers: { 'Authorization': `Bearer ${data.access_token}` }
      });
      if (!meRes.ok) return false;
      const meData = await meRes.json();
      
      const mockUser: User = {
        id: String(meData.id),
        name: meData.username,
        email: `${meData.username}@${meData.domain}`,
        role: "admin",
        org: meData.company_name,
        plan: "Pro",
        api_key: meData.api_key
      };
      
      localStorage.setItem(AUTH_KEY, JSON.stringify(mockUser));
      setUser(mockUser);
      return true;
    } catch (e) {
      console.error("Login Error:", e);
      return false;
    }
  }, []);

  const register = useCallback(async (username: string, company_name: string, domain: string): Promise<boolean> => {
    try {
      const res = await fetch(`${BACKEND_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          password: "12345678", // Fixed uniform password 
          company_name,
          domain,
          website_url: `https://${domain}`
        })
      });

      if (!res.ok) return false;
      
      // Auto-login upon successful registration
      return await login(username, "12345678");
    } catch (e) {
      console.error("Registration Error:", e);
      return false;
    }
  }, [login]);

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_KEY);
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  return { user, isAuthenticated: !!user, login, register, logout };
}
