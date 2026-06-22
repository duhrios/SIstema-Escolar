import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { GraduationCap, ArrowLeft, Phone } from "lucide-react";
import { motion } from "framer-motion";

const STORAGE_KEY = "escola-responsavel-session";

export interface ResponsavelSession {
  guardianName: string;
  guardianPhone: string | null;
  students: Array<{ id: number; name: string; ra: string; year: string; turma: string | null; photo: string | null }>;
  activeStudentId: number;
}

export function getResponsavelSession(): ResponsavelSession | null {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    return s ? JSON.parse(s) : null;
  } catch { return null; }
}

export function setResponsavelSession(s: ResponsavelSession) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

export function clearResponsavelSession() {
  localStorage.removeItem(STORAGE_KEY);
}

export default function ResponsavelLoginPage() {
  const [, setLocation] = useLocation();
  const [ra, setRa] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ra || !phone) { setError("Preencha o RA do aluno e o telefone."); return; }
    setLoading(true);
    setError("");
    try {
      const base = import.meta.env.BASE_URL.replace(/\/$/, "");
      const res = await fetch(`${base}/api/responsavel/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ra: ra.trim(), phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Dados incorretos."); return; }
      setResponsavelSession({
        guardianName: data.guardianName,
        guardianPhone: data.guardianPhone,
        students: data.students,
        activeStudentId: data.students[0]?.id ?? 0,
      });
      setLocation("/responsavel");
    } catch {
      setError("Falha na conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-accent/5 via-background to-primary/5 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent mb-4 shadow-lg">
            <GraduationCap className="w-8 h-8 text-accent-foreground" />
          </div>
          <h1 className="text-2xl font-bold">Portal do Responsável</h1>
          <p className="text-muted-foreground text-sm mt-2">Acesse com o RA do aluno e seu telefone cadastrado</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card className="shadow-lg">
            <CardContent className="pt-6">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ra">RA do Aluno</Label>
                  <Input id="ra" placeholder="Ex: RA2025001" value={ra} onChange={e => setRa(e.target.value)} data-testid="input-ra" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Telefone/WhatsApp Cadastrado</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="phone" className="pl-9" placeholder="(11) 99999-9999" value={phone} onChange={e => setPhone(e.target.value)} data-testid="input-phone" />
                  </div>
                </div>
                {error && (
                  <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">{error}</div>
                )}
                <Button type="submit" className="w-full bg-accent text-accent-foreground hover:bg-accent/90" disabled={loading} data-testid="btn-responsavel-login">
                  {loading ? "Verificando..." : "Acessar Portal"}
                </Button>
              </form>
              <div className="mt-4 pt-4 border-t">
                <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => setLocation("/login")}>
                  <ArrowLeft className="w-3.5 h-3.5 mr-2" /> Voltar ao login da escola
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
