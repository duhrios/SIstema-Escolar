import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { CreditCard, Download, Search, Settings2, GraduationCap, Bus, LogOut, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

const SETTINGS_KEY = "escola-carteirinha-settings";

type CardSettings = {
  schoolName: string;
  schoolAddress: string;
  validityYear: string;
  logoText: string;
  primaryColor: string;
};

function loadSettings(): CardSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return {
    schoolName: "Sistema Escolar",
    schoolAddress: "",
    validityYear: new Date().getFullYear().toString(),
    logoText: "SE",
    primaryColor: "#1e3a5f",
  };
}

type Student = {
  id: number; name: string; ra: string; year: string; turma: string | null;
  photo: string | null; exitType: string | null;
};

const EXIT_LABELS: Record<string, { label: string; Icon: any }> = {
  responsavel: { label: "Responsável", Icon: Users },
  transporte: { label: "Transporte Escolar", Icon: Bus },
  livre: { label: "Saída Livre", Icon: LogOut },
};

function StudentCard({ student, settings }: { student: Student; settings: CardSettings }) {
  const exit = student.exitType ? EXIT_LABELS[student.exitType] : null;
  return (
    <div
      className="rounded-xl overflow-hidden border-2 border-border shadow-sm bg-white dark:bg-card"
      style={{ width: 260, fontFamily: "sans-serif" }}
    >
      <div className="p-3 text-white flex items-center gap-2" style={{ background: settings.primaryColor }}>
        <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center font-bold text-sm">
          {settings.logoText}
        </div>
        <div className="leading-tight">
          <div className="text-xs font-bold">{settings.schoolName}</div>
          {settings.schoolAddress && <div className="text-[10px] opacity-80">{settings.schoolAddress}</div>}
        </div>
      </div>
      <div className="p-3 flex gap-3">
        {student.photo ? (
          <img src={student.photo} alt={student.name} className="w-16 h-20 object-cover rounded-lg border border-border shrink-0" />
        ) : (
          <div className="w-16 h-20 rounded-lg border-2 border-dashed border-border bg-muted/40 flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6 text-muted-foreground" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="font-bold text-xs leading-tight mb-0.5" style={{ color: settings.primaryColor }}>{student.name}</div>
          <div className="text-xs text-muted-foreground">RA: <span className="font-medium text-foreground">{student.ra}</span></div>
          <div className="text-xs text-muted-foreground">{student.year}{student.turma ? ` · ${student.turma}` : ""}</div>
          {exit && (
            <div className="flex items-center gap-1 mt-1">
              <exit.Icon className="w-3 h-3 text-muted-foreground" />
              <span className="text-[10px] text-muted-foreground">{exit.label}</span>
            </div>
          )}
          <div className="mt-2 text-[10px] text-muted-foreground border-t pt-1">Validade: {settings.validityYear}</div>
        </div>
      </div>
    </div>
  );
}

export default function CarteirinhsPage() {
  const { toast } = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [turmas, setTurmas] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [turmaFilter, setTurmaFilter] = useState("");
  const [settings, setSettings] = useState<CardSettings>(loadSettings);
  const [settingsForm, setSettingsForm] = useState<CardSettings>(loadSettings);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch(`${API_BASE}/students`).then(r => r.json()),
      fetch(`${API_BASE}/turmas`).then(r => r.json()),
    ]).then(([studs, turs]) => {
      setStudents(studs.map((s: any) => ({
        id: s.id, name: s.name, ra: s.ra, year: s.year, turma: s.turma,
        photo: s.photo, exitType: s.exitType,
      })));
      setTurmas(turs.map((t: any) => t.name));
    }).catch(() => toast({ title: "Erro ao carregar dados.", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, []);

  const filtered = students.filter(s => {
    const q = search.toLowerCase();
    if (turmaFilter && s.turma !== turmaFilter) return false;
    if (search && !s.name.toLowerCase().includes(q) && !s.ra.toLowerCase().includes(q)) return false;
    return true;
  });

  const sortedFiltered = [...filtered].sort((a, b) => {
    const ta = a.turma ?? "";
    const tb = b.turma ?? "";
    if (ta !== tb) return ta.localeCompare(tb);
    return a.name.localeCompare(b.name);
  });

  const handlePrint = (subset: Student[]) => {
    const sortedSubset = [...subset].sort((a, b) => {
      const ta = a.turma ?? "";
      const tb = b.turma ?? "";
      if (ta !== tb) return ta.localeCompare(tb);
      return a.name.localeCompare(b.name);
    });
    const win = window.open("", "_blank");
    if (!win) { toast({ title: "Permita pop-ups para gerar as carteirinhas.", variant: "destructive" }); return; }
    const cards = sortedSubset.map(s => {
      const exit = s.exitType ? EXIT_LABELS[s.exitType] : null;
      const photoHtml = s.photo
        ? `<img src="${s.photo}" style="width:64px;height:80px;object-fit:cover;border-radius:8px;border:1px solid #e2e8f0;" />`
        : `<div style="width:64px;height:80px;border:2px dashed #e2e8f0;border-radius:8px;display:flex;align-items:center;justify-content:center;background:#f8fafc;font-size:20px;color:#94a3b8;">⬜</div>`;
      return `
        <div style="width:260px;border:2px solid #e2e8f0;border-radius:12px;overflow:hidden;margin:8px;display:inline-block;vertical-align:top;background:white;font-family:sans-serif;">
          <div style="background:${settings.primaryColor};padding:12px;color:white;display:flex;align-items:center;gap:8px;">
            <div style="width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:13px;">${settings.logoText}</div>
            <div>
              <div style="font-size:11px;font-weight:bold;">${settings.schoolName}</div>
              ${settings.schoolAddress ? `<div style="font-size:9px;opacity:0.8;">${settings.schoolAddress}</div>` : ""}
            </div>
          </div>
          <div style="padding:12px;display:flex;gap:12px;">
            ${photoHtml}
            <div style="flex:1;min-width:0;">
              <div style="font-weight:bold;font-size:11px;color:${settings.primaryColor};margin-bottom:2px;line-height:1.2;">${s.name}</div>
              <div style="font-size:10px;color:#64748b;">RA: <strong style="color:#1e293b;">${s.ra}</strong></div>
              <div style="font-size:10px;color:#64748b;">${s.year}${s.turma ? ` · ${s.turma}` : ""}</div>
              ${exit ? `<div style="font-size:9px;color:#64748b;margin-top:4px;">${exit.label}</div>` : ""}
              <div style="font-size:9px;color:#94a3b8;border-top:1px solid #f1f5f9;padding-top:4px;margin-top:6px;">Validade: ${settings.validityYear}</div>
            </div>
          </div>
        </div>`;
    }).join("");
    win.document.write(`<!DOCTYPE html><html><head><title>Carteirinhas</title><style>
      body{margin:0;padding:16px;background:#fff;}
      @media print{@page{margin:10mm;} body{padding:0;}}
    </style></head><body>${cards}<script>window.onload=()=>{window.print();}<\/script></body></html>`);
    win.document.close();
  };

  const byTurma = Object.entries(
    filtered.reduce((acc: Record<string, Student[]>, s) => {
      const t = s.turma ?? "Sem turma";
      if (!acc[t]) acc[t] = [];
      acc[t].push(s);
      return acc;
    }, {})
  ).sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><CreditCard className="w-6 h-6" /> Carteirinhas</h1>
          <p className="text-muted-foreground text-sm mt-1">Gere e imprima carteirinhas dos alunos por turma ou individualmente</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { setSettingsForm({ ...settings }); setShowSettings(true); }}>
            <Settings2 className="w-4 h-4 mr-2" /> Modelo
          </Button>
          <Button variant="secondary" onClick={() => handlePrint(byTurma.flatMap(([, s]) => s))} disabled={filtered.length === 0}>
            <Download className="w-4 h-4 mr-2" /> Baixar Tudo ({filtered.length})
          </Button>
        </div>
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por nome ou RA..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select
          className="border border-input bg-background text-sm rounded-md px-3 py-2"
          value={turmaFilter}
          onChange={e => setTurmaFilter(e.target.value)}
        >
          <option value="">Todas as turmas</option>
          {turmas.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <CreditCard className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p>Nenhum aluno encontrado</p>
        </div>
      ) : (
        <div className="space-y-6">
          {byTurma.map(([turma, turmaStudents]) => (
            <div key={turma}>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                  <Users className="w-4 h-4" /> {turma} — {turmaStudents.length} aluno(s)
                </h2>
                <Button size="sm" variant="outline" onClick={() => handlePrint(turmaStudents)}>
                  <Download className="w-3.5 h-3.5 mr-1.5" /> Imprimir turma
                </Button>
              </div>
              <div className="flex flex-wrap gap-4">
                {turmaStudents.map((s, i) => (
                  <motion.div key={s.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }}>
                    <div className="relative group">
                      <StudentCard student={s} settings={settings} />
                      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={() => handlePrint([s])}>
                          <Download className="w-3 h-3 mr-1" /> Baixar
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Settings2 className="w-4 h-4" /> Modelo da Carteirinha</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Nome da Escola</Label>
              <Input value={settingsForm.schoolName} onChange={e => setSettingsForm(f => ({ ...f, schoolName: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Endereço / Subtítulo</Label>
              <Input value={settingsForm.schoolAddress} onChange={e => setSettingsForm(f => ({ ...f, schoolAddress: e.target.value }))} placeholder="Rua, número, cidade..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Sigla / Logo (texto)</Label>
                <Input value={settingsForm.logoText} onChange={e => setSettingsForm(f => ({ ...f, logoText: e.target.value.slice(0, 3) }))} maxLength={3} placeholder="SE" />
              </div>
              <div className="space-y-1.5">
                <Label>Validade (ano)</Label>
                <Input value={settingsForm.validityYear} onChange={e => setSettingsForm(f => ({ ...f, validityYear: e.target.value }))} placeholder="2025" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Cor principal</Label>
              <div className="flex items-center gap-2">
                <input type="color" value={settingsForm.primaryColor} onChange={e => setSettingsForm(f => ({ ...f, primaryColor: e.target.value }))} className="w-10 h-10 rounded border cursor-pointer" />
                <Input value={settingsForm.primaryColor} onChange={e => setSettingsForm(f => ({ ...f, primaryColor: e.target.value }))} className="font-mono text-sm" />
              </div>
            </div>
            <div className="border rounded-lg p-3 bg-muted/30">
              <p className="text-xs text-muted-foreground mb-2">Pré-visualização:</p>
              {students[0] && <StudentCard student={students[0]} settings={settingsForm} />}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSettings(false)}>Cancelar</Button>
            <Button onClick={() => {
              localStorage.setItem(SETTINGS_KEY, JSON.stringify(settingsForm));
              setSettings({ ...settingsForm });
              setShowSettings(false);
              toast({ title: "Modelo salvo." });
            }}>Salvar Modelo</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
