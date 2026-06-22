import { useState, useRef } from "react";
import {
  useListReportCards, useCreateReportCard, useUpdateReportCard, useDeleteReportCard,
  useSendReportCard, useImportReportCards, useListStudents, getListReportCardsQueryKey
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { Plus, Send, Pencil, Trash2, FileText, Upload, CheckCircle, Download, FileImage, FileSpreadsheet, ImageIcon } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";
import * as XLSX from "xlsx";

const statusConfig: Record<string, { label: string; className: string }> = {
  rascunho: { label: "Rascunho", className: "bg-muted text-muted-foreground" },
  enviado: { label: "Enviado", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
};

const periodLabels: Record<string, string> = {
  "1_bimestre": "1o Bimestre",
  "2_bimestre": "2o Bimestre",
  "3_bimestre": "3o Bimestre",
  "4_bimestre": "4o Bimestre",
  "anual": "Anual",
};

const periodOptions = [
  { value: "1_bimestre", label: "1o Bimestre" },
  { value: "2_bimestre", label: "2o Bimestre" },
  { value: "3_bimestre", label: "3o Bimestre" },
  { value: "4_bimestre", label: "4o Bimestre" },
  { value: "anual", label: "Anual" },
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR");
}

const emptyForm = { studentId: "", period: "1_bimestre", year: new Date().getFullYear().toString(), grades: "", average: "", absences: "" };

function downloadBoletimTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([
    ["RA do Aluno", "Período", "Ano Letivo", "Média Geral", "Total de Faltas", "Notas por Disciplina (JSON)"],
    ["RA001", "1_bimestre", "2025", "8.5", "2", '{"Matemática": 8.5, "Português": 7.0}'],
    ["RA002", "2_bimestre", "2025", "7.0", "3", '{"Matemática": 7.0, "Português": 8.0}'],
  ]);
  ws["!cols"] = [{ wch: 15 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 16 }, { wch: 40 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Boletins");
  XLSX.writeFile(wb, "modelo_boletins.xlsx");
}

function parseExcelBoletins(file: File): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const wb = XLSX.read(data, { type: "array" });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<any>(sheet, { defval: "" });
        const cards = rows.map((row: any) => ({
          ra: String(row["RA do Aluno"] ?? row["RA"] ?? row["ra"] ?? ""),
          period: String(row["Período"] ?? row["Periodo"] ?? row["period"] ?? "1_bimestre"),
          year: String(row["Ano Letivo"] ?? row["Ano"] ?? row["year"] ?? new Date().getFullYear()),
          average: row["Média Geral"] ?? row["Média"] ?? row["average"] ?? "",
          absences: row["Total de Faltas"] ?? row["Faltas"] ?? row["absences"] ?? "",
          grades: row["Notas por Disciplina (JSON)"] ?? row["Notas"] ?? row["grades"] ?? "",
        })).filter((c: any) => c.ra);
        resolve(cards);
      } catch (err) { reject(err); }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

// PDF → Image converter component
function PdfToImageConverter() {
  const { toast } = useToast();
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const [pdfFileName, setPdfFileName] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [turmaName, setTurmaName] = useState("");
  const [imageFormat, setImageFormat] = useState<"png" | "jpg">("png");
  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const handlePdfSelect = (file: File) => {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      toast({ title: "Selecione um arquivo PDF.", variant: "destructive" });
      return;
    }
    setPdfFile(file);
    setPdfFileName(file.name);
  };

  const handleConvert = async () => {
    if (!pdfFile) return;
    setConverting(true);
    setProgress(0);
    try {
      const pdfjsLib = await import("pdfjs-dist");
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url
      ).href;

      const arrayBuffer = await pdfFile.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
      const pdf = await loadingTask.promise;
      const numPages = pdf.numPages;
      setTotalPages(numPages);

      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();

      const mimeType = imageFormat === "png" ? "image/png" : "image/jpeg";
      const ext = imageFormat;
      const prefix = turmaName ? turmaName.replace(/\s+/g, "_") : "boletim";

      for (let i = 1; i <= numPages; i++) {
        setProgress(i);
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d")!;
        await page.render({ canvasContext: ctx as any, viewport }).promise;
        const blob = await new Promise<Blob>((res) =>
          canvas.toBlob((b) => res(b!), mimeType, 0.92)
        );
        const padded = String(i).padStart(2, "0");
        zip.file(`${prefix}_pagina_${padded}.${ext}`, blob);
      }

      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${prefix}_imagens.zip`;
      a.click();
      URL.revokeObjectURL(url);

      toast({ title: `${numPages} página(s) convertida(s) para ${ext.toUpperCase()} e baixadas como ZIP.` });
      setPdfFile(null);
      setPdfFileName("");
      if (pdfInputRef.current) pdfInputRef.current.value = "";
    } catch (err) {
      console.error(err);
      toast({ title: "Erro ao converter PDF. Verifique se o arquivo é um PDF válido.", variant: "destructive" });
    } finally {
      setConverting(false);
      setProgress(0);
      setTotalPages(0);
    }
  };

  return (
    <Card className="border-dashed border-2">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <FileImage className="w-4 h-4 text-primary" /> Converter PDF de Boletim → Imagem (JPG/PNG)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Converta um PDF de boletim (individual ou de turma inteira) para imagens JPG ou PNG. O resultado é baixado em um arquivo ZIP.
        </p>

        <div
          className="border-2 border-dashed border-border rounded-lg p-5 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/20 transition-colors"
          onClick={() => pdfInputRef.current?.click()}
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handlePdfSelect(f); }}
        >
          <FileText className="w-7 h-7 mx-auto mb-2 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            {pdfFileName || "Clique ou arraste o arquivo PDF aqui"}
          </p>
          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf"
            className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) handlePdfSelect(f); }}
          />
        </div>

        {pdfFile && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Turma (para nomear os arquivos)</Label>
              <Input
                value={turmaName}
                onChange={e => setTurmaName(e.target.value)}
                placeholder="Ex: 6A, 7B..."
                className="h-8 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Formato de imagem</Label>
              <select
                className="border border-input bg-background text-sm rounded-md px-3 py-1.5 w-full h-8"
                value={imageFormat}
                onChange={e => setImageFormat(e.target.value as "png" | "jpg")}
              >
                <option value="png">PNG (melhor qualidade)</option>
                <option value="jpg">JPG (arquivo menor)</option>
              </select>
            </div>
          </div>
        )}

        {converting && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Convertendo página {progress} de {totalPages}...</span>
              <span>{totalPages > 0 ? Math.round((progress / totalPages) * 100) : 0}%</span>
            </div>
            <div className="w-full bg-muted rounded-full h-1.5">
              <div
                className="bg-primary h-1.5 rounded-full transition-all"
                style={{ width: totalPages > 0 ? `${(progress / totalPages) * 100}%` : "0%" }}
              />
            </div>
          </div>
        )}

        <Button
          size="sm"
          onClick={handleConvert}
          disabled={!pdfFile || converting}
        >
          <ImageIcon className="w-3.5 h-3.5 mr-2" />
          {converting ? "Convertendo..." : `Converter e Baixar ZIP`}
        </Button>
      </CardContent>
    </Card>
  );
}

export default function BoletinsPage() {
  const { isAdmin, isSecretaria } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: reportCards, isLoading } = useListReportCards({}, { query: { queryKey: getListReportCardsQueryKey() } });
  const { data: students } = useListStudents({});
  const createCard = useCreateReportCard();
  const updateCard = useUpdateReportCard();
  const deleteCard = useDeleteReportCard();
  const sendCard = useSendReportCard();
  const importCards = useImportReportCards();

  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [sendConfirm, setSendConfirm] = useState<any | null>(null);
  const [editCard, setEditCard] = useState<any | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [importJson, setImportJson] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [importTab, setImportTab] = useState("excel");

  // Excel import state
  const [excelPreview, setExcelPreview] = useState<any[]>([]);
  const [excelFileName, setExcelFileName] = useState("");
  const [excelParsing, setExcelParsing] = useState(false);
  const excelInputRef = useRef<HTMLInputElement>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: getListReportCardsQueryKey() });

  const openCreate = () => { setForm(emptyForm); setEditCard(null); setOpen(true); };
  const openEdit = (c: any) => {
    setEditCard(c);
    setForm({ studentId: String(c.studentId), period: c.period, year: c.year, grades: c.grades ?? "", average: c.average != null ? String(c.average) : "", absences: c.absences != null ? String(c.absences) : "" });
    setOpen(true);
  };

  const handleSubmit = () => {
    const payload = {
      studentId: parseInt(form.studentId),
      period: form.period,
      year: form.year,
      grades: form.grades || undefined,
      average: form.average ? parseFloat(form.average) : undefined,
      absences: form.absences ? parseInt(form.absences) : undefined,
    };
    if (editCard) {
      updateCard.mutate({ id: editCard.id, data: payload }, {
        onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Boletim atualizado com sucesso." }); },
        onError: () => toast({ title: "Erro ao atualizar boletim.", variant: "destructive" }),
      });
    } else {
      createCard.mutate({ data: payload }, {
        onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Boletim cadastrado com sucesso." }); },
        onError: () => toast({ title: "Erro ao cadastrar boletim.", variant: "destructive" }),
      });
    }
  };

  const handleSend = (card: any) => {
    sendCard.mutate({ id: card.id }, {
      onSuccess: (result) => { invalidate(); setSendConfirm(null); toast({ title: result.message ?? "Boletim enviado." }); },
      onError: () => toast({ title: "Erro ao enviar boletim.", variant: "destructive" }),
    });
  };

  const handleImportJson = () => {
    try {
      const data = JSON.parse(importJson);
      const cards = Array.isArray(data) ? data : [data];
      importCards.mutate({ data: { reportCards: cards } }, {
        onSuccess: (result) => { invalidate(); setImportJson(""); setImportOpen(false); toast({ title: `${result.imported} boletim(ns) importado(s).` }); },
        onError: () => toast({ title: "Erro na importacao.", variant: "destructive" }),
      });
    } catch {
      toast({ title: "JSON invalido.", variant: "destructive" });
    }
  };

  const handleExcelFile = async (file: File) => {
    setExcelParsing(true);
    setExcelFileName(file.name);
    try {
      const rows = await parseExcelBoletins(file);
      setExcelPreview(rows);
      if (rows.length === 0) toast({ title: "Nenhum boletim válido encontrado no arquivo.", variant: "destructive" });
    } catch {
      toast({ title: "Erro ao ler o arquivo Excel.", variant: "destructive" });
    } finally {
      setExcelParsing(false);
    }
  };

  const handleImportExcel = () => {
    if (excelPreview.length === 0) return;
    // Map RA → studentId
    const studentByRa: Record<string, number> = {};
    (students ?? []).forEach((s: any) => { if (s.ra) studentByRa[s.ra] = s.id; });

    const cards = excelPreview
      .map(row => {
        const studentId = studentByRa[row.ra];
        if (!studentId) return null;
        return {
          studentId,
          period: row.period,
          year: row.year,
          average: row.average !== "" ? parseFloat(row.average) : undefined,
          absences: row.absences !== "" ? parseInt(row.absences) : undefined,
          grades: row.grades || undefined,
        };
      })
      .filter(Boolean);

    if (cards.length === 0) {
      toast({ title: "Nenhum aluno encontrado pelo RA informado. Verifique os RAs no arquivo.", variant: "destructive" });
      return;
    }

    importCards.mutate({ data: { reportCards: cards as any[] } }, {
      onSuccess: (result) => {
        invalidate();
        setExcelPreview([]);
        setExcelFileName("");
        setImportOpen(false);
        if (excelInputRef.current) excelInputRef.current.value = "";
        toast({ title: `${result.imported} boletim(ns) importado(s).` });
      },
      onError: () => toast({ title: "Erro na importacao.", variant: "destructive" }),
    });
  };

  const filtered = (reportCards ?? []).filter(c => !statusFilter || c.status === statusFilter);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Boletins</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie e envie boletins escolares</p>
        </div>
        {(isSecretaria || isAdmin) && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setImportOpen(true)} data-testid="btn-import-report-cards">
              <Upload className="w-4 h-4 mr-2" /> Importar
            </Button>
            <Button onClick={openCreate} data-testid="btn-create-report-card">
              <Plus className="w-4 h-4 mr-2" /> Novo Boletim
            </Button>
          </div>
        )}
      </div>

      <div className="flex gap-3 items-center">
        <select className="border border-input bg-background text-sm rounded-md px-3 py-2" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">Todos os status</option>
          <option value="rascunho">Rascunho</option>
          <option value="enviado">Enviado</option>
        </select>
        <span className="text-sm text-muted-foreground">{filtered.length} boletim(ns)</span>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">{[0,1,2,3].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <FileText className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p>Nenhum boletim encontrado</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((card, i) => (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="flex items-center justify-between px-5 py-4 hover:bg-muted/30 transition-colors"
                  data-testid={`row-report-card-${card.id}`}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <FileText className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <div className="font-semibold text-sm">{card.studentName ?? `Aluno #${card.studentId}`}</div>
                      <div className="text-xs text-muted-foreground">{periodLabels[card.period] ?? card.period} · {card.year}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {card.average != null && <span>Media: {Number(card.average).toFixed(1)} · </span>}
                        {card.absences != null && <span>Faltas: {card.absences} · </span>}
                        {card.sentAt ? <span className="text-green-600 dark:text-green-400">Enviado em {formatDate(card.sentAt)}</span> : <span>Criado em {formatDate(card.createdAt)}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn("text-xs px-2.5 py-1 rounded-full font-medium", statusConfig[card.status ?? "rascunho"]?.className)}>
                      {statusConfig[card.status ?? "rascunho"]?.label}
                    </span>
                    {(isSecretaria || isAdmin) && (
                      <>
                        {card.status === "rascunho" && (
                          <Button size="sm" variant="default" className="h-7 text-xs" onClick={() => setSendConfirm(card)} data-testid={`btn-send-report-card-${card.id}`}>
                            <Send className="w-3 h-3 mr-1.5" /> Enviar
                          </Button>
                        )}
                        {card.status === "enviado" && (
                          <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                            <CheckCircle className="w-3.5 h-3.5" /> Enviado
                          </span>
                        )}
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(card)} data-testid={`btn-edit-report-card-${card.id}`}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteId(card.id)} data-testid={`btn-delete-report-card-${card.id}`}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* PDF → Image converter (admin/secretaria only) */}
      {(isSecretaria || isAdmin) && <PdfToImageConverter />}

      {/* Create/Edit dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editCard ? "Editar Boletim" : "Novo Boletim"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            {!editCard && (
              <div className="space-y-1.5">
                <Label>Aluno</Label>
                <Select value={form.studentId} onValueChange={v => setForm(p => ({ ...p, studentId: v }))}>
                  <SelectTrigger data-testid="select-report-card-student"><SelectValue placeholder="Selecione o aluno..." /></SelectTrigger>
                  <SelectContent>{(students ?? []).map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name} — {s.year}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Periodo</Label>
                <Select value={form.period} onValueChange={v => setForm(p => ({ ...p, period: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {periodOptions.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rc-year">Ano letivo</Label>
                <Input id="rc-year" value={form.year} onChange={e => setForm(p => ({ ...p, year: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="rc-avg">Media geral</Label>
                <Input id="rc-avg" type="number" min="0" max="10" step="0.1" value={form.average} onChange={e => setForm(p => ({ ...p, average: e.target.value }))} placeholder="0.0" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rc-abs">Total de faltas</Label>
                <Input id="rc-abs" type="number" min="0" value={form.absences} onChange={e => setForm(p => ({ ...p, absences: e.target.value }))} placeholder="0" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rc-grades">Notas por disciplina (JSON ou texto)</Label>
              <Textarea id="rc-grades" value={form.grades} onChange={e => setForm(p => ({ ...p, grades: e.target.value }))} rows={3} placeholder='{"Matematica":8.5,"Portugues":7.0}' />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={createCard.isPending || updateCard.isPending} data-testid="btn-submit-report-card">
              {editCard ? "Salvar" : "Cadastrar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import dialog */}
      <Dialog open={importOpen} onOpenChange={v => { setImportOpen(v); if (!v) { setExcelPreview([]); setExcelFileName(""); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Importar Boletins</DialogTitle></DialogHeader>
          <Tabs value={importTab} onValueChange={setImportTab}>
            <TabsList className="mb-4">
              <TabsTrigger value="excel" className="flex items-center gap-2">
                <FileSpreadsheet className="w-3.5 h-3.5" /> Excel / CSV
              </TabsTrigger>
              <TabsTrigger value="json">JSON</TabsTrigger>
            </TabsList>

            <TabsContent value="excel" className="space-y-3 mt-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Button variant="outline" size="sm" onClick={downloadBoletimTemplate} className="text-xs">
                  <Download className="w-3.5 h-3.5 mr-1.5" /> Baixar Modelo Excel
                </Button>
                <span className="text-xs text-muted-foreground">Use o RA do aluno para vincular</span>
              </div>
              <div
                className="border-2 border-dashed border-border rounded-lg p-5 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/20 transition-colors"
                onClick={() => excelInputRef.current?.click()}
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleExcelFile(f); }}
              >
                <FileSpreadsheet className="w-7 h-7 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  {excelParsing ? "Lendo arquivo..." : excelFileName || "Clique ou arraste .xlsx, .xls ou .csv"}
                </p>
                <input ref={excelInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleExcelFile(f); }} />
              </div>

              {excelPreview.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    {excelPreview.length} boletim(ns) encontrado(s)
                  </p>
                  <div className="border border-border rounded-lg overflow-auto max-h-36">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left p-2 font-medium">RA</th>
                          <th className="text-left p-2 font-medium">Período</th>
                          <th className="text-left p-2 font-medium">Ano</th>
                          <th className="text-left p-2 font-medium">Média</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {excelPreview.slice(0, 4).map((r, i) => (
                          <tr key={i}>
                            <td className="p-2 font-mono">{r.ra}</td>
                            <td className="p-2">{r.period}</td>
                            <td className="p-2">{r.year}</td>
                            <td className="p-2">{r.average}</td>
                          </tr>
                        ))}
                        {excelPreview.length > 4 && (
                          <tr><td colSpan={4} className="p-2 text-center text-muted-foreground">... e mais {excelPreview.length - 4}</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="json" className="mt-0">
              <Textarea
                placeholder={`[\n  {"studentId":1,"period":"1_bimestre","year":"2025","average":8.5,"absences":2},\n  ...\n]`}
                value={importJson}
                onChange={e => setImportJson(e.target.value)}
                rows={6}
                className="font-mono text-xs"
              />
            </TabsContent>
          </Tabs>

          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setImportOpen(false)}>Cancelar</Button>
            {importTab === "excel" ? (
              <Button onClick={handleImportExcel} disabled={excelPreview.length === 0 || importCards.isPending}>
                <Upload className="w-3.5 h-3.5 mr-2" /> Importar {excelPreview.length > 0 ? `${excelPreview.length} boletim(ns)` : ""}
              </Button>
            ) : (
              <Button onClick={handleImportJson} disabled={!importJson.trim() || importCards.isPending}>Importar JSON</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Send confirmation */}
      <AlertDialog open={sendConfirm !== null} onOpenChange={() => setSendConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar envio do boletim</AlertDialogTitle>
            <AlertDialogDescription>
              Voce esta prestes a enviar o boletim de <strong>{sendConfirm?.studentName}</strong> referente ao <strong>{periodLabels[sendConfirm?.period] ?? sendConfirm?.period}</strong> de <strong>{sendConfirm?.year}</strong>.
              <br /><br />
              Uma notificacao sera enviada ao responsavel via SMS e/ou WhatsApp. Esta acao nao pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => sendConfirm && handleSend(sendConfirm)} disabled={sendCard.isPending} data-testid="btn-confirm-send">
              <Send className="w-3.5 h-3.5 mr-2" /> Confirmar Envio
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete confirmation */}
      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir boletim?</AlertDialogTitle>
            <AlertDialogDescription>Esta acao nao pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => deleteId && deleteCard.mutate({ id: deleteId }, { onSuccess: () => { invalidate(); setDeleteId(null); } })}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
