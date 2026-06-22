import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { Plus, Pencil, Trash2, Users, Phone, Mail, UserX, CheckCircle, AlertTriangle, Search, DollarSign } from "lucide-react";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

type StudentRef = { id: number; name: string; ra: string; year: string; turma: string | null };
type Responsavel = {
  id: number; name: string; cpf: string | null; phone: string; whatsapp: string | null;
  email: string | null; relationship: string | null; isFinancialResponsible: boolean;
  notes: string | null; active: boolean; students: StudentRef[]; createdAt: string;
};

const emptyForm = {
  name: "", cpf: "", phone: "", whatsapp: "", email: "",
  relationship: "", isFinancialResponsible: true, notes: "", studentIds: [] as number[],
};

function formatPhone(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0,2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`;
  return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`;
}

export default function ResponsaveisPage() {
  const { toast } = useToast();
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const [students, setStudents] = useState<StudentRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [studentSearch, setStudentSearch] = useState("");

  const loadAll = async () => {
    setLoading(true);
    try {
      const [resps, studs] = await Promise.all([
        fetch(`${API_BASE}/responsaveis`).then(r => r.json()),
        fetch(`${API_BASE}/students`).then(r => r.json()),
      ]);
      setResponsaveis(resps);
      setStudents(studs.map((s: any) => ({ id: s.id, name: s.name, ra: s.ra, year: s.year, turma: s.turma })));
    } catch {
      toast({ title: "Erro ao carregar dados.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const openCreate = () => {
    setEditId(null);
    setForm(emptyForm);
    setStudentSearch("");
    setOpen(true);
  };

  const openEdit = (r: Responsavel) => {
    setEditId(r.id);
    setForm({
      name: r.name, cpf: r.cpf ?? "", phone: r.phone, whatsapp: r.whatsapp ?? "",
      email: r.email ?? "", relationship: r.relationship ?? "",
      isFinancialResponsible: r.isFinancialResponsible, notes: r.notes ?? "",
      studentIds: r.students.map(s => s.id),
    });
    setStudentSearch("");
    setOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.name || !form.phone) {
      toast({ title: "Nome e telefone são obrigatórios.", variant: "destructive" });
      return;
    }
    if (form.studentIds.length === 0) {
      toast({ title: "Vincule ao menos um filho(a). Sem alunos vinculados, o perfil ficará inativo.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const url = editId ? `${API_BASE}/responsaveis/${editId}` : `${API_BASE}/responsaveis`;
      const method = editId ? "PATCH" : "POST";
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (!res.ok) throw new Error();
      await loadAll();
      setOpen(false);
      toast({ title: editId ? "Responsável atualizado." : "Responsável cadastrado com sucesso." });
    } catch {
      toast({ title: "Erro ao salvar responsável.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await fetch(`${API_BASE}/responsaveis/${deleteId}`, { method: "DELETE" });
      await loadAll();
      setDeleteId(null);
      toast({ title: "Responsável excluído." });
    } catch {
      toast({ title: "Erro ao excluir.", variant: "destructive" });
    }
  };

  const toggleStudent = (id: number) => {
    setForm(f => ({
      ...f,
      studentIds: f.studentIds.includes(id) ? f.studentIds.filter(x => x !== id) : [...f.studentIds, id],
    }));
  };

  const filtered = responsaveis.filter(r =>
    r.name.toLowerCase().includes(search.toLowerCase()) ||
    r.phone.includes(search) ||
    (r.email ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const filteredStudents = students.filter(s =>
    s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
    s.ra.toLowerCase().includes(studentSearch.toLowerCase())
  );

  const inactive = responsaveis.filter(r => !r.active || r.students.length === 0).length;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Responsáveis</h1>
          <p className="text-muted-foreground text-sm mt-1">Cadastro de pais e responsáveis com vínculo aos alunos</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4 mr-2" /> Novo Responsável
        </Button>
      </div>

      {inactive > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-3 flex items-center gap-2 text-sm text-amber-700 dark:text-amber-400">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span><strong>{inactive}</strong> perfil(s) sem filhos vinculados — considerados inativos. Vincule um aluno para ativar o acesso.</span>
        </div>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Buscar por nome, telefone ou e-mail..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-muted-foreground">Carregando...</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p>{search ? "Nenhum responsável encontrado." : "Nenhum responsável cadastrado ainda."}</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((r, i) => {
                const isActive = r.active && r.students.length > 0;
                return (
                  <motion.div
                    key={r.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.03 }}
                    className={cn("flex items-start justify-between px-5 py-4 hover:bg-muted/30 transition-colors", !isActive && "opacity-60")}
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className={cn("w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0",
                        isActive ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                      )}>
                        {r.name.charAt(0)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm">{r.name}</span>
                          {r.relationship && <span className="text-xs text-muted-foreground">({r.relationship})</span>}
                          {r.isFinancialResponsible && (
                            <Badge variant="secondary" className="text-xs py-0 h-5 flex items-center gap-1">
                              <DollarSign className="w-2.5 h-2.5" /> Resp. Financeiro
                            </Badge>
                          )}
                          <span className={cn("text-xs px-2 py-0.5 rounded-full", isActive ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400")}>
                            {isActive ? "Ativo" : "Inativo"}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 flex-wrap">
                          <span className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="w-3 h-3" />{r.phone}</span>
                          {r.email && <span className="text-xs text-muted-foreground flex items-center gap-1"><Mail className="w-3 h-3" />{r.email}</span>}
                        </div>
                        {r.students.length > 0 ? (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {r.students.map(s => (
                              <span key={s.id} className="text-xs bg-accent/10 text-accent px-2 py-0.5 rounded-full">
                                {s.name} ({s.ra})
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 mt-1 text-xs text-amber-600 dark:text-amber-400">
                            <UserX className="w-3 h-3" /> Nenhum filho vinculado — perfil inativo
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1 ml-3 shrink-0">
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(r)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteId(r.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? "Editar Responsável" : "Novo Responsável"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5 col-span-2">
                <Label>Nome completo *</Label>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Nome do responsável" />
              </div>
              <div className="space-y-1.5">
                <Label>Telefone *</Label>
                <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: formatPhone(e.target.value) }))} placeholder="(11) 99999-9999" />
              </div>
              <div className="space-y-1.5">
                <Label>WhatsApp</Label>
                <Input value={form.whatsapp} onChange={e => setForm(f => ({ ...f, whatsapp: formatPhone(e.target.value) }))} placeholder="(11) 99999-9999" />
              </div>
              <div className="space-y-1.5">
                <Label>CPF</Label>
                <Input value={form.cpf} onChange={e => setForm(f => ({ ...f, cpf: e.target.value }))} placeholder="000.000.000-00" />
              </div>
              <div className="space-y-1.5">
                <Label>E-mail</Label>
                <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="email@exemplo.com" />
              </div>
              <div className="space-y-1.5">
                <Label>Parentesco</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                  value={form.relationship}
                  onChange={e => setForm(f => ({ ...f, relationship: e.target.value }))}
                >
                  <option value="">Selecionar...</option>
                  <option value="Pai">Pai</option>
                  <option value="Mãe">Mãe</option>
                  <option value="Avô/Avó">Avô/Avó</option>
                  <option value="Tio/Tia">Tio/Tia</option>
                  <option value="Responsável legal">Responsável legal</option>
                  <option value="Outro">Outro</option>
                </select>
              </div>
              <div className="col-span-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="fin-resp"
                  checked={form.isFinancialResponsible}
                  onChange={e => setForm(f => ({ ...f, isFinancialResponsible: e.target.checked }))}
                  className="w-4 h-4 accent-primary"
                />
                <Label htmlFor="fin-resp" className="cursor-pointer flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-muted-foreground" />
                  Responsável financeiro (pode pagar boletos e ver comprovantes)
                </Label>
              </div>
            </div>

            <div className="border-t pt-3 space-y-2">
              <p className="text-sm font-semibold flex items-center gap-1.5">
                Filhos / Alunos vinculados *
                <span className="text-xs font-normal text-muted-foreground">(obrigatório para ativar o perfil)</span>
              </p>
              {form.studentIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {form.studentIds.map(id => {
                    const s = students.find(x => x.id === id);
                    return s ? (
                      <span key={id} className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                        {s.name}
                        <button type="button" onClick={() => toggleStudent(id)} className="hover:text-red-500 ml-0.5">×</button>
                      </span>
                    ) : null;
                  })}
                </div>
              )}
              <Input
                placeholder="Buscar aluno por nome ou RA..."
                value={studentSearch}
                onChange={e => setStudentSearch(e.target.value)}
                className="text-sm"
              />
              <div className="border rounded-lg max-h-40 overflow-y-auto divide-y divide-border">
                {filteredStudents.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-3">Nenhum aluno encontrado</p>
                ) : filteredStudents.map(s => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleStudent(s.id)}
                    className={cn("w-full text-left px-3 py-2 text-sm hover:bg-muted/50 transition-colors flex items-center justify-between",
                      form.studentIds.includes(s.id) && "bg-primary/5"
                    )}
                  >
                    <span>{s.name} <span className="text-xs text-muted-foreground">({s.ra} · {s.year}{s.turma ? ` · ${s.turma}` : ""})</span></span>
                    {form.studentIds.includes(s.id) && <CheckCircle className="w-4 h-4 text-primary" />}
                  </button>
                ))}
              </div>
              {form.studentIds.length === 0 && (
                <p className="text-xs text-amber-600 dark:text-amber-400">⚠️ Sem filhos vinculados, o perfil ficará inativo.</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={saving}>
              {saving ? "Salvando..." : editId ? "Salvar" : "Cadastrar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={v => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Responsável</AlertDialogTitle>
            <AlertDialogDescription>Tem certeza? Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
