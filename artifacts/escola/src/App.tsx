import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/auth-context";
import { ThemeProvider } from "@/contexts/theme-context";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";
import DashboardPage from "@/pages/dashboard";
import UsuariosPage from "@/pages/usuarios";
import AlunosPage from "@/pages/alunos";
import OcorrenciasPage from "@/pages/ocorrencias";
import BoletinsPage from "@/pages/boletins";
import MuralPage from "@/pages/mural";
import ProfessorPage from "@/pages/professor";
import FinanceiroPage from "@/pages/financeiro";
import ResponsavelLoginPage from "@/pages/responsavel-login";
import ResponsavelPage from "@/pages/responsavel";
import ResponsaveisPage from "@/pages/responsaveis";
import CarteirinhsPage from "@/pages/carteirinhas";
import InboxPage from "@/pages/inbox";
import AppLayout from "@/components/layout/app-layout";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/responsavel/login" component={ResponsavelLoginPage} />
      <Route path="/responsavel" component={ResponsavelPage} />
      <Route path="/dashboard">
        <AppLayout><DashboardPage /></AppLayout>
      </Route>
      <Route path="/usuarios">
        <AppLayout><UsuariosPage /></AppLayout>
      </Route>
      <Route path="/alunos">
        <AppLayout><AlunosPage /></AppLayout>
      </Route>
      <Route path="/ocorrencias">
        <AppLayout><OcorrenciasPage /></AppLayout>
      </Route>
      <Route path="/boletins">
        <AppLayout><BoletinsPage /></AppLayout>
      </Route>
      <Route path="/mural">
        <AppLayout><MuralPage /></AppLayout>
      </Route>
      <Route path="/professor">
        <AppLayout><ProfessorPage /></AppLayout>
      </Route>
      <Route path="/financeiro">
        <AppLayout><FinanceiroPage /></AppLayout>
      </Route>
      <Route path="/responsaveis">
        <AppLayout><ResponsaveisPage /></AppLayout>
      </Route>
      <Route path="/carteirinhas">
        <AppLayout><CarteirinhsPage /></AppLayout>
      </Route>
      <Route path="/inbox">
        <AppLayout><InboxPage /></AppLayout>
      </Route>
      <Route path="/">
        <LoginPage />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light" storageKey="escola-theme">
        <AuthProvider>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
            </WouterRouter>
            <Toaster />
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
