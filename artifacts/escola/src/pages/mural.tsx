import { useState } from "react";
import {
  useListMessages, useCreateMessage, useDeleteMessage, useSendMessage,
  getListMessagesQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Plus, Send, Trash2, MessageSquare, Radio, Phone, MessageCircle } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";

const typeConfig: Record<string, { label: string; icon: any; className: string }> = {
  mural: { label: "Mural", icon: MessageSquare, className: "bg-primary/10 text-primary" },
  sms: { label: "SMS", icon: Phone, className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
  whatsapp: { label: "WhatsApp", icon: MessageCircle, className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  geral: { label: "Geral", icon: Radio, className: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" },
};

const audienceLabels: Record<string, string> = {
  todos: "Todos",
  professores: "Professores",
  responsaveis: "Responsaveis",
  turma: "Por Turma",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const emptyForm = { title: "", content: "", type: "mural", targetAudience: "todos", targetYear: "" };

export default function MuralPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: messages, isLoading } = useListMessages({}, { query: { queryKey: getListMessagesQueryKey() } });
  const createMessage = useCreateMessage();
  const deleteMessage = useDeleteMessage();
  const sendMessage = useSendMessage();

  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [sendConfirm, setSendConfirm] = useState<any | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [typeFilter, setTypeFilter] = useState("");

  const invalidate = () => qc.invalidateQueries({ queryKey: getListMessagesQueryKey() });

  const handleCreate = () => {
    createMessage.mutate({
      data: {
        title: form.title,
        content: form.content,
        type: form.type,
        authorId: user?.id ?? 1,
        targetAudience: form.targetAudience || undefined,
        targetYear: form.targetYear || undefined,
      }
    }, {
      onSuccess: () => { invalidate(); setOpen(false); setForm(emptyForm); toast({ title: "Mensagem criada com sucesso." }); },
      onError: () => toast({ title: "Erro ao criar mensagem.", variant: "destructive" }),
    });
  };

  const handleSend = (msg: any) => {
    sendMessage.mutate({ id: msg.id }, {
      onSuccess: () => { invalidate(); setSendConfirm(null); toast({ title: "Mensagem enviada com sucesso." }); },
      onError: () => toast({ title: "Erro ao enviar mensagem.", variant: "destructive" }),
    });
  };

  const filtered = (messages ?? []).filter(m => !typeFilter || m.type === typeFilter);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Mural de Mensagens</h1>
          <p className="text-muted-foreground text-sm mt-1">Comunicados, avisos e disparos por SMS e WhatsApp</p>
        </div>
        <Button onClick={() => { setForm(emptyForm); setOpen(true); }} data-testid="btn-create-message">
          <Plus className="w-4 h-4 mr-2" /> Nova Mensagem
        </Button>
      </div>

      {/* Type filter tabs */}
      <div className="flex gap-2 flex-wrap">
        <button
          className={cn("text-xs px-3 py-1.5 rounded-full font-medium border transition-colors", !typeFilter ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:border-primary/50")}
          onClick={() => setTypeFilter("")}
        >
          Todos ({messages?.length ?? 0})
        </button>
        {Object.entries(typeConfig).map(([type, cfg]) => {
          const count = (messages ?? []).filter(m => m.type === type).length;
          return (
            <button
              key={type}
              className={cn("text-xs px-3 py-1.5 rounded-full font-medium border transition-colors", typeFilter === type ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:border-primary/50")}
              onClick={() => setTypeFilter(typeFilter === type ? "" : type)}
              data-testid={`btn-filter-type-${type}`}
            >
              {cfg.label} ({count})
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[0,1,2,3].map(i => <Skeleton key={i} className="h-28 w-full" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p>Nenhuma mensagem encontrada</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((msg, i) => {
            const cfg = typeConfig[msg.type] ?? typeConfig.mural;
            const Icon = cfg.icon;
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card className="border border-border hover:border-primary/20 transition-colors">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex gap-3 flex-1">
                        <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center shrink-0", cfg.className)}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <h3 className="font-semibold text-sm" data-testid={`text-message-title-${msg.id}`}>{msg.title}</h3>
                            <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", cfg.className)}>{cfg.label}</span>
                            {msg.targetAudience && (
                              <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                                {audienceLabels[msg.targetAudience] ?? msg.targetAudience}
                                {msg.targetYear && ` · ${msg.targetYear}`}
                              </span>
                            )}
                            {msg.sentAt && (
                              <span className="text-xs text-green-600 dark:text-green-400 font-medium">Disparado</span>
                            )}
                          </div>
                          <p className="text-sm text-foreground/80 leading-snug">{msg.content}</p>
                          <p className="text-xs text-muted-foreground mt-2">
                            {msg.authorName} · {formatDate(msg.createdAt)}
                            {msg.sentAt && ` · Enviado em ${formatDate(msg.sentAt)}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        {!msg.sentAt && (
                          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setSendConfirm(msg)} data-testid={`btn-send-message-${msg.id}`}>
                            <Send className="w-3 h-3 mr-1.5" /> Enviar
                          </Button>
                        )}
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteId(msg.id)} data-testid={`btn-delete-message-${msg.id}`}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Create dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Nova Mensagem</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="msg-title">Titulo</Label>
              <Input id="msg-title" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="Titulo da mensagem" data-testid="input-message-title" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="msg-content">Conteudo</Label>
              <Textarea id="msg-content" value={form.content} onChange={e => setForm(p => ({ ...p, content: e.target.value }))} rows={4} placeholder="Digite o conteudo da mensagem..." data-testid="textarea-message-content" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tipo</Label>
                <Select value={form.type} onValueChange={v => setForm(p => ({ ...p, type: v }))}>
                  <SelectTrigger data-testid="select-message-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mural">Mural</SelectItem>
                    <SelectItem value="sms">SMS</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="geral">Geral</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Publico-alvo</Label>
                <Select value={form.targetAudience} onValueChange={v => setForm(p => ({ ...p, targetAudience: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    <SelectItem value="professores">Professores</SelectItem>
                    <SelectItem value="responsaveis">Responsaveis</SelectItem>
                    <SelectItem value="turma">Por Turma</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {form.targetAudience === "turma" && (
              <div className="space-y-1.5">
                <Label htmlFor="msg-year">Turma/Ano</Label>
                <Input id="msg-year" value={form.targetYear} onChange={e => setForm(p => ({ ...p, targetYear: e.target.value }))} placeholder="Ex: 6o ano" />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreate} disabled={!form.title || !form.content || createMessage.isPending} data-testid="btn-submit-message">
              Criar Mensagem
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Send confirmation */}
      <AlertDialog open={sendConfirm !== null} onOpenChange={() => setSendConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar disparo</AlertDialogTitle>
            <AlertDialogDescription>
              Voce esta prestes a enviar a mensagem <strong>"{sendConfirm?.title}"</strong> via <strong>{typeConfig[sendConfirm?.type]?.label}</strong> para <strong>{audienceLabels[sendConfirm?.targetAudience] ?? "todos"}</strong>.
              <br /><br />
              Esta acao disparara as notificacoes para os destinatarios configurados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => sendConfirm && handleSend(sendConfirm)} disabled={sendMessage.isPending} data-testid="btn-confirm-send-message">
              <Send className="w-3.5 h-3.5 mr-2" /> Confirmar Envio
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete confirmation */}
      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir mensagem?</AlertDialogTitle>
            <AlertDialogDescription>Esta acao nao pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => deleteId && deleteMessage.mutate({ id: deleteId }, { onSuccess: () => { invalidate(); setDeleteId(null); } })}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
