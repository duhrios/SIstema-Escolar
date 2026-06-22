import { useState } from "react";
import {
  useListIncidents, useCreateIncident, useUpdateIncident, useDeleteIncident,
  useListStudents, useListUsers, getListIncidentsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { Plus, Pencil, Trash2, AlertTriangle, Eye, MessageSquare } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";

const severityConfig: Record<string, { label: string; className: string }> = {
  baixa: { label: "Baixa", className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  media: { label: "Media", className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" },
  alta: { label: "Alta", className: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" },
};

const statusConfig: Record<string, { label: string; className: string }> = {
  aberta: { label: "Aberta", className: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" },
  em_andamento: { label: "Em Andamento", className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" },
  resolvida: { label: "Resolvida", className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const emptyForm = { studentId: "", reportedBy: "", description: "", severity: "baixa", status: "aberta" };

export default function OcorrenciasPage() {
  const { user, isAdmin, canViewIncidents } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: incidents, isLoading } = useListIncidents({}, { query: { queryKey: getListIncidentsQueryKey() } });
  const { data: students } = useListStudents({});
  const { data: users } = useListUsers({});
  const createIncident = useCreateIncident();
  const updateIncident = useUpdateIncident();
  const deleteIncident = useDeleteIncident();

  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [editIncident, setEditIncident] = useState<any | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [severityFilter, setSeverityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const invalidate = () => qc.invalidateQueries({ queryKey: getListIncidentsQueryKey() });

  const openCreate = () => {
    setForm({ ...emptyForm, reportedBy: String(user?.id ?? "") });
    setEditIncident(null);
    setOpen(true);
  };
  const openEdit = (inc: any) => {
    setEditIncident(inc);
    setForm({ studentId: String(inc.studentId), reportedBy: String(inc.reportedBy), description: inc.description, severity: inc.severity, status: inc.status });
    setOpen(true);
  };

  const handleSubmit = () => {
    if (editIncident) {
      updateIncident.mutate({ id: editIncident.id, data: { description: form.description, severity: form.severity, status: form.status } }, {
        onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Ocorrencia atualizada." }); },
        onError: () => toast({ title: "Erro ao atualizar.", variant: "destructive" }),
      });
    } else {
      createIncident.mutate({ data: { studentId: parseInt(form.studentId), reportedBy: parseInt(form.reportedBy), description: form.description, severity: form.severity, status: form.status } }, {
        onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Ocorrencia registrada com sucesso." }); },
        onError: () => toast({ title: "Erro ao registrar ocorrencia.", variant: "destructive" }),
      });
    }
  };

  const filtered = (incidents ?? []).filter(inc => {
    if (severityFilter && inc.severity !== severityFilter) return false;
    if (statusFilter && inc.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Ocorrencias</h1>
          <p className="text-muted-foreground text-sm mt-1">Registro e acompanhamento de ocorrencias escolares</p>
        </div>
        {canViewIncidents && (
          <Button onClick={openCreate} data-testid="btn-create-incident">
            <Plus className="w-4 h-4 mr-2" /> Nova Ocorrencia
          </Button>
        )}
      </div>

      <div className="flex gap-3">
        <select className="border border-input bg-background text-sm rounded-md px-3 py-2" value={severityFilter} onChange={e => setSeverityFilter(e.target.value)} data-testid="select-severity-filter">
          <option value="">Todas as gravidades</option>
          <option value="baixa">Baixa</option>
          <option value="media">Media</option>
          <option value="alta">Alta</option>
        </select>
        <select className="border border-input bg-background text-sm rounded-md px-3 py-2" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} data-testid="select-status-filter">
          <option value="">Todos os status</option>
          <option value="aberta">Aberta</option>
          <option value="em_andamento">Em Andamento</option>
          <option value="resolvida">Resolvida</option>
        </select>
        <span className="text-sm text-muted-foreground self-center">{filtered.length} ocorrencia(s)</span>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">{[0,1,2,3].map(i => <Skeleton key={i} className="h-24 w-full" />)}</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <AlertTriangle className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p>Nenhuma ocorrencia encontrada</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((inc, i) => (
                <motion.div
                  key={inc.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="px-5 py-4 hover:bg-muted/30 transition-colors"
                  data-testid={`row-incident-${inc.id}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-sm">{inc.studentName ?? `Aluno #${inc.studentId}`}</span>
                        <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", severityConfig[inc.severity]?.className)}>
                          {severityConfig[inc.severity]?.label}
                        </span>
                        <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", statusConfig[inc.status ?? "aberta"]?.className)}>
                          {statusConfig[inc.status ?? "aberta"]?.label}
                        </span>
                      </div>
                      <p className="text-sm text-foreground/80 leading-snug">{inc.description}</p>
                      <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground flex-wrap">
                        <span>Registrado por: {(inc as any).reportedByName ?? `Usuario #${inc.reportedBy}`}</span>
                        <span>·</span>
                        <span>{formatDate(inc.createdAt)}</span>
                        {inc.notificationSent && <span className="text-green-600 dark:text-green-400">· Notificacao enviada</span>}
                        {(inc as any).parentReadAt && (
                          <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
                            <Eye className="w-3 h-3" /> Lido pelo responsavel
                          </span>
                        )}
                      </div>
                      {(inc as any).parentObservation && (
                        <div className="mt-2 pt-2 border-t border-border/60">
                          <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                            <MessageSquare className="w-3 h-3" /> Obs. do responsavel:
                          </p>
                          <p className="text-xs italic text-muted-foreground mt-0.5">{(inc as any).parentObservation}</p>
                        </div>
                      )}
                    </div>
                    {(isAdmin || inc.reportedBy === user?.id) && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(inc)} data-testid={`btn-edit-incident-${inc.id}`}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteId(inc.id)} data-testid={`btn-delete-incident-${inc.id}`}>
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editIncident ? "Editar Ocorrencia" : "Nova Ocorrencia"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {!editIncident && (
              <>
                <div className="space-y-1.5">
                  <Label>Aluno</Label>
                  <Select value={form.studentId} onValueChange={v => setForm(p => ({ ...p, studentId: v }))}>
                    <SelectTrigger data-testid="select-incident-student"><SelectValue placeholder="Selecione o aluno..." /></SelectTrigger>
                    <SelectContent>
                      {(students ?? []).map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name} — {s.year}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Registrado por</Label>
                  <Select value={form.reportedBy} onValueChange={v => setForm(p => ({ ...p, reportedBy: v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione o usuario..." /></SelectTrigger>
                    <SelectContent>
                      {(users ?? []).map(u => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="inc-desc">Descricao da ocorrencia</Label>
              <Textarea id="inc-desc" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={4} placeholder="Descreva o ocorrido..." data-testid="textarea-incident-description" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Gravidade</Label>
                <Select value={form.severity} onValueChange={v => setForm(p => ({ ...p, severity: v }))}>
                  <SelectTrigger data-testid="select-incident-severity"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="baixa">Baixa</SelectItem>
                    <SelectItem value="media">Media</SelectItem>
                    <SelectItem value="alta">Alta</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={v => setForm(p => ({ ...p, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="aberta">Aberta</SelectItem>
                    <SelectItem value="em_andamento">Em Andamento</SelectItem>
                    <SelectItem value="resolvida">Resolvida</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={createIncident.isPending || updateIncident.isPending} data-testid="btn-submit-incident">
              {editIncident ? "Salvar" : "Registrar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir ocorrencia?</AlertDialogTitle>
            <AlertDialogDescription>Esta acao nao pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => deleteId && deleteIncident.mutate({ id: deleteId }, { onSuccess: () => { invalidate(); setDeleteId(null); } })}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
