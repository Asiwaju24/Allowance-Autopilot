import { createContext, useContext, useMemo, useState } from "react";
import { authApi, clearSession, saveSession } from "../api/client";

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("aa_user") || "null");
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);

  async function login(email, password) {
    const session = await authApi.login({ email, password });
    saveSession(session);
    setUser(session.user);
  }

  async function register(email, password, role = "student") {
    const session = await authApi.register({ email, password, role });
    saveSession(session);
    setUser(session.user);
  }

  function logout() {
    clearSession();
    setUser(null);
  }

  const value = useMemo(() => ({ user, login, register, logout }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
