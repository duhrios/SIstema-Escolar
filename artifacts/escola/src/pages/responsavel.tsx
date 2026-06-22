import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { motion, AnimatePresence } from "framer-motion";
import {
  GraduationCap, AlertTriangle, FileText, ChevronDown, LogOut,
  CheckCircle, Eye, MessageSquare, DollarSign, Clock, QrCode, Copy
} from "lucide-react";
import { getResponsavelSession, clearResponsavelSession, setResponsavelSession, type ResponsavelSession } from "./responsavel-login";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import QRCode from "qrcode";

const severityConfig: Record<string, { label: string; className: string }> = {
  baixa: { label: "Baixa", className: "bg-green-100 text-green-700" },
  media: { label: "Média", className: "bg-yellow-100 text-yellow-700" },
  alta: { label: "Alta", className: "bg-red-100 text-red-700" },
};

const statusConfig: Record<string, { label: string; className: string }> = {
  aberta: { label: "Aberta", className: "bg-red-100 text-red-700" },
  em_andamento: { label: "Em Andamento", className: "bg-yellow-100 text-yellow-700" },
  resolvida: { label: "Resolvida", className: "bg-green-100 text-green-700" },
};

const periodLabels: Record<string, string> = {
  "1_bimestre": "1º Bimestre", "2_bimestre": "2º Bimestre",
  "3_bimestre": "3º Bimestre", "4_bimestre": "4º Bimestre", "anual": "Anual",
};

const financialStatusConfig: Record<string, { label: string; className: string }> = {
  pendente: { label: "Pendente", className: "bg-yellow-100 text-yellow-700" },
  pago: { label: "Pago", className: "bg-green-100 text-green-700" },
  atrasado: { label: "Atrasado", className: "bg-red-100 text-red-700" },
  cancelado: { label: "Cancelado", className: "bg-gray-100 text-gray-500" },
};

function formatDate(iso: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatDateStr(d: string) {
  if (!d) return "—";
  return new Date(d + "T12:00:00").toLocaleDateString("pt-BR");
}

function formatCurrency(val: number) {
  return val.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function isOverdue(rec: any) {
  if (rec.status !== "pendente") return false;
  return new Date(rec.dueDate + "T23:59:59") < new Date();
}

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

async function apiGet(path: string) {
  const res = await fetch(API_BASE + path);
  if (!res.ok) throw new Error("Erro ao carregar dados.");
  return res.json();
}

async function apiPost(path: string, body: any) {
  const res = await fetch(API_BASE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error("Erro ao enviar.");
  return res.json();
}

function PixModal({ record, onClose }: { record: any; onClose: () => void }) {
  const [qrUrl, setQrUrl] = useState("");
  const net = Number(record.amount) - Number(record.discount);
  const pixKey = "escola@escola.edu.br";

  useEffect(() => {
    const payload = `00020101021226580014br.gov.bcb.pix0136${pixKey}5204000053039865406${net.toFixed(2)}5802BR5909EscolaSys6009SaoPaulo62140510ESCOLA${String(record.id).padStart(6,"0")}6304ABCD`;
    QRCode.toDataURL(payload, { width: 200, margin: 2, color: { dark: "#1e3a5f", light: "#ffffff" } })
      .then(setQrUrl).catch(() => {});
  }, []);

  return (
    <DialogContent className="max-w-sm">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><QrCode className="w-4 h-4 text-primary" /> Pagar via PIX</DialogTitle></DialogHeader>
      <div className="flex flex-col items-center gap-4 py-2">
        <div className="p-3 border-2 border-primary/20 rounded-xl bg-white">
          {qrUrl ? <img src={qrUrl} alt="QR Code PIX" className="w-44 h-44" /> : <div className="w-44 h-44 bg-muted animate-pulse rounded" />}
        </div>
        <div className="text-center space-y-1">
          <div className="text-2xl font-bold text-primary">{formatCurrency(net)}</div>
          <div className="text-sm text-muted-foreground">{record.description}</div>
        </div>
        <div className="w-full p-3 bg-muted/50 rounded-lg">
          <div className="text-xs text-muted-foreground mb-1 font-medium">Chave PIX</div>
          <div className="flex items-center gap-2">
            <code className="text-sm font-mono flex-1 truncate">{pixKey}</code>
            <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={() => navigator.clipboard.writeText(pixKey)}>
              <Copy className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </div>
      <DialogFooter><Button variant="outline" onClick={onClose}>Fechar</Button></DialogFooter>
    </DialogContent>
  );
}

export default function ResponsavelPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [session, setSession] = useState<ResponsavelSession | null>(null);
  const [showStudentPicker, setShowStudentPicker] = useState(false);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [reportCards, setReportCards] = useState<any[]>([]);
  const [financialRecords, setFinancialRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"ocorrencias" | "boletins" | "financeiro">("boletins");
  const [observationIncident, setObservationIncident] = useState<any | null>(null);
  const [observation, setObservation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [pixRecord, setPixRecord] = useState<any | null>(null);

  useEffect(() => {
    const s = getResponsavelSession();
    if (!s) { setLocation("/responsavel/login"); return; }
    setSession(s);
  }, []);

  useEffect(() => {
    if (!session) return;
    loadData(session.activeStudentId);
  }, [session?.activeStudentId]);

  const loadData = async (studentId: number) => {
    setLoading(true);
    try {
      const [inc, rc, fin] = await Promise.all([
        apiGet(`/responsavel/incidents?studentId=${studentId}`),
        apiGet(`/responsavel/report-cards?studentId=${studentId}`),
        apiGet(`/financial?studentId=${studentId}`),
      ]);
      setIncidents(inc);
      setReportCards(rc);
      setFinancialRecords(fin);
      for (const i of inc) {
        if (!i.parentReadAt) {
          apiPost(`/responsavel/incidents/${i.id}/read`, {}).catch(() => {});
        }
      }
    } catch { toast({ title: "Erro ao carregar dados.", variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const switchStudent = (studentId: number) => {
    if (!session) return;
    const updated = { ...session, activeStudentId: studentId };
    setSession(updated);
    setResponsavelSession(updated);
    setShowStudentPicker(false);
  };

  const logout = () => { clearResponsavelSession(); setLocation("/responsavel/login"); };

  const handleObservation = async () => {
    if (!observationIncident || !observation.trim()) return;
    setSubmitting(true);
    try {
      await apiPost(`/responsavel/incidents/${observationIncident.id}/observation`, { observation });
      toast({ title: "Observação enviada com sucesso." });
      setObservationIncident(null);
      setObservation("");
      loadData(session!.activeStudentId);
    } catch { toast({ title: "Erro ao enviar observação.", variant: "destructive" }); }
    setSubmitting(false);
  };

  if (!session) return null;

  const activeStudent = session.students.find(s => s.id === session.activeStudentId);
  const overdueCount = financialRecords.filter(r => isOverdue(r)).length;
  const pendingCount = financialRecords.filter(r => r.status === "pendente" && !isOverdue(r)).length;
  const unreadIncidents = incidents.filter(i => !i.parentReadAt).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-accent/5 via-background to-primary/5">
      {/* Header */}
      <header className="bg-white dark:bg-card border-b border-border px-4 py-3 flex items-center justify-between sticky top-0 z-10 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <GraduationCap className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground font-medium leading-none">{session.guardianName}</div>
            <button
              className="flex items-center gap-1 mt-0.5 font-semibold text-sm hover:text-primary transition-colors"
              onClick={() => session.students.length > 1 && setShowStudentPicker(v => !v)}
              data-testid="btn-student-picker"
            >
              {activeStudent?.name ?? "Aluno"}
              {session.students.length > 1 && <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={logout} className="text-muted-foreground h-8">
          <LogOut className="w-3.5 h-3.5 mr-1.5" /> Sair
        </Button>
      </header>

      {/* Student picker dropdown */}
      <AnimatePresence>
        {showStudentPicker && session.students.length > 1 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed top-14 left-0 right-0 z-20 bg-white dark:bg-card border-b border-border shadow-lg"
          >
            {session.students.map(s => (
              <button
                key={s.id}
                className={cn("w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-muted/50 transition-colors", s.id === session.activeStudentId && "bg-primary/5")}
                onClick={() => switchStudent(s.id)}
              >
                {s.photo ? <img src={s.photo} alt={s.name} className="w-8 h-8 rounded-full object-cover" /> : (
                  <div className="w-8 h-8 rounded-full bg-accent/20 text-accent flex items-center justify-center text-sm font-bold">{s.name.charAt(0)}</div>
                )}
                <div>
                  <div className="font-medium text-sm">{s.name}</div>
                  <div className="text-xs text-muted-foreground">{s.turma ?? s.year} · RA: {s.ra}</div>
                </div>
                {s.id === session.activeStudentId && <CheckCircle className="w-4 h-4 text-primary ml-auto" />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-2xl mx-auto px-4 py-5">
        {/* Overdue alert banner */}
        {overdueCount > 0 && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            className="mb-4 p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 rounded-lg flex items-center gap-3"
          >
            <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
            <div className="flex-1">
              <span className="text-sm font-semibold text-red-700 dark:text-red-400">
                {overdueCount === 1 ? "1 boleto em atraso!" : `${overdueCount} boletos em atraso!`}
              </span>
              <span className="text-xs text-red-600 dark:text-red-500 ml-2">Regularize para evitar cobranças adicionais.</span>
            </div>
            <Button size="sm" variant="outline" className="h-7 text-xs border-red-300 text-red-700 hover:bg-red-50" onClick={() => setActiveTab("financeiro")}>
              Ver
            </Button>
          </motion.div>
        )}

        {/* Student info card */}
        {activeStudent && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="mb-5 border-primary/20">
              <CardContent className="p-4 flex items-center gap-4">
                {activeStudent.photo ? (
                  <img src={activeStudent.photo} alt={activeStudent.name} className="w-16 h-16 rounded-xl object-cover border-2 border-primary/20 flex-shrink-0" />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-2xl font-bold flex-shrink-0">
                    {activeStudent.name.charAt(0)}
                  </div>
                )}
                <div>
                  <div className="font-bold text-lg">{activeStudent.name}</div>
                  <div className="text-sm text-muted-foreground">RA: {activeStudent.ra}</div>
                  <div className="text-sm text-muted-foreground">{activeStudent.turma ?? activeStudent.year}</div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 mb-4">
          <button
            className={cn("flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2", activeTab === "boletins" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
            onClick={() => setActiveTab("boletins")}
          >
            <FileText className="w-4 h-4" /> Boletins
          </button>
          <button
            className={cn("flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 relative", activeTab === "ocorrencias" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
            onClick={() => setActiveTab("ocorrencias")}
          >
            <AlertTriangle className="w-4 h-4" /> Ocorrências
            {unreadIncidents > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                {unreadIncidents}
              </span>
            )}
          </button>
          <button
            className={cn("flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 relative", activeTab === "financeiro" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
            onClick={() => setActiveTab("financeiro")}
          >
            <DollarSign className="w-4 h-4" /> Financeiro
            {overdueCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                {overdueCount}
              </span>
            )}
          </button>
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-3">{[0,1,2].map(i => <Skeleton key={i} className="h-28 w-full" />)}</div>
        ) : activeTab === "boletins" ? (
          <div className="space-y-3">
            {reportCards.length === 0 ? (
              <Card><CardContent className="py-10 text-center text-muted-foreground"><FileText className="w-8 h-8 mx-auto mb-2 opacity-40" /><p>Nenhum boletim disponível</p></CardContent></Card>
            ) : reportCards.map((rc, i) => (
              <motion.div key={rc.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Card className="border border-border">
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <div className="font-semibold text-sm">{periodLabels[rc.period] ?? rc.period} — {rc.year}</div>
                        {rc.average != null && <div className="text-lg font-bold text-primary mt-1">Média: {Number(rc.average).toFixed(1)}</div>}
                        {rc.absences != null && <div className="text-xs text-muted-foreground">Faltas: {rc.absences}</div>}
                      </div>
                      {rc.sentAt && <div className="text-xs text-green-600 font-medium">Enviado em {formatDate(rc.sentAt)}</div>}
                    </div>
                    {rc.grades && (() => {
                      try {
                        const grades = typeof rc.grades === "string" ? JSON.parse(rc.grades) : rc.grades;
                        return (
                          <div className="grid grid-cols-2 gap-1.5 mt-3 pt-3 border-t">
                            {Object.entries(grades).map(([subject, grade]) => (
                              <div key={subject} className="flex justify-between bg-muted/40 rounded px-2 py-1">
                                <span className="text-xs truncate">{subject}</span>
                                <span className={cn("text-xs font-bold", Number(grade) >= 7 ? "text-green-600" : "text-red-500")}>{String(grade)}</span>
                              </div>
                            ))}
                          </div>
                        );
                      } catch { return null; }
                    })()}
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        ) : activeTab === "ocorrencias" ? (
          <div className="space-y-3">
            {incidents.length === 0 ? (
              <Card><CardContent className="py-10 text-center text-muted-foreground"><AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-40" /><p>Nenhuma ocorrência registrada</p></CardContent></Card>
            ) : incidents.map((inc, i) => (
              <motion.div key={inc.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Card className={cn("border", !inc.parentReadAt && "border-amber-300 bg-amber-50/30 dark:bg-amber-950/10")}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex gap-2 flex-wrap">
                        <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", severityConfig[inc.severity]?.className)}>{severityConfig[inc.severity]?.label}</span>
                        <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", statusConfig[inc.status ?? "aberta"]?.className)}>{statusConfig[inc.status ?? "aberta"]?.label}</span>
                        {!inc.parentReadAt && <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-medium">Nova</span>}
                      </div>
                      {inc.parentReadAt && <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0"><Eye className="w-3 h-3" /> Lida</div>}
                    </div>
                    <p className="text-sm text-foreground/80 leading-snug">{inc.description}</p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {inc.reportedByName && `Registrado por ${inc.reportedByName} · `}{formatDate(inc.createdAt)}
                    </p>
                    {inc.parentObservation && (
                      <div className="mt-3 pt-3 border-t">
                        <p className="text-xs text-muted-foreground font-medium mb-1">Sua observação:</p>
                        <p className="text-sm italic text-muted-foreground">{inc.parentObservation}</p>
                      </div>
                    )}
                    {!inc.parentObservation && (
                      <Button size="sm" variant="outline" className="mt-3 h-7 text-xs" onClick={() => { setObservationIncident(inc); setObservation(""); }}>
                        <MessageSquare className="w-3 h-3 mr-1.5" /> Adicionar Observação
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        ) : (
          /* Financeiro tab */
          <div className="space-y-3">
            {/* Summary */}
            {financialRecords.length > 0 && (
              <div className="grid grid-cols-2 gap-3 mb-2">
                <Card>
                  <CardContent className="p-3 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-yellow-500" />
                    <div>
                      <div className="text-xs text-muted-foreground">Pendentes</div>
                      <div className="font-bold">{pendingCount}</div>
                    </div>
                  </CardContent>
                </Card>
                <Card className={overdueCount > 0 ? "border-red-200 dark:border-red-900" : ""}>
                  <CardContent className="p-3 flex items-center gap-2">
                    <AlertTriangle className={cn("w-5 h-5", overdueCount > 0 ? "text-red-500" : "text-muted-foreground")} />
                    <div>
                      <div className="text-xs text-muted-foreground">Em atraso</div>
                      <div className={cn("font-bold", overdueCount > 0 ? "text-red-600" : "")}>{overdueCount}</div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {financialRecords.length === 0 ? (
              <Card><CardContent className="py-10 text-center text-muted-foreground">
                <DollarSign className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p>Nenhum boleto disponível</p>
              </CardContent></Card>
            ) : financialRecords.map((rec, i) => {
              const eff = isOverdue(rec) ? "atrasado" : rec.status;
              const cfg = financialStatusConfig[eff] ?? financialStatusConfig.pendente;
              const net = Number(rec.amount) - Number(rec.discount);
              return (
                <motion.div key={rec.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                  <Card className={cn("border", eff === "atrasado" && "border-red-200 dark:border-red-900 bg-red-50/20 dark:bg-red-950/10")}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm">{rec.description}</p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", cfg.className)}>{cfg.label}</span>
                            <span className="text-xs text-muted-foreground">Vence: {formatDateStr(rec.dueDate)}</span>
                          </div>
                          {rec.paidAt && <p className="text-xs text-green-600 mt-1">Pago em {formatDate(rec.paidAt)}</p>}
                          {eff === "atrasado" && (
                            <p className="text-xs text-red-600 mt-1 font-medium">⚠ Pagamento em atraso! Regularize o quanto antes.</p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold text-lg">{formatCurrency(net)}</div>
                          {rec.discount > 0 && <div className="text-xs text-green-600">-{formatCurrency(Number(rec.discount))}</div>}
                        </div>
                      </div>
                      {(eff === "pendente" || eff === "atrasado") && (
                        <Button size="sm" variant="outline" className="mt-3 h-7 text-xs gap-1" onClick={() => setPixRecord(rec)}>
                          <QrCode className="w-3 h-3" /> Pagar via PIX
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Observation dialog */}
      <Dialog open={!!observationIncident} onOpenChange={() => setObservationIncident(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Adicionar Observação</DialogTitle></DialogHeader>
          <div className="py-2">
            <Textarea value={observation} onChange={e => setObservation(e.target.value)} rows={4} placeholder="Escreva sua observação sobre esta ocorrência..." />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setObservationIncident(null)}>Cancelar</Button>
            <Button onClick={handleObservation} disabled={!observation.trim() || submitting}>Enviar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PIX Modal */}
      {pixRecord && (
        <Dialog open onOpenChange={() => setPixRecord(null)}>
          <PixModal record={pixRecord} onClose={() => setPixRecord(null)} />
        </Dialog>
      )}
    </div>
  );
}
