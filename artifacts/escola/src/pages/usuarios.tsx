import { useState } from "react";
import { useListUsers, useCreateUser, useUpdateUser, useDeleteUser, getListUsersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { Plus, Pencil, Trash2, Users, Phone, MessageCircle } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";

const roleLabels: Record<string, string> = {
  admin: "Administrador",
  secretaria: "Secretaria",
  diretor: "Diretor",
  vice_diretor: "Vice-Diretor",
  professor: "Professor",
  financeiro: "Financeiro",
};

const roleBadgeClass: Record<string, string> = {
  admin: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  secretaria: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400",
  diretor: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  vice_diretor: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  professor: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  financeiro: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
};

const emptyForm = {
  name: "", email: "", role: "professor", phone: "", whatsapp: "",
  subjects: "", years: "", canViewIncidents: false, password: "",
};

export default function UsuariosPage() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: users, isLoading } = useListUsers({}, { query: { queryKey: getListUsersQueryKey() } });
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();

  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [editUser, setEditUser] = useState<any | null>(null);
  const [form, setForm] = useState(emptyForm);

  const invalidate = () => qc.invalidateQueries({ queryKey: getListUsersQueryKey() });

  const openCreate = () => { setForm(emptyForm); setEditUser(null); setOpen(true); };
  const openEdit = (u: any) => {
    setEditUser(u);
    setForm({
      name: u.name, email: u.email, role: u.role, phone: u.phone ?? "",
      whatsapp: u.whatsapp ?? "", subjects: u.subjects ?? "", years: u.years ?? "",
      canViewIncidents: u.canViewIncidents ?? false, password: "",
    });
    setOpen(true);
  };

  const handleSubmit = () => {
    const payload = { ...form, canViewIncidents: form.canViewIncidents };
    if (editUser) {
      updateUser.mutate({ id: editUser.id, data: payload }, {
        onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Usuario atualizado com sucesso." }); },
        onError: () => toast({ title: "Erro ao atualizar usuario.", variant: "destructive" }),
      });
    } else {
      createUser.mutate({ data: payload }, {
        onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Usuario criado com sucesso." }); },
        onError: () => toast({ title: "Erro ao criar usuario.", variant: "destructive" }),
      });
    }
  };

  const handleDelete = (id: number) => {
    deleteUser.mutate({ id }, {
      onSuccess: () => { invalidate(); setDeleteId(null); toast({ title: "Usuario excluido." }); },
      onError: () => toast({ title: "Erro ao excluir usuario.", variant: "destructive" }),
    });
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Usuarios</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie professores e equipe administrativa</p>
        </div>
        {isAdmin && (
          <Button onClick={openCreate} data-testid="btn-create-user">
            <Plus className="w-4 h-4 mr-2" /> Novo Usuario
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[0,1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : !users || users.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p>Nenhum usuario cadastrado</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {users.map((u, i) => (
                <motion.div
                  key={u.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="flex items-center justify-between px-5 py-4 hover:bg-muted/30 transition-colors"
                  data-testid={`row-user-${u.id}`}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                      {u.name.charAt(0)}
                    </div>
                    <div>
                      <div className="font-medium text-sm">{u.name}</div>
                      <div className="text-xs text-muted-foreground">{u.email}</div>
                      {(u.subjects || u.years) && (
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {u.subjects && <span>Disciplinas: {u.subjects}</span>}
                          {u.years && <span className="ml-2">Anos: {u.years}</span>}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {u.phone && <Phone className="w-3.5 h-3.5 text-muted-foreground" />}
                    {u.whatsapp && <MessageCircle className="w-3.5 h-3.5 text-green-500" />}
                    {u.canViewIncidents && (
                      <span className="text-xs bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 px-2 py-0.5 rounded-full">Ver Ocorrencias</span>
                    )}
                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${roleBadgeClass[u.role] ?? ""}`}>
                      {roleLabels[u.role] ?? u.role}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${u.active ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-muted text-muted-foreground"}`}>
                      {u.active ? "Ativo" : "Inativo"}
                    </span>
                    {isAdmin && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(u)} data-testid={`btn-edit-user-${u.id}`}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteId(u.id)} data-testid={`btn-delete-user-${u.id}`}>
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
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editUser ? "Editar Usuario" : "Novo Usuario"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="u-name">Nome completo</Label>
              <Input id="u-name" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Nome do usuario" data-testid="input-user-name" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-email">Email</Label>
              <Input id="u-email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="email@escola.edu.br" data-testid="input-user-email" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Perfil</Label>
                <Select value={form.role} onValueChange={v => setForm(p => ({ ...p, role: v }))}>
                  <SelectTrigger data-testid="select-user-role"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Administrador</SelectItem>
                    <SelectItem value="secretaria">Secretaria</SelectItem>
                    <SelectItem value="diretor">Diretor</SelectItem>
                    <SelectItem value="vice_diretor">Vice-Diretor</SelectItem>
                    <SelectItem value="professor">Professor</SelectItem>
                    <SelectItem value="financeiro">Financeiro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="u-password">Senha</Label>
                <Input id="u-password" type="password" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} placeholder="••••••" data-testid="input-user-password" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="u-phone">Telefone</Label>
                <Input id="u-phone" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="(11) 99999-9999" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="u-whatsapp">WhatsApp</Label>
                <Input id="u-whatsapp" value={form.whatsapp} onChange={e => setForm(p => ({ ...p, whatsapp: e.target.value }))} placeholder="(11) 99999-9999" />
              </div>
            </div>
            {form.role === "professor" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="u-subjects">Disciplinas (separadas por virgula)</Label>
                  <Input id="u-subjects" value={form.subjects} onChange={e => setForm(p => ({ ...p, subjects: e.target.value }))} placeholder="Matematica, Fisica" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="u-years">Anos que leciona (separados por virgula)</Label>
                  <Input id="u-years" value={form.years} onChange={e => setForm(p => ({ ...p, years: e.target.value }))} placeholder="6o ano, 7o ano" />
                </div>
              </>
            )}
            <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/30">
              <div>
                <div className="text-sm font-medium">Pode ver ocorrencias</div>
                <div className="text-xs text-muted-foreground">Permite acesso ao modulo de ocorrencias</div>
              </div>
              <Switch checked={form.canViewIncidents} onCheckedChange={v => setForm(p => ({ ...p, canViewIncidents: v }))} data-testid="switch-can-view-incidents" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={createUser.isPending || updateUser.isPending} data-testid="btn-submit-user">
              {editUser ? "Salvar alteracoes" : "Criar usuario"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir usuario?</AlertDialogTitle>
            <AlertDialogDescription>Esta acao nao pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => deleteId && handleDelete(deleteId)}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
