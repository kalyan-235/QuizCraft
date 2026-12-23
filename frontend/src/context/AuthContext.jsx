import { createContext, useContext, useEffect, useState } from "react";
import api from "../services/api";
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("quizcraft_user") || "null"); } catch { return null; }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("quizcraft_token")));
  useEffect(() => {
    if (!localStorage.getItem("quizcraft_token")) { setLoading(false); return; }
    api.get("/auth/me").then(({ data }) => setUser(data.user)).catch(() => {
      localStorage.removeItem("quizcraft_token"); localStorage.removeItem("quizcraft_user"); setUser(null);
    }).finally(() => setLoading(false));
  }, []);
  const login = async (payload) => {
    const { data } = await api.post("/auth/login", payload);
    localStorage.setItem("quizcraft_token", data.token);
    localStorage.setItem("quizcraft_user", JSON.stringify(data.user));
    setUser(data.user); return data.user;
  };
  const register = async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    localStorage.setItem("quizcraft_token", data.token);
    localStorage.setItem("quizcraft_user", JSON.stringify(data.user));
    setUser(data.user); return data.user;
  };
  const logout = () => { localStorage.removeItem("quizcraft_token"); localStorage.removeItem("quizcraft_user"); setUser(null); };
  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
