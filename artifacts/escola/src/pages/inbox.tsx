import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/auth-context";
import { motion } from "framer-motion";
import { MessageCircle, Send, Plus, Trash2, Globe, Users, ChevronRight, Reply, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

const DEPARTMENTS: Record<string, { label: string; color: string }> = {
  secretaria: { label: "Secretaria", color: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400" },
  direcao: { label: "Direção", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
  professores: { label: "Professores", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  financeiro: { label: "Financeiro", color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400" },
};

type Message = {
  id: number; fromUserId: number; toUserId: number | null; department: string | null;
  subject: string; body: string; isGeneral: boolean; parentId: number | null;
  fromName: string; fromRole: string; toName: string | null; createdAt: string;
};

type DraftForm = {
  toUserId: string; department: string; subject: string; body: string;
  isGeneral: boolean; parentId: string;
};

const emptyDraft: DraftForm = { toUserId: "", department: "", subject: "", body: "", isGeneral: false, parentId: "" };

function formatDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export default function InboxPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [users, setUsers] = useState<{ id: number; name: string; role: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "general" | "personal" | string>("all");
  const [selected, setSelected] = useState<Message | null>(null);
  const [showCompose, setShowCompose] = useState(false);
  const [draft, setDraft] = useState<DraftForm>(emptyDraft);
  const [sending, setSending] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const loadMessages = async () => {
    if (!user) return;
    try {
      const msgs = await fetch(`${API_BASE}/inbox?userId=${user.id}`).then(r => r.json());
      setMessages(msgs.reverse());
    } catch { toast({ title: "Erro ao carregar mensagens.", variant: "destructive" }); }
  };

  const loadUsers = async () => {
    try {
      const us = await fetch(`${API_BASE}/users`).then(r => r.json());
      setUsers(us);
    } catch {}
  };

  useEffect(() => {
    Promise.all([loadMessages(), loadUsers()]).finally(() => setLoading(false));
  }, [user]);

  const handleSend = async () => {
    if (!user) return;
    if (!draft.subject || !draft.body) {
      toast({ title: "Assunto e mensagem são obrigatórios.", variant: "destructive" });
      return;
    }
    if (!draft.isGeneral && !draft.toUserId && !draft.department) {
      toast({ title: "Escolha o destinatário ou departamento, ou marque como mensagem geral.", variant: "destructive" });
      return;
    }
    setSending(true);
    try {
      await fetch(`${API_BASE}/inbox`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromUserId: user.id,
          toUserId: draft.toUserId ? parseInt(draft.toUserId) : null,
          department: draft.department || null,
          subject: draft.subject,
          body: draft.body,
          isGeneral: draft.isGeneral,
          parentId: draft.parentId ? parseInt(draft.parentId) : null,
        }),
      });
      await loadMessages();
      setShowCompose(false);
      setDraft(emptyDraft);
      toast({ title: "Mensagem enviada." });
    } catch {
      toast({ title: "Erro ao enviar mensagem.", variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await fetch(`${API_BASE}/inbox/${id}`, { method: "DELETE" });
      setMessages(prev => prev.filter(m => m.id !== id));
      if (selected?.id === id) setSelected(null);
      setDeleteId(null);
      toast({ title: "Mensagem excluída." });
    } catch { toast({ title: "Erro ao excluir.", variant: "destructive" }); }
  };

  const filtered = messages.filter(m => {
    if (filter === "all") return true;
    if (filter === "general") return m.isGeneral;
    if (filter === "personal") return !m.isGeneral && (m.toUserId === user?.id || m.fromUserId === user?.id);
    return m.department === filter;
  });

  const topLevel = filtered.filter(m => !m.parentId);
  const getReplies = (parentId: number) => messages.filter(m => m.parentId === parentId);

  const openReply = (msg: Message) => {
    setDraft({
      ...emptyDraft,
      toUserId: String(msg.fromUserId),
      subject: msg.subject.startsWith("Re:") ? msg.subject : `Re: ${msg.subject}`,
      parentId: String(msg.id),
    });
    setShowCompose(true);
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Inbox className="w-6 h-6" /> Caixa de Mensagens</h1>
          <p className="text-muted-foreground text-sm mt-1">Comunicação interna entre departamentos</p>
        </div>
        <Button onClick={() => { setDraft(emptyDraft); setShowCompose(true); }}>
          <Plus className="w-4 h-4 mr-2" /> Nova Mensagem
        </Button>
      </div>

      <div className="flex gap-2 flex-wrap">
        {[
          { key: "all", label: "Todas", icon: Inbox },
          { key: "general", label: "Geral", icon: Globe },
          { key: "personal", label: "Pessoal", icon: MessageCircle },
          ...Object.entries(DEPARTMENTS).map(([k, v]) => ({ key: k, label: v.label, icon: Users })),
        ].map(({ key, label, icon: Icon }) => (
          <Button
            key={key}
            size="sm"
            variant={filter === key ? "default" : "outline"}
            onClick={() => setFilter(key)}
            className="gap-1.5"
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {/* Message list */}
        <div className={cn("md:col-span-2 space-y-1", selected && "hidden md:block")}>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground text-sm">Carregando...</div>
          ) : topLevel.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">Nenhuma mensagem</p>
            </div>
          ) : topLevel.map((m, i) => {
            const replies = getReplies(m.id);
            const isSelected = selected?.id === m.id;
            return (
              <motion.button
                key={m.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.02 }}
                className={cn("w-full text-left px-3 py-3 rounded-lg border transition-colors hover:bg-muted/50",
                  isSelected ? "bg-primary/5 border-primary/30" : "border-border"
                )}
                onClick={() => setSelected(m)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {m.isGeneral && <Globe className="w-3 h-3 text-muted-foreground shrink-0" />}
                      {m.department && (
                        <span className={cn("text-[10px] px-1.5 py-0 rounded-full", DEPARTMENTS[m.department]?.color)}>
                          {DEPARTMENTS[m.department]?.label ?? m.department}
                        </span>
                      )}
                      <span className="text-xs font-medium truncate">{m.fromName}</span>
                    </div>
                    <div className="text-sm font-semibold truncate mt-0.5">{m.subject}</div>
                    <div className="text-xs text-muted-foreground truncate">{m.body}</div>
                  </div>
                  <div className="shrink-0 flex flex-col items-end gap-1">
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                      {new Date(m.createdAt).toLocaleDateString("pt-BR")}
                    </span>
                    {replies.length > 0 && (
                      <span className="text-[10px] bg-primary/10 text-primary px-1.5 rounded-full">{replies.length} resp</span>
                    )}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Message detail */}
        <div className={cn("md:col-span-3", !selected && "hidden md:flex md:items-center md:justify-center")}>
          {!selected ? (
            <div className="text-center text-muted-foreground">
              <MessageCircle className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Selecione uma mensagem para ler</p>
            </div>
          ) : (
            <Card>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-lg">{selected.subject}</h3>
                    <div className="text-sm text-muted-foreground mt-0.5">
                      De: <strong>{selected.fromName}</strong>
                      {selected.toName && <> → <strong>{selected.toName}</strong></>}
                      {selected.department && (
                        <span className={cn("ml-2 text-xs px-2 py-0.5 rounded-full", DEPARTMENTS[selected.department]?.color)}>
                          Depto: {DEPARTMENTS[selected.department]?.label}
                        </span>
                      )}
                      {selected.isGeneral && <span className="ml-2 text-xs bg-muted px-2 py-0.5 rounded-full">Geral</span>}
                    </div>
                    <div className="text-xs text-muted-foreground">{formatDateTime(selected.createdAt)}</div>
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openReply(selected)}>
                      <Reply className="w-4 h-4" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setDeleteId(selected.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                    <Button size="sm" variant="ghost" className="md:hidden" onClick={() => setSelected(null)}>
                      Voltar
                    </Button>
                  </div>
                </div>

                <div className="bg-muted/30 rounded-lg p-4 text-sm whitespace-pre-wrap border">{selected.body}</div>

                {getReplies(selected.id).length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Respostas</p>
                    {getReplies(selected.id).map(r => (
                      <div key={r.id} className="pl-4 border-l-2 border-primary/30 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium">{r.fromName} · {formatDateTime(r.createdAt)}</span>
                          <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive hover:text-destructive" onClick={() => setDeleteId(r.id)}>
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                        <div className="text-sm text-muted-foreground">{r.body}</div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Compose Dialog */}
      <Dialog open={showCompose} onOpenChange={setShowCompose}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Send className="w-4 h-4" /> Nova Mensagem</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is-general"
                checked={draft.isGeneral}
                onChange={e => setDraft(f => ({ ...f, isGeneral: e.target.checked, toUserId: "", department: "" }))}
                className="w-4 h-4 accent-primary"
              />
              <Label htmlFor="is-general" className="cursor-pointer flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-muted-foreground" /> Mensagem para todos (Geral)
              </Label>
            </div>

            {!draft.isGeneral && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Destinatário</Label>
                  <select
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                    value={draft.toUserId}
                    onChange={e => setDraft(f => ({ ...f, toUserId: e.target.value, department: "" }))}
                  >
                    <option value="">Selecionar usuário...</option>
                    {users.filter(u => u.id !== user?.id).map(u => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Ou departamento</Label>
                  <select
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                    value={draft.department}
                    onChange={e => setDraft(f => ({ ...f, department: e.target.value, toUserId: "" }))}
                  >
                    <option value="">Selecionar depto...</option>
                    {Object.entries(DEPARTMENTS).map(([k, v]) => (
                      <option key={k} value={k}>{v.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Assunto *</Label>
              <Input value={draft.subject} onChange={e => setDraft(f => ({ ...f, subject: e.target.value }))} placeholder="Assunto da mensagem" />
            </div>
            <div className="space-y-1.5">
              <Label>Mensagem *</Label>
              <Textarea
                value={draft.body}
                onChange={e => setDraft(f => ({ ...f, body: e.target.value }))}
                placeholder="Escreva sua mensagem..."
                rows={5}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCompose(false)}>Cancelar</Button>
            <Button onClick={handleSend} disabled={sending}>
              <Send className="w-4 h-4 mr-2" />{sending ? "Enviando..." : "Enviar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {deleteId && (
        <Dialog open onOpenChange={() => setDeleteId(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader><DialogTitle>Excluir mensagem?</DialogTitle></DialogHeader>
            <p className="text-sm text-muted-foreground">Esta ação não pode ser desfeita.</p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteId(null)}>Cancelar</Button>
              <Button variant="destructive" onClick={() => handleDelete(deleteId)}>Excluir</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
