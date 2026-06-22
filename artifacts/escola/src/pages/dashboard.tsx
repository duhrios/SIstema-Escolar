import { useGetDashboardStats, useGetRecentIncidents, useGetRecentMessages } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, UserSquare2, AlertTriangle, FileText, MessageSquare, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/auth-context";
import { useLocation } from "wouter";

const severityConfig: Record<string, { label: string; className: string }> = {
  baixa: { label: "Baixa", className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  media: { label: "Media", className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" },
  alta: { label: "Alta", className: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" },
};

function StatCard({ icon: Icon, label, value, colorClass, delay, href }: {
  icon: any; label: string; value?: number; colorClass: string; delay: number; href?: string;
}) {
  const [, setLocation] = useLocation();
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
    >
      <Card
        className={`border border-border transition-all ${href ? "cursor-pointer hover:border-primary/40 hover:shadow-md hover:-translate-y-0.5" : ""}`}
        onClick={() => href && setLocation(href)}
      >
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground font-medium">{label}</p>
              {value === undefined ? (
                <Skeleton className="h-8 w-16 mt-1" />
              ) : (
                <p className="text-3xl font-bold text-foreground mt-1" data-testid={`stat-${label.toLowerCase().replace(/ /g, "-")}`}>{value}</p>
              )}
              {href && <p className="text-xs text-primary mt-1 opacity-70">Clique para ver →</p>}
            </div>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${colorClass}`}>
              <Icon className="w-6 h-6" />
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: stats } = useGetDashboardStats();
  const { data: incidents } = useGetRecentIncidents();
  const { data: messages } = useGetRecentMessages();

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
        <h1 className="text-2xl font-bold text-foreground">Painel</h1>
        <p className="text-muted-foreground text-sm mt-1">Bem-vindo, {user?.name}. Aqui esta o resumo do sistema.</p>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard icon={UserSquare2} label="Total de Alunos" value={stats?.totalStudents} colorClass="bg-primary/10 text-primary" delay={0.05} href="/alunos" />
        <StatCard icon={Users} label="Usuarios" value={stats?.totalUsers} colorClass="bg-accent/10 text-accent" delay={0.1} href="/usuarios" />
        <StatCard icon={AlertTriangle} label="Ocorrencias Abertas" value={stats?.openIncidents} colorClass="bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400" delay={0.15} href="/ocorrencias" />
        <StatCard icon={FileText} label="Boletins Pendentes" value={stats?.pendingReportCards} colorClass="bg-amber-100 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400" delay={0.2} href="/boletins" />
        <StatCard icon={FileText} label="Total de Boletins" value={stats?.totalReportCards} colorClass="bg-green-100 text-green-600 dark:bg-green-900/20 dark:text-green-400" delay={0.25} href="/boletins" />
        <StatCard icon={MessageSquare} label="Ocorrencias Total" value={stats?.totalIncidents} colorClass="bg-blue-100 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400" delay={0.3} href="/ocorrencias" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Students by year */}
        {stats?.studentsByYear && stats.studentsByYear.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-primary" />
                  Alunos por Ano/Serie
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {stats.studentsByYear.map(({ year, count }) => (
                  <div key={year} className="flex items-center justify-between">
                    <span className="text-sm font-medium">{year}</span>
                    <div className="flex items-center gap-3">
                      <div className="h-2 bg-primary/20 rounded-full w-24">
                        <div
                          className="h-2 bg-primary rounded-full transition-all"
                          style={{ width: `${Math.min(100, (count / (stats.totalStudents || 1)) * 100)}%` }}
                        />
                      </div>
                      <span className="text-sm text-muted-foreground w-6 text-right">{count}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Recent incidents */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-destructive" />
                Ocorrencias Recentes
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!incidents ? (
                <div className="space-y-3">{[0,1,2].map(i => <Skeleton key={i} className="h-12 w-full" />)}</div>
              ) : incidents.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Nenhuma ocorrencia registrada</p>
              ) : (
                <div className="space-y-3">
                  {incidents.map((inc) => (
                    <div key={inc.id} className="flex items-start justify-between gap-3 p-3 rounded-lg bg-muted/40">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{inc.studentName ?? `Aluno #${inc.studentId}`}</p>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">{inc.description}</p>
                        <p className="text-xs text-muted-foreground mt-1">{formatDate(inc.createdAt)}</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${severityConfig[inc.severity]?.className ?? ""}`}>
                        {severityConfig[inc.severity]?.label ?? inc.severity}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Recent messages */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-accent" />
                Mensagens Recentes
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!messages ? (
                <div className="space-y-3">{[0,1,2].map(i => <Skeleton key={i} className="h-12 w-full" />)}</div>
              ) : messages.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Nenhuma mensagem publicada</p>
              ) : (
                <div className="space-y-3">
                  {messages.map((msg) => (
                    <div key={msg.id} className="p-3 rounded-lg bg-muted/40">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium truncate">{msg.title}</p>
                        <span className="text-xs bg-accent/10 text-accent px-2 py-0.5 rounded-full font-medium shrink-0">{msg.type}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{msg.content}</p>
                      <p className="text-xs text-muted-foreground mt-1">{msg.authorName} · {formatDate(msg.createdAt)}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
