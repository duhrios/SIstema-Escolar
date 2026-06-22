import { createContext, useContext, useState } from "react";

export type UserRole = "admin" | "secretaria" | "diretor" | "vice_diretor" | "professor" | "financeiro";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  canViewIncidents?: boolean;
}

interface AuthContextType {
  user: AuthUser | null;
  login: (user: AuthUser) => void;
  logout: () => void;
  isAdmin: boolean;
  isSecretaria: boolean;
  isDiretor: boolean;
  isProfessor: boolean;
  isFinanceiro: boolean;
  canViewIncidents: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const stored = localStorage.getItem("escola-auth-user");
    if (stored) {
      try { return JSON.parse(stored); } catch { return null; }
    }
    return null;
  });

  const login = (u: AuthUser) => {
    setUser(u);
    localStorage.setItem("escola-auth-user", JSON.stringify(u));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("escola-auth-user");
  };

  const isAdmin = user?.role === "admin";
  const isSecretaria = user?.role === "secretaria" || isAdmin;
  const isDiretor = user?.role === "diretor" || user?.role === "vice_diretor" || isAdmin;
  const isProfessor = user?.role === "professor";
  const isFinanceiro = user?.role === "financeiro" || isAdmin;
  const canViewIncidents = isAdmin || isDiretor || isProfessor || !!user?.canViewIncidents;

  return (
    <AuthContext.Provider value={{ user, login, logout, isAdmin, isSecretaria, isDiretor, isProfessor, isFinanceiro, canViewIncidents }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
