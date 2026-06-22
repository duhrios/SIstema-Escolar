import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import {
  Plus, DollarSign, Search, CheckCircle, Clock, AlertTriangle, XCircle,
  QrCode, CreditCard, FileText, Trash2, Printer, Copy, GraduationCap, Settings2, Building2, Landmark
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import QRCode from "qrcode";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

const SETTINGS_KEY = "escola-financeiro-settings";

type SchoolFinancialSettings = {
  pixKeyType: string;
  pixKey: string;
  beneficiaryName: string;
  bankName: string;
  agency: string;
  account: string;
  city: string;
};

function loadSettings(): SchoolFinancialSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return {
    pixKeyType: "email",
    pixKey: "",
    beneficiaryName: "",
    bankName: "",
    agency: "",
    account: "",
    city: "SAO PAULO",
  };
}

function saveSettings(s: SchoolFinancialSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

type FinancialRecord = {
  id: number;
  studentId: number;
  studentName: string;
  studentRa: string;
  turma: string;
  description: string;
  amount: number;
  discount: number;
  dueDate: string;
  status: string;
  isScholarship: boolean;
  paymentMethod: string | null;
  paidAt: string | null;
  createdAt: string;
};

type Student = { id: number; name: string; ra: string; turma: string | null };

const statusConfig: Record<string, { label: string; icon: any; className: string }> = {
  pendente: { label: "Pendente", icon: Clock, className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" },
  pago: { label: "Pago", icon: CheckCircle, className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  atrasado: { label: "Atrasado", icon: AlertTriangle, className: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" },
  cancelado: { label: "Cancelado", icon: XCircle, className: "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400" },
};

function formatCurrency(val: number) {
  return val.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDate(d: string) {
  if (!d) return "—";
  return new Date(d + "T12:00:00").toLocaleDateString("pt-BR");
}

function isOverdue(rec: FinancialRecord) {
  if (rec.status !== "pendente") return false;
  return new Date(rec.dueDate + "T23:59:59") < new Date();
}

function effectiveStatus(rec: FinancialRecord) {
  return isOverdue(rec) ? "atrasado" : rec.status;
}

function buildPixPayload(amount: number, id: number, settings: SchoolFinancialSettings) {
  const val = amount.toFixed(2);
  const name = (settings.beneficiaryName || "ESCOLA SISTEMA").toUpperCase().slice(0, 25).padEnd(13, " ");
  const city = (settings.city || "SAO PAULO").toUpperCase().slice(0, 15);
  const txid = `ESC${String(id).padStart(8, "0")}`;
  const key = settings.pixKey || "00000000000";
  const keyLen = String(key.length).padStart(2, "0");
  const pixStr = `0014br.gov.bcb.pix01${keyLen}${key}`;
  const pixLenStr = String(pixStr.length).padStart(2, "0");
  const txLen = String(txid.length).padStart(2, "0");
  const payload = `000201010212${pixLenStr}${pixStr}52040000530398654${String(val.length).padStart(2,"0")}${val}5802BR59${String(name.trim().length).padStart(2,"0")}${name.trim()}60${String(city.length).padStart(2,"0")}${city}6214` + `0510${txid}` + "6304ABCD";
  return payload;
}

function PixQrModal({ record, onClose, settings }: { record: FinancialRecord; onClose: () => void; settings: SchoolFinancialSettings }) {
  const [qrUrl, setQrUrl] = useState("");
  const net = record.amount - record.discount;
  const pixKey = settings.pixKey || "(não configurado)";
  const pixKeyTypeLabel: Record<string, string> = { email: "E-mail", cpf: "CPF", cnpj: "CNPJ", phone: "Telefone", random: "Chave Aleatória" };

  useEffect(() => {
    if (!settings.pixKey) return;
    const payload = buildPixPayload(net, record.id, settings);
    QRCode.toDataURL(payload, { width: 220, margin: 2, color: { dark: "#1e3a5f", light: "#ffffff" } })
      .then(setQrUrl).catch(() => {});
  }, []);

  return (
    <DialogContent className="max-w-sm">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><QrCode className="w-4 h-4 text-primary" /> Pagamento via PIX</DialogTitle></DialogHeader>
      <div className="flex flex-col items-center gap-4 py-2">
        {!settings.pixKey ? (
          <div className="p-6 text-center space-y-2">
            <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
            <p className="text-sm font-medium">Chave PIX não configurada</p>
            <p className="text-xs text-muted-foreground">Configure a chave PIX nas configurações do módulo financeiro.</p>
          </div>
        ) : (
          <>
            <div className="p-3 border-2 border-primary/20 rounded-xl bg-white">
              {qrUrl ? <img src={qrUrl} alt="QR Code PIX" className="w-48 h-48" /> : <div className="w-48 h-48 bg-muted animate-pulse rounded" />}
            </div>
            <div className="w-full space-y-1 text-center">
              <div className="text-2xl font-bold text-primary">{formatCurrency(net)}</div>
              <div className="text-sm text-muted-foreground">{record.description}</div>
              <div className="text-xs text-muted-foreground">Vencimento: {formatDate(record.dueDate)}</div>
            </div>
          </>
        )}
        <div className="w-full p-3 bg-muted/50 rounded-lg space-y-2">
          <div>
            <div className="text-xs text-muted-foreground font-medium">Chave PIX ({pixKeyTypeLabel[settings.pixKeyType] ?? settings.pixKeyType})</div>
            <div className="flex items-center gap-2 mt-0.5">
              <code className="text-sm font-mono flex-1 truncate">{pixKey}</code>
              {settings.pixKey && (
                <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={() => navigator.clipboard.writeText(pixKey)}>
                  <Copy className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
          </div>
          {settings.beneficiaryName && (
            <div>
              <div className="text-xs text-muted-foreground font-medium">Beneficiário</div>
              <div className="text-sm font-medium">{settings.beneficiaryName}</div>
            </div>
          )}
        </div>
        <p className="text-xs text-muted-foreground text-center">Escaneie o QR Code com o app do seu banco ou copie a chave PIX.</p>
      </div>
      <DialogFooter><Button variant="outline" onClick={onClose}>Fechar</Button></DialogFooter>
    </DialogContent>
  );
}

function BoletoModal({ record, onClose, settings }: { record: FinancialRecord; onClose: () => void; settings: SchoolFinancialSettings }) {
  const net = record.amount - record.discount;
  const barcodeNum = `748${String(record.studentId).padStart(4,"0")}${record.dueDate.replace(/-/g,"")}${String(Math.round(net*100)).padStart(10,"0")}`;
  const beneficiary = settings.beneficiaryName || "ESCOLA SISTEMA EDUCACIONAL";
  const bankInfo = [settings.bankName, settings.agency && `Ag: ${settings.agency}`, settings.account && `Cc: ${settings.account}`].filter(Boolean).join(" | ");

  return (
    <DialogContent className="max-w-lg">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><FileText className="w-4 h-4 text-primary" /> Boleto Bancário</DialogTitle></DialogHeader>
      <div id="boleto-content" className="border rounded-lg overflow-hidden text-xs font-mono">
        <div className="bg-primary text-primary-foreground p-3 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4" />
            <span className="font-bold text-sm">{beneficiary}</span>
          </div>
          <span className="text-xs opacity-80">BOLETO BANCÁRIO</span>
        </div>
        <div className="p-4 space-y-3">
          <div className="grid grid-cols-3 gap-3 border-b pb-3">
            <div className="col-span-2">
              <div className="text-muted-foreground text-xs">Beneficiário</div>
              <div className="font-semibold text-sm">{beneficiary}</div>
              {bankInfo && <div className="text-xs text-muted-foreground mt-0.5">{bankInfo}</div>}
            </div>
            <div><div className="text-muted-foreground text-xs">Vencimento</div><div className="font-semibold text-sm text-red-600">{formatDate(record.dueDate)}</div></div>
          </div>
          <div className="grid grid-cols-3 gap-3 border-b pb-3">
            <div className="col-span-2"><div className="text-muted-foreground text-xs">Pagador</div><div className="font-semibold text-sm">{record.studentName}</div><div className="text-xs text-muted-foreground">RA: {record.studentRa} · Turma: {record.turma}</div></div>
            <div><div className="text-muted-foreground text-xs">Valor</div><div className="font-bold text-base text-primary">{formatCurrency(net)}</div>{record.discount > 0 && <div className="text-xs text-green-600">Desconto: {formatCurrency(record.discount)}</div>}</div>
          </div>
          <div><div className="text-muted-foreground text-xs mb-1">Descrição</div><div className="font-medium text-sm">{record.description}</div></div>
          <div className="pt-2">
            <div className="text-muted-foreground text-xs mb-2">Código de barras</div>
            <div className="bg-muted/50 p-2 rounded text-center font-mono text-xs tracking-widest break-all">{barcodeNum}</div>
          </div>
          <div className="flex gap-1 justify-center pt-1">
            {Array.from({ length: 60 }).map((_, i) => (
              <div key={i} className="bg-foreground" style={{ width: Math.random() > 0.5 ? "1px" : "2px", height: "32px" }} />
            ))}
          </div>
        </div>
      </div>
      <DialogFooter className="gap-2">
        <Button variant="outline" onClick={onClose}>Fechar</Button>
        <Button onClick={() => window.print()} className="gap-2">
          <Printer className="w-4 h-4" /> Imprimir / Salvar PDF
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

function CardPaymentModal({ record, onPay, onClose, loading }: {
  record: FinancialRecord; onPay: (method: string) => void; onClose: () => void; loading: boolean;
}) {
  const net = record.amount - record.discount;
  const [cardType, setCardType] = useState<"credito" | "debito">("credito");
  const [cardNum, setCardNum] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [holder, setHolder] = useState("");

  const formatCardNum = (v: string) => v.replace(/\D/g, "").slice(0,16).replace(/(.{4})/g, "$1 ").trim();
  const formatExpiry = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0,4);
    return d.length > 2 ? d.slice(0,2) + "/" + d.slice(2) : d;
  };

  const canSubmit = cardNum.replace(/\s/g,"").length === 16 && expiry.length === 5 && cvv.length >= 3 && holder.length > 2;

  return (
    <DialogContent className="max-w-sm">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><CreditCard className="w-4 h-4 text-primary" /> Cartão de {cardType === "credito" ? "Crédito" : "Débito"}</DialogTitle></DialogHeader>
      <div className="space-y-4 py-1">
        <div className="flex gap-2">
          {(["credito", "debito"] as const).map(t => (
            <button key={t} onClick={() => setCardType(t)}
              className={cn("flex-1 py-2 text-sm rounded-lg border font-medium transition-colors", cardType === t ? "bg-primary text-primary-foreground border-primary" : "bg-muted border-transparent text-muted-foreground hover:text-foreground")}
            >{t === "credito" ? "Crédito" : "Débito"}</button>
          ))}
        </div>
        <div className="p-4 rounded-xl bg-gradient-to-br from-primary to-primary/70 text-white space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-xs opacity-70">Sistema Escolar</span>
            <CreditCard className="w-5 h-5 opacity-70" />
          </div>
          <div className="text-lg font-mono tracking-widest">{cardNum || "•••• •••• •••• ••••"}</div>
          <div className="flex justify-between text-xs">
            <span>{holder.toUpperCase() || "NOME DO TITULAR"}</span>
            <span>{expiry || "MM/AA"}</span>
          </div>
        </div>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Número do cartão</Label>
            <Input value={cardNum} onChange={e => setCardNum(formatCardNum(e.target.value))} placeholder="0000 0000 0000 0000" maxLength={19} />
          </div>
          <div>
            <Label className="text-xs">Nome do titular</Label>
            <Input value={holder} onChange={e => setHolder(e.target.value.toUpperCase())} placeholder="NOME CONFORME NO CARTÃO" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-xs">Validade</Label><Input value={expiry} onChange={e => setExpiry(formatExpiry(e.target.value))} placeholder="MM/AA" maxLength={5} /></div>
            <div><Label className="text-xs">CVV</Label><Input value={cvv} onChange={e => setCvv(e.target.value.replace(/\D/g,"").slice(0,4))} placeholder="•••" maxLength={4} type="password" /></div>
          </div>
        </div>
        <div className="flex justify-between items-center py-2 border-t font-semibold">
          <span className="text-sm">Valor</span>
          <span className="text-lg text-primary">{formatCurrency(net)}</span>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Cancelar</Button>
        <Button disabled={!canSubmit || loading} onClick={() => onPay(`cartao_${cardType}`)}>
          {loading ? "Processando..." : `Pagar ${formatCurrency(net)}`}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

export default function FinanceiroPage() {
  const { toast } = useToast();
  const [records, setRecords] = useState<FinancialRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [turmaFilter, setTurmaFilter] = useState("");
  const [search, setSearch] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ studentId: "", description: "", amount: "", dueDate: "", discount: "0", isScholarship: false, turma: "" });
  const [creating, setCreating] = useState(false);

  const [payRecord, setPayRecord] = useState<FinancialRecord | null>(null);
  const [payMethod, setPayMethod] = useState<"boleto" | "pix" | "cartao" | null>(null);
  const [paying, setPaying] = useState(false);

  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [turmas, setTurmas] = useState<string[]>([]);

  const [settings, setSettings] = useState<SchoolFinancialSettings>(loadSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsForm, setSettingsForm] = useState<SchoolFinancialSettings>(loadSettings);

  useEffect(() => {
    loadAll();
    fetch(`${API_BASE}/turmas`).then(r => r.json()).then((d: any[]) => setTurmas(d.map(t => t.name))).catch(() => {});
    fetch(`${API_BASE}/students`).then(r => r.json()).then(setStudents).catch(() => {});
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const data = await fetch(`${API_BASE}/financial`).then(r => r.json());
      setRecords(data);
    } catch { toast({ title: "Erro ao carregar registros.", variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const filtered = records.filter(r => {
    const eff = effectiveStatus(r);
    if (statusFilter && eff !== statusFilter) return false;
    if (turmaFilter && r.turma !== turmaFilter) return false;
    if (search && !r.studentName.toLowerCase().includes(search.toLowerCase()) && !r.description.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const stats = {
    total: records.reduce((s, r) => s + (r.status !== "cancelado" ? r.amount - r.discount : 0), 0),
    pendente: records.filter(r => r.status === "pendente" && !isOverdue(r)).length,
    atrasado: records.filter(r => isOverdue(r)).length,
    pago: records.filter(r => r.status === "pago").length,
    totalPago: records.filter(r => r.status === "pago").reduce((s, r) => s + r.amount - r.discount, 0),
  };

  const handleCreate = async () => {
    const { studentId, description, amount, dueDate, discount, isScholarship } = createForm;
    if (!studentId || !description || !amount || !dueDate) return toast({ title: "Preencha todos os campos obrigatórios.", variant: "destructive" });
    setCreating(true);
    try {
      const st = students.find(s => s.id === parseInt(studentId));
      const body = { studentId: parseInt(studentId), description, amount: parseFloat(amount), dueDate, discount: parseFloat(discount || "0"), isScholarship, turma: createForm.turma || st?.turma || "" };
      await fetch(`${API_BASE}/financial`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      toast({ title: "Boleto criado com sucesso." });
      setShowCreate(false);
      setCreateForm({ studentId: "", description: "", amount: "", dueDate: "", discount: "0", isScholarship: false, turma: "" });
      loadAll();
    } catch { toast({ title: "Erro ao criar boleto.", variant: "destructive" }); }
    setCreating(false);
  };

  const handlePay = async (method: string) => {
    if (!payRecord) return;
    setPaying(true);
    try {
      await fetch(`${API_BASE}/financial/${payRecord.id}/pay`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentMethod: method }) });
      toast({ title: "Pagamento registrado com sucesso!" });
      setPayRecord(null);
      setPayMethod(null);
      loadAll();
    } catch { toast({ title: "Erro ao registrar pagamento.", variant: "destructive" }); }
    setPaying(false);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await fetch(`${API_BASE}/financial/${deleteId}`, { method: "DELETE" });
      toast({ title: "Registro excluído." });
      setDeleteId(null);
      loadAll();
    } catch { toast({ title: "Erro ao excluir.", variant: "destructive" }); }
    setDeleting(false);
  };

  const allTurmas = [...new Set([...turmas, ...records.map(r => r.turma).filter(Boolean)])].sort();

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Financeiro</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie boletos, pagamentos e mensalidades</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { setSettingsForm({ ...settings }); setShowSettings(true); }}>
            <Settings2 className="w-4 h-4 mr-2" /> Configurações
          </Button>
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4 mr-2" /> Novo Boleto
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total a Receber", value: formatCurrency(stats.total), icon: DollarSign, color: "text-primary" },
          { label: "Pendentes", value: stats.pendente, icon: Clock, color: "text-yellow-600" },
          { label: "Atrasados", value: stats.atrasado, icon: AlertTriangle, color: "text-red-600" },
          { label: "Total Pago", value: formatCurrency(stats.totalPago), icon: CheckCircle, color: "text-green-600" },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <s.icon className={cn("w-8 h-8", s.color)} />
              <div>
                <div className="text-xs text-muted-foreground">{s.label}</div>
                <div className="font-bold text-lg">{s.value}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar aluno ou descrição..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="border border-input bg-background text-sm rounded-md px-3 py-2" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">Todos os status</option>
          <option value="pendente">Pendente</option>
          <option value="atrasado">Atrasado</option>
          <option value="pago">Pago</option>
          <option value="cancelado">Cancelado</option>
        </select>
        <select className="border border-input bg-background text-sm rounded-md px-3 py-2" value={turmaFilter} onChange={e => setTurmaFilter(e.target.value)}>
          <option value="">Todas as turmas</option>
          {allTurmas.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {/* Records list */}
      {loading ? (
        <div className="space-y-3">{[0,1,2,3].map(i => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-muted-foreground">
          <DollarSign className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Nenhum boleto encontrado</p>
          <p className="text-sm mt-1">Crie um novo boleto clicando em "Novo Boleto"</p>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((rec, i) => {
            const eff = effectiveStatus(rec);
            const cfg = statusConfig[eff] ?? statusConfig.pendente;
            const net = rec.amount - rec.discount;
            return (
              <motion.div key={rec.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <Card className={cn("border", eff === "atrasado" && "border-red-200 dark:border-red-900")}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="font-semibold text-sm truncate">{rec.studentName}</span>
                          {rec.turma && <span className="text-xs bg-muted px-2 py-0.5 rounded-full">{rec.turma}</span>}
                          {rec.isScholarship && <span className="text-xs bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-0.5 rounded-full font-medium">Bolsista</span>}
                        </div>
                        <p className="text-sm text-muted-foreground">{rec.description}</p>
                        <div className="flex items-center gap-3 mt-2 flex-wrap">
                          <span className={cn("text-xs px-2.5 py-1 rounded-full font-medium flex items-center gap-1", cfg.className)}>
                            <cfg.icon className="w-3 h-3" /> {cfg.label}
                          </span>
                          <span className="text-xs text-muted-foreground">Vence: {formatDate(rec.dueDate)}</span>
                          {rec.paidAt && <span className="text-xs text-green-600">Pago em {formatDate(rec.paidAt)}</span>}
                          {rec.paymentMethod && <span className="text-xs text-muted-foreground capitalize">{rec.paymentMethod.replace("_", " ")}</span>}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-bold text-lg">{formatCurrency(net)}</div>
                        {rec.discount > 0 && <div className="text-xs text-green-600">-{formatCurrency(rec.discount)}</div>}
                      </div>
                    </div>
                    {eff !== "pago" && eff !== "cancelado" && (
                      <div className="flex gap-2 mt-3 pt-3 border-t">
                        <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => { setPayRecord(rec); setPayMethod("boleto"); }}>
                          <FileText className="w-3 h-3" /> Boleto
                        </Button>
                        <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => { setPayRecord(rec); setPayMethod("pix"); }}>
                          <QrCode className="w-3 h-3" /> PIX
                        </Button>
                        <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => { setPayRecord(rec); setPayMethod("cartao"); }}>
                          <CreditCard className="w-3 h-3" /> Cartão
                        </Button>
                        <div className="flex-1" />
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => setDeleteId(rec.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    )}
                    {(eff === "pago" || eff === "cancelado") && (
                      <div className="flex justify-end mt-2">
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => setDeleteId(rec.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Novo Boleto</DialogTitle></DialogHeader>
          <div className="space-y-3 py-1 max-h-[70vh] overflow-y-auto pr-1">
            <div>
              <Label>Aluno *</Label>
              <select
                className="w-full mt-1 border border-input bg-background text-sm rounded-md px-3 py-2"
                value={createForm.studentId}
                onChange={e => {
                  const st = students.find(s => s.id === parseInt(e.target.value));
                  setCreateForm(f => ({ ...f, studentId: e.target.value, turma: st?.turma ?? "" }));
                }}
              >
                <option value="">Selecione um aluno...</option>
                {students.map(s => <option key={s.id} value={s.id}>{s.name} — RA: {s.ra} {s.turma ? `(${s.turma})` : ""}</option>)}
              </select>
            </div>
            <div>
              <Label>Descrição *</Label>
              <Input placeholder="Ex: Mensalidade Janeiro/2025" value={createForm.description} onChange={e => setCreateForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Valor (R$) *</Label>
                <Input type="number" step="0.01" min="0" placeholder="0,00" value={createForm.amount} onChange={e => setCreateForm(f => ({ ...f, amount: e.target.value }))} />
              </div>
              <div>
                <Label>Desconto (R$)</Label>
                <Input type="number" step="0.01" min="0" placeholder="0,00" value={createForm.discount} onChange={e => setCreateForm(f => ({ ...f, discount: e.target.value }))} />
              </div>
            </div>
            <div>
              <Label>Vencimento *</Label>
              <Input type="date" value={createForm.dueDate} onChange={e => setCreateForm(f => ({ ...f, dueDate: e.target.value }))} />
            </div>
            <div>
              <Label>Turma</Label>
              <Input placeholder="Ex: 6A" value={createForm.turma} onChange={e => setCreateForm(f => ({ ...f, turma: e.target.value }))} />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="scholarship" checked={createForm.isScholarship} onChange={e => setCreateForm(f => ({ ...f, isScholarship: e.target.checked }))} className="rounded" />
              <Label htmlFor="scholarship" className="cursor-pointer">Aluno bolsista</Label>
            </div>
            {createForm.amount && createForm.discount && parseFloat(createForm.discount) > 0 && (
              <div className="p-3 bg-green-50 dark:bg-green-950/20 rounded-lg text-sm">
                <span className="text-green-700 dark:text-green-400 font-medium">Valor com desconto: {formatCurrency(parseFloat(createForm.amount || "0") - parseFloat(createForm.discount || "0"))}</span>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancelar</Button>
            <Button onClick={handleCreate} disabled={creating}>{creating ? "Criando..." : "Criar Boleto"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PIX Modal */}
      {payRecord && payMethod === "pix" && (
        <Dialog open onOpenChange={() => { setPayRecord(null); setPayMethod(null); }}>
          <PixQrModal record={payRecord} onClose={() => { setPayRecord(null); setPayMethod(null); }} settings={settings} />
        </Dialog>
      )}

      {/* Boleto Modal */}
      {payRecord && payMethod === "boleto" && (
        <Dialog open onOpenChange={() => { setPayRecord(null); setPayMethod(null); }}>
          <BoletoModal record={payRecord} onClose={() => { setPayRecord(null); setPayMethod(null); }} settings={settings} />
        </Dialog>
      )}

      {/* Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="w-4 h-4" /> Configurações Financeiras
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-[70vh] overflow-y-auto pr-1">
            <div className="border rounded-lg p-4 space-y-3">
              <p className="text-sm font-semibold flex items-center gap-2">
                <QrCode className="w-4 h-4 text-primary" /> Dados do PIX
              </p>
              <div>
                <Label className="text-xs">Tipo da chave PIX</Label>
                <Select value={settingsForm.pixKeyType} onValueChange={v => setSettingsForm(f => ({ ...f, pixKeyType: v }))}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="email">E-mail</SelectItem>
                    <SelectItem value="cpf">CPF</SelectItem>
                    <SelectItem value="cnpj">CNPJ</SelectItem>
                    <SelectItem value="phone">Telefone</SelectItem>
                    <SelectItem value="random">Chave Aleatória</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Chave PIX *</Label>
                <Input
                  className="mt-1"
                  placeholder={settingsForm.pixKeyType === "email" ? "escola@exemplo.com.br" : settingsForm.pixKeyType === "cnpj" ? "00.000.000/0001-00" : settingsForm.pixKeyType === "cpf" ? "000.000.000-00" : settingsForm.pixKeyType === "phone" ? "+55 (11) 99999-9999" : "Chave aleatória UUID"}
                  value={settingsForm.pixKey}
                  onChange={e => setSettingsForm(f => ({ ...f, pixKey: e.target.value }))}
                />
              </div>
              <div>
                <Label className="text-xs">Cidade (para QR Code)</Label>
                <Input className="mt-1" placeholder="SAO PAULO" value={settingsForm.city} onChange={e => setSettingsForm(f => ({ ...f, city: e.target.value }))} />
              </div>
            </div>

            <div className="border rounded-lg p-4 space-y-3">
              <p className="text-sm font-semibold flex items-center gap-2">
                <Building2 className="w-4 h-4 text-primary" /> Dados do Beneficiário
              </p>
              <div>
                <Label className="text-xs">Nome do Beneficiário / Escola *</Label>
                <Input className="mt-1" placeholder="ESCOLA MUNICIPAL EXEMPLO" value={settingsForm.beneficiaryName} onChange={e => setSettingsForm(f => ({ ...f, beneficiaryName: e.target.value }))} />
              </div>
            </div>

            <div className="border rounded-lg p-4 space-y-3">
              <p className="text-sm font-semibold flex items-center gap-2">
                <Landmark className="w-4 h-4 text-primary" /> Dados Bancários
              </p>
              <div>
                <Label className="text-xs">Banco</Label>
                <Input className="mt-1" placeholder="Ex: Banco do Brasil, Caixa Econômica, Bradesco..." value={settingsForm.bankName} onChange={e => setSettingsForm(f => ({ ...f, bankName: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Agência</Label>
                  <Input className="mt-1" placeholder="0000-0" value={settingsForm.agency} onChange={e => setSettingsForm(f => ({ ...f, agency: e.target.value }))} />
                </div>
                <div>
                  <Label className="text-xs">Conta Corrente</Label>
                  <Input className="mt-1" placeholder="00000-0" value={settingsForm.account} onChange={e => setSettingsForm(f => ({ ...f, account: e.target.value }))} />
                </div>
              </div>
            </div>

            {!settingsForm.pixKey && (
              <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 p-3 rounded-lg">
                ⚠️ Configure a chave PIX para habilitar pagamentos via QR Code.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSettings(false)}>Cancelar</Button>
            <Button onClick={() => {
              saveSettings(settingsForm);
              setSettings({ ...settingsForm });
              setShowSettings(false);
              toast({ title: "Configurações salvas com sucesso." });
            }}>
              Salvar Configurações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Card Modal */}
      {payRecord && payMethod === "cartao" && (
        <Dialog open onOpenChange={() => { setPayRecord(null); setPayMethod(null); }}>
          <CardPaymentModal record={payRecord} onPay={handlePay} onClose={() => { setPayRecord(null); setPayMethod(null); }} loading={paying} />
        </Dialog>
      )}

      {/* Confirm pay (after card) */}

      {/* Delete Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir registro?</AlertDialogTitle>
            <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive hover:bg-destructive/90">
              {deleting ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
