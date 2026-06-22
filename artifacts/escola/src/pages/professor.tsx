import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import {
  CheckCircle, XCircle, AlertCircle, CalendarDays, Plus, Pencil, Trash2,
  ClipboardList, FileSpreadsheet, Download, Upload, CheckCircle2
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";
import * as XLSX from "xlsx";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

async function apiGet(path: string) {
  const res = await fetch(API_BASE + path);
  if (!res.ok) throw new Error("Erro ao carregar.");
  return res.json();
}

async function apiPost(path: string, body: any) {
  const res = await fetch(API_BASE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error("Erro ao salvar.");
  return res.json();
}

async function apiPatch(path: string, body: any) {
  const res = await fetch(API_BASE + path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function apiDelete(path: string) {
  return fetch(API_BASE + path, { method: "DELETE" });
}

const statusConfig: Record<string, { label: string; icon: any; className: string; bg: string }> = {
  presente: { label: "Presente", icon: CheckCircle, className: "text-green-600", bg: "bg-green-50 border-green-200" },
  ausente: { label: "Ausente", icon: XCircle, className: "text-red-500", bg: "bg-red-50 border-red-200" },
  justificado: { label: "Justificado", icon: AlertCircle, className: "text-amber-500", bg: "bg-amber-50 border-amber-200" },
};

const agendaTypeConfig: Record<string, { label: string; className: string }> = {
  atividade: { label: "Atividade", className: "bg-blue-100 text-blue-700" },
  prova: { label: "Prova", className: "bg-red-100 text-red-700" },
  reuniao: { label: "Reunião", className: "bg-purple-100 text-purple-700" },
  outro: { label: "Outro", className: "bg-muted text-muted-foreground" },
};

function todayDate() {
  return new Date().toISOString().split("T")[0];
}

function formatDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
}

function downloadAgendaTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([
    ["Título", "Tipo", "Data", "Hora", "Turma", "Descrição"],
    ["Prova de Matemática", "prova", "2025-07-15", "08:00", "6A", "Capítulos 1 a 5"],
    ["Entrega de Atividade", "atividade", "2025-07-20", "10:00", "7B", "Trabalho em grupo"],
    ["Reunião de Pais", "reuniao", "2025-07-25", "19:00", "", "Reunião bimestral"],
  ]);
  ws["!cols"] = [{ wch: 30 }, { wch: 12 }, { wch: 12 }, { wch: 8 }, { wch: 8 }, { wch: 40 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Agenda");
  XLSX.writeFile(wb, "modelo_agenda.xlsx");
}

function parseExcelAgenda(file: File): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target?.result, { type: "array" });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<any>(sheet, { defval: "" });
        const items = rows.map((row: any) => ({
          title: String(row["Título"] ?? row["Titulo"] ?? row["title"] ?? "").trim(),
          type: String(row["Tipo"] ?? row["type"] ?? "outro").trim().toLowerCase(),
          date: String(row["Data"] ?? row["date"] ?? todayDate()).trim(),
          time: String(row["Hora"] ?? row["time"] ?? "").trim(),
          turma: String(row["Turma"] ?? row["turma"] ?? "").trim(),
          description: String(row["Descrição"] ?? row["Descricao"] ?? row["description"] ?? "").trim(),
        })).filter((i: any) => i.title && i.date);
        resolve(items);
      } catch (err) { reject(err); }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

export default function ProfessorPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"chamada" | "agenda">("chamada");

  // Chamada
  const [chamadaDate, setChamadaDate] = useState(todayDate());
  const [chamadaTurma, setChamadaTurma] = useState("");
  const [students, setStudents] = useState<any[]>([]);
  const [chamadas, setChamadas] = useState<Record<number, string>>({});
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [savingChamada, setSavingChamada] = useState(false);
  const [turmas, setTurmas] = useState<string[]>([]);

  // Agenda
  const [agendaItems, setAgendaItems] = useState<any[]>([]);
  const [agendaOpen, setAgendaOpen] = useState(false);
  const [editAgenda, setEditAgenda] = useState<any | null>(null);
  const [agendaForm, setAgendaForm] = useState({ title: "", description: "", date: todayDate(), time: "", turma: "", type: "atividade" });

  // Excel import for agenda
  const [importOpen, setImportOpen] = useState(false);
  const [excelPreview, setExcelPreview] = useState<any[]>([]);
  const [excelFileName, setExcelFileName] = useState("");
  const [excelParsing, setExcelParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const excelInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadTurmas();
    loadAgenda();
  }, []);

  useEffect(() => {
    if (chamadaTurma) loadStudents();
  }, [chamadaTurma, chamadaDate]);

  const loadTurmas = async () => {
    try {
      const data = await apiGet("/turmas");
      setTurmas(data.map((t: any) => t.name));
    } catch {}
  };

  const loadStudents = async () => {
    setLoadingStudents(true);
    try {
      const data = await apiGet(`/students?year=${encodeURIComponent(chamadaTurma)}`);
      setStudents(data.filter((s: any) => s.active));
      const existing = await apiGet(`/chamadas?date=${chamadaDate}&professorId=${user?.id}&turma=${encodeURIComponent(chamadaTurma)}`);
      const map: Record<number, string> = {};
      for (const c of existing) map[c.studentId] = c.status;
      for (const s of data) {
        if (!map[s.id]) map[s.id] = "presente";
      }
      setChamadas(map);
    } catch { toast({ title: "Erro ao carregar alunos.", variant: "destructive" }); }
    finally { setLoadingStudents(false); }
  };

  const toggleStatus = (studentId: number) => {
    const order = ["presente", "ausente", "justificado"];
    const current = chamadas[studentId] ?? "presente";
    const next = order[(order.indexOf(current) + 1) % order.length];
    setChamadas(p => ({ ...p, [studentId]: next }));
  };

  const saveChamada = async () => {
    if (!user || students.length === 0) return;
    setSavingChamada(true);
    try {
      const entries = students.map(s => ({ studentId: s.id, status: chamadas[s.id] ?? "presente", note: null }));
      await apiPost("/chamadas/batch", { entries, professorId: user.id, date: chamadaDate });
      toast({ title: `Chamada do dia ${formatDate(chamadaDate)} salva com sucesso.` });
    } catch { toast({ title: "Erro ao salvar chamada.", variant: "destructive" }); }
    finally { setSavingChamada(false); }
  };

  const loadAgenda = async () => {
    try {
      const data = await apiGet(`/agenda${user ? `?professorId=${user.id}` : ""}`);
      setAgendaItems(data);
    } catch {}
  };

  const openCreateAgenda = () => {
    setEditAgenda(null);
    setAgendaForm({ title: "", description: "", date: todayDate(), time: "", turma: "", type: "atividade" });
    setAgendaOpen(true);
  };

  const openEditAgenda = (item: any) => {
    setEditAgenda(item);
    setAgendaForm({ title: item.title, description: item.description ?? "", date: item.date, time: item.time ?? "", turma: item.turma ?? "", type: item.type });
    setAgendaOpen(true);
  };

  const submitAgenda = async () => {
    if (!user) return;
    const payload = { ...agendaForm, professorId: user.id };
    try {
      if (editAgenda) {
        await apiPatch(`/agenda/${editAgenda.id}`, payload);
        toast({ title: "Item da agenda atualizado." });
      } else {
        await apiPost("/agenda", payload);
        toast({ title: "Item adicionado à agenda." });
      }
      setAgendaOpen(false);
      loadAgenda();
    } catch { toast({ title: "Erro ao salvar.", variant: "destructive" }); }
  };

  const deleteAgenda = async (id: number) => {
    await apiDelete(`/agenda/${id}`);
    loadAgenda();
    toast({ title: "Item removido." });
  };

  const handleExcelFile = async (file: File) => {
    setExcelParsing(true);
    setExcelFileName(file.name);
    try {
      const rows = await parseExcelAgenda(file);
      setExcelPreview(rows);
      if (rows.length === 0) toast({ title: "Nenhum item válido encontrado no arquivo.", variant: "destructive" });
    } catch {
      toast({ title: "Erro ao ler o arquivo Excel.", variant: "destructive" });
    } finally {
      setExcelParsing(false);
    }
  };

  const handleImportAgenda = async () => {
    if (!user || excelPreview.length === 0) return;
    setImporting(true);
    let imported = 0;
    let errors = 0;
    try {
      for (const item of excelPreview) {
        try {
          await apiPost("/agenda", { ...item, professorId: user.id });
          imported++;
        } catch { errors++; }
      }
      setImportOpen(false);
      setExcelPreview([]);
      setExcelFileName("");
      if (excelInputRef.current) excelInputRef.current.value = "";
      loadAgenda();
      toast({ title: `${imported} item(ns) importado(s) com sucesso.${errors > 0 ? ` ${errors} erro(s).` : ""}` });
    } catch {
      toast({ title: "Erro ao importar.", variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  const presentCount = Object.values(chamadas).filter(v => v === "presente").length;
  const absentCount = Object.values(chamadas).filter(v => v === "ausente").length;
  const justifiedCount = Object.values(chamadas).filter(v => v === "justificado").length;

  const agendaByDate = agendaItems.reduce((acc: Record<string, any[]>, item) => {
    (acc[item.date] = acc[item.date] ?? []).push(item);
    return acc;
  }, {});

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Area do Professor</h1>
        <p className="text-muted-foreground text-sm mt-1">Chamada e agenda de atividades</p>
      </div>

      <div className="flex gap-2">
        <button
          className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2", activeTab === "chamada" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
          onClick={() => setActiveTab("chamada")}
        >
          <ClipboardList className="w-4 h-4" /> Chamada
        </button>
        <button
          className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2", activeTab === "agenda" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
          onClick={() => setActiveTab("agenda")}
        >
          <CalendarDays className="w-4 h-4" /> Agenda
        </button>
      </div>

      {activeTab === "chamada" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="flex gap-3 flex-wrap">
            <div className="space-y-1.5">
              <Label>Data</Label>
              <Input type="date" value={chamadaDate} onChange={e => setChamadaDate(e.target.value)} className="w-auto" />
            </div>
            <div className="space-y-1.5">
              <Label>Turma</Label>
              <select
                className="border border-input bg-background text-sm rounded-md px-3 py-2 h-9"
                value={chamadaTurma}
                onChange={e => setChamadaTurma(e.target.value)}
                data-testid="select-chamada-turma"
              >
                <option value="">Selecione a turma...</option>
                {turmas.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>

          {chamadaTurma && (
            <>
              {students.length > 0 && (
                <div className="flex gap-4 text-sm">
                  <span className="flex items-center gap-1.5 text-green-600"><CheckCircle className="w-4 h-4" />{presentCount} presentes</span>
                  <span className="flex items-center gap-1.5 text-red-500"><XCircle className="w-4 h-4" />{absentCount} ausentes</span>
                  <span className="flex items-center gap-1.5 text-amber-500"><AlertCircle className="w-4 h-4" />{justifiedCount} justificados</span>
                </div>
              )}

              <Card>
                <CardContent className="p-0">
                  {loadingStudents ? (
                    <div className="p-4 space-y-3">{[0,1,2,3].map(i => <Skeleton key={i} className="h-14 w-full" />)}</div>
                  ) : students.length === 0 ? (
                    <div className="py-10 text-center text-muted-foreground">Nenhum aluno encontrado para esta turma</div>
                  ) : (
                    <div className="divide-y divide-border">
                      {students.map((s, i) => {
                        const status = chamadas[s.id] ?? "presente";
                        const cfg = statusConfig[status];
                        const Icon = cfg.icon;
                        return (
                          <motion.div key={s.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                            className="flex items-center gap-3 px-4 py-3 hover:bg-muted/20">
                            <span className="text-xs text-muted-foreground w-5 text-right">{i + 1}</span>
                            {s.photo ? (
                              <img src={s.photo} alt={s.name} className="w-8 h-8 rounded object-cover flex-shrink-0" style={{ aspectRatio: "1/1" }} />
                            ) : (
                              <div className="w-8 h-8 rounded bg-muted text-muted-foreground flex items-center justify-center text-sm font-bold flex-shrink-0">{s.name.charAt(0)}</div>
                            )}
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-sm truncate">{s.name}</div>
                              <div className="text-xs text-muted-foreground">RA: {s.ra}</div>
                            </div>
                            <button
                              className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all", cfg.bg, cfg.className)}
                              onClick={() => toggleStatus(s.id)}
                              data-testid={`btn-chamada-status-${s.id}`}
                            >
                              <Icon className="w-3.5 h-3.5" /> {cfg.label}
                            </button>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {students.length > 0 && (
                <Button onClick={saveChamada} disabled={savingChamada} data-testid="btn-save-chamada">
                  {savingChamada ? "Salvando..." : "Salvar Chamada"}
                </Button>
              )}
            </>
          )}

          {!chamadaTurma && (
            <Card className="border-dashed">
              <CardContent className="py-10 text-center text-muted-foreground">
                <ClipboardList className="w-10 h-10 mx-auto mb-2 opacity-40" />
                <p>Selecione a turma e a data para fazer a chamada</p>
              </CardContent>
            </Card>
          )}
        </motion.div>
      )}

      {activeTab === "agenda" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">{agendaItems.length} item(s) na agenda</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setImportOpen(true)} data-testid="btn-import-agenda">
                <FileSpreadsheet className="w-4 h-4 mr-2" /> Importar Excel
              </Button>
              <Button size="sm" onClick={openCreateAgenda} data-testid="btn-create-agenda">
                <Plus className="w-4 h-4 mr-2" /> Novo Item
              </Button>
            </div>
          </div>

          {agendaItems.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-10 text-center text-muted-foreground">
                <CalendarDays className="w-10 h-10 mx-auto mb-2 opacity-40" />
                <p>Nenhum item na agenda. Adicione atividades, provas e reuniões.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {Object.entries(agendaByDate).sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => (
                <div key={date}>
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">{formatDate(date)}</div>
                  <div className="space-y-2">
                    {items.map((item, i) => {
                      const cfg = agendaTypeConfig[item.type] ?? agendaTypeConfig.outro;
                      return (
                        <motion.div key={item.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                          <Card className="border border-border">
                            <CardContent className="p-3 flex items-start justify-between gap-3">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", cfg.className)}>{cfg.label}</span>
                                  {item.turma && <span className="text-xs text-muted-foreground">{item.turma}</span>}
                                  {item.time && <span className="text-xs text-muted-foreground">{item.time.slice(0, 5)}</span>}
                                </div>
                                <div className="font-medium text-sm">{item.title}</div>
                                {item.description && <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>}
                              </div>
                              <div className="flex gap-1">
                                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEditAgenda(item)}>
                                  <Pencil className="w-3.5 h-3.5" />
                                </Button>
                                <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => deleteAgenda(item.id)}>
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </CardContent>
                          </Card>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* Agenda item create/edit dialog */}
      <Dialog open={agendaOpen} onOpenChange={setAgendaOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editAgenda ? "Editar Item" : "Novo Item da Agenda"}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Titulo</Label>
              <Input value={agendaForm.title} onChange={e => setAgendaForm(p => ({ ...p, title: e.target.value }))} placeholder="Ex: Prova de Matematica" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tipo</Label>
                <Select value={agendaForm.type} onValueChange={v => setAgendaForm(p => ({ ...p, type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="atividade">Atividade</SelectItem>
                    <SelectItem value="prova">Prova</SelectItem>
                    <SelectItem value="reuniao">Reuniao</SelectItem>
                    <SelectItem value="outro">Outro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Turma</Label>
                <select className="border border-input bg-background text-sm rounded-md px-3 py-2 w-full h-9" value={agendaForm.turma} onChange={e => setAgendaForm(p => ({ ...p, turma: e.target.value }))}>
                  <option value="">Todas as turmas</option>
                  {turmas.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Data</Label>
                <Input type="date" value={agendaForm.date} onChange={e => setAgendaForm(p => ({ ...p, date: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Hora (opcional)</Label>
                <Input type="time" value={agendaForm.time} onChange={e => setAgendaForm(p => ({ ...p, time: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Descricao (opcional)</Label>
              <Textarea value={agendaForm.description} onChange={e => setAgendaForm(p => ({ ...p, description: e.target.value }))} rows={3} placeholder="Detalhes sobre esta atividade..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAgendaOpen(false)}>Cancelar</Button>
            <Button onClick={submitAgenda} disabled={!agendaForm.title}>{editAgenda ? "Salvar" : "Adicionar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Excel import dialog for agenda */}
      <Dialog open={importOpen} onOpenChange={v => { setImportOpen(v); if (!v) { setExcelPreview([]); setExcelFileName(""); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-primary" /> Importar Sistemática / Agenda via Excel
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground space-y-1">
              <p className="font-medium text-foreground">Colunas esperadas no Excel:</p>
              <p><strong>Título</strong> (obrigatório) · <strong>Tipo</strong> (atividade, prova, reuniao, outro) · <strong>Data</strong> (AAAA-MM-DD) · <strong>Hora</strong> · <strong>Turma</strong> · <strong>Descrição</strong></p>
            </div>

            <Button variant="outline" size="sm" onClick={downloadAgendaTemplate} className="text-xs w-full">
              <Download className="w-3.5 h-3.5 mr-2" /> Baixar Modelo de Sistemática (Excel)
            </Button>

            <div
              className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/20 transition-colors"
              onClick={() => excelInputRef.current?.click()}
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleExcelFile(f); }}
            >
              <FileSpreadsheet className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {excelParsing ? "Lendo arquivo..." : excelFileName || "Clique ou arraste um arquivo .xlsx, .xls ou .csv"}
              </p>
              <input
                ref={excelInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) handleExcelFile(f); }}
              />
            </div>

            {excelPreview.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  {excelPreview.length} item(ns) encontrado(s) — pré-visualização:
                </p>
                <div className="border border-border rounded-lg overflow-auto max-h-48">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="text-left p-2 font-medium">Título</th>
                        <th className="text-left p-2 font-medium">Tipo</th>
                        <th className="text-left p-2 font-medium">Data</th>
                        <th className="text-left p-2 font-medium">Turma</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {excelPreview.slice(0, 6).map((item, i) => {
                        const cfg = agendaTypeConfig[item.type] ?? agendaTypeConfig.outro;
                        return (
                          <tr key={i} className="hover:bg-muted/20">
                            <td className="p-2 font-medium truncate max-w-[160px]">{item.title}</td>
                            <td className="p-2">
                              <span className={cn("px-1.5 py-0.5 rounded text-xs font-medium", cfg.className)}>{cfg.label}</span>
                            </td>
                            <td className="p-2 font-mono">{item.date}</td>
                            <td className="p-2">{item.turma || "—"}</td>
                          </tr>
                        );
                      })}
                      {excelPreview.length > 6 && (
                        <tr><td colSpan={4} className="p-2 text-center text-muted-foreground">... e mais {excelPreview.length - 6} item(ns)</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportOpen(false)}>Cancelar</Button>
            <Button
              onClick={handleImportAgenda}
              disabled={excelPreview.length === 0 || importing}
            >
              <Upload className="w-3.5 h-3.5 mr-2" />
              {importing ? "Importando..." : `Importar ${excelPreview.length > 0 ? `${excelPreview.length} item(ns)` : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
