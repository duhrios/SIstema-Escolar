import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { GraduationCap, LogIn, Eye, EyeOff } from "lucide-react";
import { motion } from "framer-motion";

export default function LoginPage() {
  const { user, login } = useAuth();
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (user) {
    setLocation("/dashboard");
    return null;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) { setError("Preencha o nome/email e a senha."); return; }
    setLoading(true);
    setError("");
    try {
      const base = import.meta.env.BASE_URL.replace(/\/$/, "");
      const res = await fetch(`${base}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Erro ao fazer login."); return; }
      login({
        id: data.id,
        name: data.name,
        email: data.email,
        role: data.role,
        canViewIncidents: data.canViewIncidents,
      });
      setLocation("/dashboard");
    } catch {
      setError("Falha na conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-accent/5 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="text-center mb-8"
        >
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary mb-4 shadow-lg">
            <GraduationCap className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-foreground">Sistema Escolar</h1>
          <p className="text-muted-foreground mt-2 text-sm">Acesse com seu login e senha</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}>
          <Card className="shadow-lg border-border">
            <CardContent className="pt-6">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Nome de usuário ou E-mail</Label>
                  <Input
                    id="email"
                    type="text"
                    placeholder="Nome completo ou email@escola.edu.br"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    autoComplete="username"
                    data-testid="input-email"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Senha</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      autoComplete="current-password"
                      data-testid="input-password"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      onClick={() => setShowPassword(v => !v)}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2"
                    data-testid="error-message"
                  >
                    {error}
                  </motion.div>
                )}

                <Button type="submit" className="w-full" disabled={loading} data-testid="btn-login">
                  {loading ? (
                    <span className="flex items-center gap-2"><span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" /> Entrando...</span>
                  ) : (
                    <span className="flex items-center gap-2"><LogIn className="w-4 h-4" /> Entrar</span>
                  )}
                </Button>
              </form>

              <div className="mt-6 pt-4 border-t border-border">
                <p className="text-center text-xs text-muted-foreground mb-3">É responsável/pai de aluno?</p>
                <Button
                  variant="outline"
                  className="w-full text-sm"
                  onClick={() => setLocation("/responsavel/login")}
                  data-testid="btn-go-responsavel"
                >
                  Acessar Portal do Responsável
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <details className="mt-4 group">
          <summary className="text-center text-xs text-muted-foreground cursor-pointer hover:text-foreground transition-colors select-none">
            Ver contas de demonstração
          </summary>
          <div className="mt-3 bg-muted/60 rounded-lg p-3 text-xs space-y-1 font-mono border border-border">
            {[
              ["Administrador", "admin@escola.edu.br", "admin123"],
              ["Secretaria", "secretaria@escola.edu.br", "sec123"],
              ["Diretor", "diretor@escola.edu.br", "dir123"],
              ["Vice-Diretor", "vice@escola.edu.br", "vice123"],
              ["Professora", "prof.fernanda@escola.edu.br", "prof123"],
            ].map(([role, email, pwd]) => (
              <button
                key={email}
                type="button"
                className="w-full text-left px-2 py-1 rounded hover:bg-background transition-colors group/item"
                onClick={() => { setEmail(email); setPassword(pwd); }}
              >
                <span className="text-muted-foreground">{role}:</span>{" "}
                <span className="text-foreground/80">{email}</span>{" "}
                <span className="text-muted-foreground opacity-0 group-hover/item:opacity-100">/ {pwd}</span>
              </button>
            ))}
          </div>
        </details>
        <p className="text-center text-xs text-muted-foreground mt-3">
          Sistema Escolar — Acesso restrito a usuários autorizados
        </p>
      </div>
    </div>
  );
}
