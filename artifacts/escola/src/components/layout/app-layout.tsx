import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/auth-context";
import { useTheme } from "@/contexts/theme-context";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard, Users, UserSquare2, AlertTriangle,
  FileText, MessageSquare, LogOut, Sun, Moon, GraduationCap, ClipboardList, DollarSign,
  CreditCard, Inbox, UserCheck
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

const roleLabels: Record<string, string> = {
  admin: "Administrador",
  secretaria: "Secretaria",
  diretor: "Diretor",
  vice_diretor: "Vice-Diretor",
  professor: "Professor",
  financeiro: "Financeiro",
};

const roleBadgeColors: Record<string, string> = {
  admin: "bg-amber-500/20 text-amber-700 dark:text-amber-400",
  secretaria: "bg-teal-500/20 text-teal-700 dark:text-teal-400",
  diretor: "bg-blue-500/20 text-blue-700 dark:text-blue-400",
  vice_diretor: "bg-blue-500/20 text-blue-700 dark:text-blue-400",
  professor: "bg-green-500/20 text-green-700 dark:text-green-400",
  financeiro: "bg-purple-500/20 text-purple-700 dark:text-purple-400",
};

function NavItem({ href, icon: Icon, label, active }: {
  href: string; icon: any; label: string; active: boolean;
}) {
  return (
    <Link href={href}>
      <motion.div
        className={cn(
          "flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors text-sm font-medium",
          active
            ? "bg-sidebar-primary text-sidebar-primary-foreground"
            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        )}
        whileHover={{ x: 2 }}
        transition={{ duration: 0.15 }}
        data-testid={`nav-${href.slice(1)}`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span>{label}</span>
      </motion.div>
    </Link>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, logout, isAdmin, isSecretaria, isDiretor, isProfessor, isFinanceiro, canViewIncidents } = useAuth();
  const { theme, setTheme } = useTheme();
  const [location, setLocation] = useLocation();

  if (!user) {
    setLocation("/login");
    return null;
  }

  const navItems = [
    { href: "/dashboard", icon: LayoutDashboard, label: "Painel", show: !isProfessor },
    { href: "/usuarios", icon: Users, label: "Usuarios", show: isAdmin },
    { href: "/alunos", icon: UserSquare2, label: "Alunos", show: isAdmin || isSecretaria },
    { href: "/responsaveis", icon: UserCheck, label: "Responsáveis", show: isAdmin || isSecretaria },
    { href: "/carteirinhas", icon: CreditCard, label: "Carteirinhas", show: isAdmin || isSecretaria },
    { href: "/ocorrencias", icon: AlertTriangle, label: "Ocorrencias", show: canViewIncidents },
    { href: "/boletins", icon: FileText, label: "Boletins", show: isAdmin || isSecretaria || isDiretor },
    { href: "/mural", icon: MessageSquare, label: "Mural", show: !isProfessor },
    { href: "/inbox", icon: Inbox, label: "Mensagens", show: true },
    { href: "/professor", icon: ClipboardList, label: "Chamada & Agenda", show: isProfessor },
    { href: "/financeiro", icon: DollarSign, label: "Financeiro", show: isFinanceiro },
  ].filter(item => item.show);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar */}
      <aside className="w-64 bg-sidebar text-sidebar-foreground flex flex-col border-r border-sidebar-border shrink-0">
        {/* Logo */}
        <div className="p-5 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sidebar-primary flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-sidebar-primary-foreground" />
            </div>
            <div>
              <div className="font-bold text-sm leading-tight text-sidebar-foreground">Sistema</div>
              <div className="font-bold text-sm leading-tight text-sidebar-primary">Escolar</div>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-0.5">
          {navItems.map(item => (
            <NavItem
              key={item.href}
              href={item.href}
              icon={item.icon}
              label={item.label}
              active={location === item.href || (location === "/" && item.href === "/dashboard")}
            />
          ))}
        </nav>

        {/* User info */}
        <div className="p-3 border-t border-sidebar-border space-y-3">
          <div className="px-3 py-2 rounded-lg bg-sidebar-accent/50">
            <div className="text-sm font-semibold text-sidebar-foreground truncate" data-testid="sidebar-user-name">{user.name}</div>
            <div className="text-xs text-sidebar-foreground/60 truncate">{user.email}</div>
            <div className={cn("inline-block mt-1.5 px-2 py-0.5 rounded-full text-xs font-medium", roleBadgeColors[user.role] ?? "bg-muted text-muted-foreground")}>
              {roleLabels[user.role] ?? user.role}
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="flex-1 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              data-testid="btn-theme-toggle"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="flex-1 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
              onClick={() => { logout(); setLocation("/login"); }}
              data-testid="btn-logout"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <motion.div
          key={location}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="h-full"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
