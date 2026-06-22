import { useState, useEffect, useRef } from "react";
import {
  useListStudents, useCreateStudent, useUpdateStudent, useDeleteStudent, useImportStudents,
  getListStudentsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { Plus, Pencil, Trash2, UserSquare2, Search, Upload, Phone, MessageCircle, Users, FileSpreadsheet, Download, CheckCircle, School, X, Camera, MapPin, CreditCard, CalendarDays, LogOut } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";
import * as XLSX from "xlsx";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

const emptyForm = {
  name: "", ra: "", year: "", turma: "", photo: "",
  guardianName: "", guardianPhone: "", guardianWhatsapp: "",
  rg: "", cpf: "", birthDate: "", address: "", exitType: "",
};

const EXIT_TYPES: Record<string, { label: string; color: string }> = {
  responsavel: { label: "Responsável", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
  transporte: { label: "Transporte Escolar", color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" },
  livre: { label: "Saída Livre", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
};

function calcAge(birthDate: string): string {
  if (!birthDate) return "";
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age >= 0 ? `${age} anos` : "";
}

function TurmaAutocomplete({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [allTurmas, setAllTurmas] = useState<string[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`${API_BASE}/turmas`)
      .then(r => r.json())
      .then((data: any[]) => setAllTurmas(data.map(t => t.name)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (value.trim()) {
      setSuggestions(allTurmas.filter(t => t.toLowerCase().includes(value.toLowerCase())));
      setOpen(true);
    } else {
      setSuggestions(allTurmas);
      setOpen(true);
    }
  }, [value, allTurmas]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <Input
        value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={() => setOpen(true)}
        placeholder="Ex: 6A, Maternal MA 2026..."
        data-testid="input-turma"
      />
      {open && suggestions.length > 0 && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-popover border border-border rounded-md shadow-lg max-h-40 overflow-y-auto">
          {suggestions.map(s => (
            <button
              key={s}
              type="button"
              className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors"
              onMouseDown={() => { onChange(s); setOpen(false); }}
            >
              <Users className="inline w-3.5 h-3.5 mr-2 text-muted-foreground" />{s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function downloadExcelTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([
    ["Nome Completo", "RA", "Ano/Série", "Turma", "Nome do Responsável", "Telefone do Responsável", "WhatsApp do Responsável", "RG", "CPF", "Data de Nascimento", "Endereço"],
    ["João Silva", "RA001", "6o ano", "6A", "Maria Silva", "(11) 99999-9999", "(11) 99999-9999", "12.345.678-9", "123.456.789-00", "2012-05-15", "Rua das Flores, 123"],
  ]);
  ws["!cols"] = [{ wch: 25 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 25 }, { wch: 20 }, { wch: 20 }, { wch: 15 }, { wch: 16 }, { wch: 18 }, { wch: 35 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Alunos");
  XLSX.writeFile(wb, "modelo_importacao_alunos.xlsx");
}

function parseExcelStudents(file: File): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<any>(sheet, { defval: "" });
        const students = rows.map((row: any) => ({
          name: row["Nome Completo"] ?? row["Nome"] ?? row["name"] ?? "",
          ra: String(row["RA"] ?? row["ra"] ?? ""),
          year: String(row["Ano/Série"] ?? row["Ano"] ?? row["year"] ?? ""),
          turma: String(row["Turma"] ?? row["turma"] ?? ""),
          guardianName: row["Nome do Responsável"] ?? row["Responsável"] ?? row["guardianName"] ?? "",
          guardianPhone: String(row["Telefone do Responsável"] ?? row["Telefone"] ?? row["guardianPhone"] ?? ""),
          guardianWhatsapp: String(row["WhatsApp do Responsável"] ?? row["WhatsApp"] ?? row["guardianWhatsapp"] ?? ""),
          rg: String(row["RG"] ?? row["rg"] ?? ""),
          cpf: String(row["CPF"] ?? row["cpf"] ?? ""),
          birthDate: String(row["Data de Nascimento"] ?? row["birthDate"] ?? ""),
          address: String(row["Endereço"] ?? row["Endereco"] ?? row["address"] ?? ""),
        })).filter((s: any) => s.name && s.ra);
        resolve(students);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

function formatCpf(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0,3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0,3)}.${d.slice(3,6)}.${d.slice(6)}`;
  return `${d.slice(0,3)}.${d.slice(3,6)}.${d.slice(6,9)}-${d.slice(9)}`;
}

export default function AlunosPage() {
  const { isSecretaria, isAdmin } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [turmaFilter, setTurmaFilter] = useState("");
  const [allTurmas, setAllTurmas] = useState<{ id: number; name: string }[]>([]);
  const [showTurmaManager, setShowTurmaManager] = useState(false);
  const [newTurmaName, setNewTurmaName] = useState("");
  const [turmaLoading, setTurmaLoading] = useState(false);
  const [deleteTurmaId, setDeleteTurmaId] = useState<number | null>(null);
  const [selectedTurmaIds, setSelectedTurmaIds] = useState<Set<number>>(new Set());
  const [deleteBulkTurmas, setDeleteBulkTurmas] = useState(false);

  const params = { ...(search && { search }), ...(yearFilter && { year: yearFilter }) };
  const { data: students, isLoading } = useListStudents(params, { query: { queryKey: getListStudentsQueryKey(params) } });
  const createStudent = useCreateStudent();
  const updateStudent = useUpdateStudent();
  const deleteStudent = useDeleteStudent();
  const importStudents = useImportStudents();

  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [editStudent, setEditStudent] = useState<any | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [importJson, setImportJson] = useState("");
  const [importTab, setImportTab] = useState("excel");
  const [photoUploading, setPhotoUploading] = useState(false);

  const [excelPreview, setExcelPreview] = useState<any[]>([]);
  const [excelFileName, setExcelFileName] = useState("");
  const [excelParsing, setExcelParsing] = useState(false);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const loadTurmas = () => {
    fetch(`${API_BASE}/turmas`)
      .then(r => r.json())
      .then((data: any[]) => setAllTurmas(data.map((t: any) => ({ id: t.id, name: t.name }))))
      .catch(() => {});
  };

  useEffect(() => { loadTurmas(); }, []);

  const handleCreateTurma = async () => {
    const name = newTurmaName.trim();
    if (!name) return;
    setTurmaLoading(true);
    try {
      await fetch(`${API_BASE}/turmas`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      setNewTurmaName("");
      loadTurmas();
      toast({ title: `Turma "${name}" criada com sucesso.` });
    } catch { toast({ title: "Erro ao criar turma.", variant: "destructive" }); }
    setTurmaLoading(false);
  };

  const handleDeleteTurma = async (id: number, name: string) => {
    setTurmaLoading(true);
    try {
      await fetch(`${API_BASE}/turmas/${id}`, { method: "DELETE" });
      setDeleteTurmaId(null);
      setSelectedTurmaIds(prev => { const n = new Set(prev); n.delete(id); return n; });
      loadTurmas();
      toast({ title: `Turma "${name}" excluída.` });
    } catch { toast({ title: "Erro ao excluir turma.", variant: "destructive" }); }
    setTurmaLoading(false);
  };

  const handleDeleteSelectedTurmas = async () => {
    if (selectedTurmaIds.size === 0) return;
    setTurmaLoading(true);
    let count = 0;
    for (const id of selectedTurmaIds) {
      try {
        await fetch(`${API_BASE}/turmas/${id}`, { method: "DELETE" });
        count++;
      } catch {}
    }
    setSelectedTurmaIds(new Set());
    setDeleteBulkTurmas(false);
    loadTurmas();
    toast({ title: `${count} turma(s) excluída(s).` });
    setTurmaLoading(false);
  };

  const toggleTurmaSelect = (id: number) => {
    setSelectedTurmaIds(prev => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  const invalidate = () => qc.invalidateQueries({ queryKey: getListStudentsQueryKey() });

  const openCreate = () => { setForm(emptyForm); setEditStudent(null); setOpen(true); };
  const openEdit = (s: any) => {
    setEditStudent(s);
    setForm({
      name: s.name, ra: s.ra, year: s.year, turma: s.turma ?? "",
      photo: s.photo ?? "", guardianName: s.guardianName ?? "",
      guardianPhone: s.guardianPhone ?? "", guardianWhatsapp: s.guardianWhatsapp ?? "",
      rg: s.rg ?? "", cpf: s.cpf ?? "", birthDate: s.birthDate ?? "", address: s.address ?? "",
      exitType: s.exitType ?? "",
    });
    setOpen(true);
  };

  const handlePhotoFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast({ title: "Selecione um arquivo de imagem.", variant: "destructive" });
      return;
    }
    setPhotoUploading(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      setForm(p => ({ ...p, photo: base64 }));
      setPhotoUploading(false);
    };
    reader.onerror = () => { toast({ title: "Erro ao carregar foto.", variant: "destructive" }); setPhotoUploading(false); };
    reader.readAsDataURL(file);
  };

  const handleSubmit = () => {
    const payload = { ...form, turma: form.turma || undefined };
    if (editStudent) {
      updateStudent.mutate({ id: editStudent.id, data: payload }, {
        onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Aluno atualizado com sucesso." }); },
        onError: () => toast({ title: "Erro ao atualizar aluno.", variant: "destructive" }),
      });
    } else {
      createStudent.mutate({ data: payload }, {
        onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Aluno cadastrado com sucesso." }); },
        onError: () => toast({ title: "Erro ao cadastrar aluno.", variant: "destructive" }),
      });
    }
  };

  const handleImportJson = () => {
    try {
      const data = JSON.parse(importJson);
      const list = Array.isArray(data) ? data : [data];
      importStudents.mutate({ data: { students: list } }, {
        onSuccess: (result) => {
          invalidate();
          setImportJson("");
          toast({ title: `${result.imported} aluno(s) importado(s) com sucesso.` });
          if (result.errors.length > 0) toast({ title: `${result.errors.length} erro(s) na importacao.`, variant: "destructive" });
        },
        onError: () => toast({ title: "Erro na importacao.", variant: "destructive" }),
      });
    } catch {
      toast({ title: "JSON invalido. Verifique o formato.", variant: "destructive" });
    }
  };

  const handleExcelFile = async (file: File) => {
    setExcelParsing(true);
    setExcelFileName(file.name);
    try {
      const rows = await parseExcelStudents(file);
      setExcelPreview(rows);
      if (rows.length === 0) toast({ title: "Nenhum aluno válido encontrado no arquivo.", variant: "destructive" });
    } catch {
      toast({ title: "Erro ao ler o arquivo Excel.", variant: "destructive" });
    } finally {
      setExcelParsing(false);
    }
  };

  const handleImportExcel = () => {
    if (excelPreview.length === 0) return;
    importStudents.mutate({ data: { students: excelPreview } }, {
      onSuccess: (result) => {
        invalidate();
        setExcelPreview([]);
        setExcelFileName("");
        if (excelInputRef.current) excelInputRef.current.value = "";
        toast({ title: `${result.imported} aluno(s) importado(s) com sucesso.` });
        if (result.errors.length > 0) toast({ title: `${result.errors.length} erro(s) na importacao.`, variant: "destructive" });
      },
      onError: () => toast({ title: "Erro na importacao.", variant: "destructive" }),
    });
  };

  const handleDelete = (id: number) => {
    deleteStudent.mutate({ id }, {
      onSuccess: () => { invalidate(); setDeleteId(null); toast({ title: "Aluno excluido." }); },
      onError: () => toast({ title: "Erro ao excluir aluno.", variant: "destructive" }),
    });
  };

  const years = [...new Set(students?.map(s => s.year) ?? [])].sort();

  const filtered = (students ?? []).filter(s => {
    if (turmaFilter && s.turma !== turmaFilter) return false;
    return true;
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Alunos</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie o cadastro de alunos da escola</p>
        </div>
        {(isSecretaria || isAdmin) && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowTurmaManager(true)} data-testid="btn-manage-turmas">
              <School className="w-4 h-4 mr-2" /> Gerenciar Turmas
            </Button>
            <Button onClick={openCreate} data-testid="btn-create-student">
              <Plus className="w-4 h-4 mr-2" /> Novo Aluno
            </Button>
          </div>
        )}
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por nome ou RA..." value={search} onChange={e => setSearch(e.target.value)} data-testid="input-search-students" />
        </div>
        <select
          className="border border-input bg-background text-sm rounded-md px-3 py-2"
          value={yearFilter}
          onChange={e => setYearFilter(e.target.value)}
          data-testid="select-year-filter"
        >
          <option value="">Todos os anos</option>
          {years.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <select
          className="border border-input bg-background text-sm rounded-md px-3 py-2"
          value={turmaFilter}
          onChange={e => setTurmaFilter(e.target.value)}
          data-testid="select-turma-filter"
        >
          <option value="">Todas as turmas</option>
          {allTurmas.map(t => <option key={t.id} value={t.name}>{t.name}</option>)}
        </select>
      </div>

      {/* Import section */}
      {(isSecretaria || isAdmin) && (
        <Card className="border-dashed border-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Upload className="w-4 h-4" /> Importar Alunos
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Tabs value={importTab} onValueChange={setImportTab}>
              <TabsList className="mb-3">
                <TabsTrigger value="excel" className="flex items-center gap-2">
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Excel / CSV
                </TabsTrigger>
                <TabsTrigger value="json">JSON</TabsTrigger>
              </TabsList>

              <TabsContent value="excel" className="space-y-3 mt-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Button variant="outline" size="sm" onClick={downloadExcelTemplate} className="text-xs">
                    <Download className="w-3.5 h-3.5 mr-1.5" /> Baixar Modelo Excel
                  </Button>
                  <span className="text-xs text-muted-foreground">Inclui campos: RG, CPF, data de nascimento, endereço</span>
                </div>
                <div
                  className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/20 transition-colors"
                  onClick={() => excelInputRef.current?.click()}
                  onDragOver={e => e.preventDefault()}
                  onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleExcelFile(f); }}
                >
                  <FileSpreadsheet className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    {excelParsing ? "Lendo arquivo..." : excelFileName ? excelFileName : "Clique ou arraste um arquivo .xlsx, .xls ou .csv"}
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
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      {excelPreview.length} aluno(s) encontrado(s)
                    </p>
                    <div className="border border-border rounded-lg overflow-auto max-h-40">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/50">
                          <tr>
                            <th className="text-left p-2 font-medium">Nome</th>
                            <th className="text-left p-2 font-medium">RA</th>
                            <th className="text-left p-2 font-medium">Ano</th>
                            <th className="text-left p-2 font-medium">Turma</th>
                            <th className="text-left p-2 font-medium">Responsável</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {excelPreview.slice(0, 5).map((s, i) => (
                            <tr key={i} className="hover:bg-muted/20">
                              <td className="p-2">{s.name}</td>
                              <td className="p-2 font-mono">{s.ra}</td>
                              <td className="p-2">{s.year}</td>
                              <td className="p-2">{s.turma}</td>
                              <td className="p-2">{s.guardianName}</td>
                            </tr>
                          ))}
                          {excelPreview.length > 5 && (
                            <tr><td colSpan={5} className="p-2 text-center text-muted-foreground">... e mais {excelPreview.length - 5} aluno(s)</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    <Button size="sm" onClick={handleImportExcel} disabled={importStudents.isPending}>
                      <Upload className="w-3.5 h-3.5 mr-2" /> Importar {excelPreview.length} aluno(s)
                    </Button>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="json" className="space-y-3 mt-0">
                <Textarea
                  placeholder={`Cole o JSON aqui:\n[\n  {"name":"Joao Silva","ra":"RA001","year":"6o ano","turma":"6A","guardianPhone":"(11)99999-9999"},\n  ...\n]`}
                  value={importJson}
                  onChange={e => setImportJson(e.target.value)}
                  rows={4}
                  className="font-mono text-xs"
                  data-testid="textarea-import-json"
                />
                <Button size="sm" onClick={handleImportJson} disabled={!importJson.trim() || importStudents.isPending} data-testid="btn-import-students">
                  <Upload className="w-3.5 h-3.5 mr-2" /> Importar JSON
                </Button>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">{[0,1,2,3].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <UserSquare2 className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p>Nenhum aluno encontrado</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((s, i) => (
                <motion.div
                  key={s.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.03 }}
                  className="flex items-center justify-between px-5 py-4 hover:bg-muted/30 transition-colors"
                  data-testid={`row-student-${s.id}`}
                >
                  <button
                    type="button"
                    className="flex items-center gap-4 flex-1 min-w-0 text-left"
                    onClick={() => openEdit(s)}
                  >
                    {s.photo ? (
                      <img
                        src={s.photo}
                        alt={s.name}
                        className="rounded-lg object-cover border border-border flex-shrink-0"
                        style={{ width: 40, height: 40, aspectRatio: "1/1" }}
                      />
                    ) : (
                      <div className="rounded-lg bg-accent/10 text-accent flex items-center justify-center font-bold text-sm flex-shrink-0"
                        style={{ width: 40, height: 40 }}>
                        {s.name.charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-medium text-sm hover:text-primary transition-colors">{s.name}</div>
                      <div className="text-xs text-muted-foreground">RA: {s.ra}</div>
                      {s.guardianName && <div className="text-xs text-muted-foreground">Resp: {s.guardianName}</div>}
                    </div>
                  </button>
                  <div className="flex items-center gap-2 flex-wrap justify-end shrink-0 ml-3">
                    <span className="text-xs bg-primary/10 text-primary px-2.5 py-1 rounded-full font-medium">{s.year}</span>
                    {(s as any).turma && <span className="text-xs bg-accent/10 text-accent px-2.5 py-1 rounded-full font-medium">{(s as any).turma}</span>}
                    {(s as any).exitType && EXIT_TYPES[(s as any).exitType] && (
                      <span className={cn("text-xs px-2 py-0.5 rounded-full", EXIT_TYPES[(s as any).exitType].color)}>
                        {EXIT_TYPES[(s as any).exitType].label}
                      </span>
                    )}
                    {(s as any).birthDate && <span className="text-xs text-muted-foreground">{calcAge((s as any).birthDate)}</span>}
                    {s.guardianPhone && <Phone className="w-3.5 h-3.5 text-muted-foreground" />}
                    {s.guardianWhatsapp && <MessageCircle className="w-3.5 h-3.5 text-green-500" />}
                    <span className={cn("text-xs px-2 py-0.5 rounded-full", s.active ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-muted text-muted-foreground")}>
                      {s.active ? "Ativo" : "Inativo"}
                    </span>
                    {(isSecretaria || isAdmin) && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(s)} data-testid={`btn-edit-student-${s.id}`}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteId(s.id)} data-testid={`btn-delete-student-${s.id}`}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editStudent ? "Editar Aluno" : "Novo Aluno"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Photo Upload */}
            <div className="flex flex-col items-center gap-3">
              <div
                className="relative group cursor-pointer"
                onClick={() => photoInputRef.current?.click()}
              >
                {form.photo ? (
                  <img
                    src={form.photo}
                    alt="Foto do aluno"
                    className="rounded-xl border-2 border-border object-cover shadow group-hover:opacity-80 transition-opacity"
                    style={{ width: 96, height: 96, aspectRatio: "1/1" }}
                  />
                ) : (
                  <div className="rounded-xl border-2 border-dashed border-border bg-muted/30 flex flex-col items-center justify-center gap-1 group-hover:border-primary/50 transition-colors" style={{ width: 96, height: 96 }}>
                    <Camera className="w-6 h-6 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Foto</span>
                  </div>
                )}
                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="bg-black/50 rounded-xl w-full h-full flex items-center justify-center">
                    <Camera className="w-5 h-5 text-white" />
                  </div>
                </div>
              </div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) handlePhotoFile(f); }}
              />
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => photoInputRef.current?.click()} disabled={photoUploading}>
                  <Upload className="w-3.5 h-3.5 mr-1.5" />
                  {photoUploading ? "Carregando..." : "Escolher foto do PC"}
                </Button>
                {form.photo && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setForm(p => ({ ...p, photo: "" }))}>
                    <X className="w-3.5 h-3.5 mr-1" /> Remover
                  </Button>
                )}
              </div>
            </div>

            {/* Basic fields */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="s-name">Nome completo *</Label>
                <Input id="s-name" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} data-testid="input-student-name" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-ra">RA (Registro do Aluno) *</Label>
                <Input id="s-ra" value={form.ra} onChange={e => setForm(p => ({ ...p, ra: e.target.value }))} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="s-year">Ano/Serie *</Label>
                <Input id="s-year" value={form.year} onChange={e => setForm(p => ({ ...p, year: e.target.value }))} placeholder="6o ano" />
              </div>
              <div className="space-y-1.5">
                <Label>Turma</Label>
                <TurmaAutocomplete value={form.turma} onChange={v => setForm(p => ({ ...p, turma: v }))} />
              </div>
            </div>

            {/* Document fields */}
            <div className="border-t pt-3 space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Dados pessoais</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="s-rg" className="flex items-center gap-1.5"><CreditCard className="w-3.5 h-3.5" /> RG</Label>
                  <Input id="s-rg" value={form.rg} onChange={e => setForm(p => ({ ...p, rg: e.target.value }))} placeholder="12.345.678-9" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-cpf" className="flex items-center gap-1.5"><CreditCard className="w-3.5 h-3.5" /> CPF</Label>
                  <Input id="s-cpf" value={form.cpf} onChange={e => setForm(p => ({ ...p, cpf: formatCpf(e.target.value) }))} placeholder="000.000.000-00" maxLength={14} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-birth" className="flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5" /> Data de nascimento</Label>
                <div className="flex gap-2 items-center">
                  <Input id="s-birth" type="date" value={form.birthDate} onChange={e => setForm(p => ({ ...p, birthDate: e.target.value }))} className="flex-1" />
                  {form.birthDate && (
                    <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-md shrink-0 font-medium">
                      {calcAge(form.birthDate)}
                    </span>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-address" className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> Endereço</Label>
                <Input id="s-address" value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} placeholder="Rua, número, bairro, cidade" />
              </div>
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5"><LogOut className="w-3.5 h-3.5" /> Tipo de saída</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                  value={(form as any).exitType ?? ""}
                  onChange={e => setForm(p => ({ ...p, exitType: e.target.value }))}
                >
                  <option value="">Selecionar...</option>
                  <option value="responsavel">Responsável</option>
                  <option value="transporte">Transporte Escolar</option>
                  <option value="livre">Saída Livre</option>
                </select>
              </div>
            </div>

            {/* Guardian fields */}
            <div className="border-t pt-3 space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Dados do responsável</p>
              <div className="space-y-1.5">
                <Label htmlFor="s-guardian">Nome do Responsavel</Label>
                <Input id="s-guardian" value={form.guardianName} onChange={e => setForm(p => ({ ...p, guardianName: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="s-phone">Telefone do Resp.</Label>
                  <Input id="s-phone" value={form.guardianPhone} onChange={e => setForm(p => ({ ...p, guardianPhone: e.target.value }))} placeholder="(11) 99999-9999" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-whatsapp">WhatsApp do Resp.</Label>
                  <Input id="s-whatsapp" value={form.guardianWhatsapp} onChange={e => setForm(p => ({ ...p, guardianWhatsapp: e.target.value }))} placeholder="(11) 99999-9999" />
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={!form.name || !form.ra || !form.year || createStudent.isPending || updateStudent.isPending} data-testid="btn-submit-student">
              {editStudent ? "Salvar" : "Cadastrar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir aluno?</AlertDialogTitle>
            <AlertDialogDescription>Esta acao excluira o aluno e todas as suas ocorrencias e boletins.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => deleteId && handleDelete(deleteId)}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Turma Manager Dialog */}
      <Dialog open={showTurmaManager} onOpenChange={v => { setShowTurmaManager(v); if (!v) setSelectedTurmaIds(new Set()); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <School className="w-4 h-4" /> Gerenciar Turmas
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="flex gap-2">
              <Input
                placeholder="Ex: 6A, Maternal MA 2026..."
                value={newTurmaName}
                onChange={e => setNewTurmaName(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") handleCreateTurma(); }}
                maxLength={50}
              />
              <Button onClick={handleCreateTurma} disabled={turmaLoading || !newTurmaName.trim()} className="shrink-0">
                <Plus className="w-4 h-4" />
              </Button>
            </div>

            {selectedTurmaIds.size > 0 && (
              <div className="flex items-center justify-between p-2 bg-destructive/10 rounded-lg">
                <span className="text-sm text-destructive font-medium">{selectedTurmaIds.size} selecionada(s)</span>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => setDeleteBulkTurmas(true)}
                  disabled={turmaLoading}
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Excluir selecionadas
                </Button>
              </div>
            )}

            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {allTurmas.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">Nenhuma turma cadastrada</p>
              )}
              {allTurmas.map(t => (
                <div key={t.id} className={cn("flex items-center justify-between px-3 py-2 rounded-lg transition-colors", selectedTurmaIds.has(t.id) ? "bg-destructive/10 border border-destructive/30" : "bg-muted/50")}>
                  <label className="flex items-center gap-2 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={selectedTurmaIds.has(t.id)}
                      onChange={() => toggleTurmaSelect(t.id)}
                      className="rounded border-border"
                    />
                    <Users className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="font-medium text-sm">{t.name}</span>
                  </label>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => setDeleteTurmaId(t.id)}
                    disabled={turmaLoading}
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowTurmaManager(false); setSelectedTurmaIds(new Set()); }}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Single turma delete */}
      <AlertDialog open={deleteTurmaId !== null} onOpenChange={() => setDeleteTurmaId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir turma?</AlertDialogTitle>
            <AlertDialogDescription>
              Os alunos desta turma ficarão sem turma atribuída. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              onClick={() => {
                const t = allTurmas.find(x => x.id === deleteTurmaId);
                if (t) handleDeleteTurma(t.id, t.name);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk turma delete */}
      <AlertDialog open={deleteBulkTurmas} onOpenChange={setDeleteBulkTurmas}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {selectedTurmaIds.size} turma(s)?</AlertDialogTitle>
            <AlertDialogDescription>
              Os alunos das turmas selecionadas ficarão sem turma atribuída. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={handleDeleteSelectedTurmas}>
              Excluir {selectedTurmaIds.size} turma(s)
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
