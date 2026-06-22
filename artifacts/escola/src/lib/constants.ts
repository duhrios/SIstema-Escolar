export const ROLE_LABELS: Record<string, string> = {
  admin: "Administrador",
  secretaria: "Secretaria",
  diretor: "Diretor",
  vice_diretor: "Vice-Diretor",
  professor: "Professor",
};

export const SEVERITY_LABELS: Record<string, string> = {
  baixa: "Baixa",
  media: "Média",
  alta: "Alta",
};

export const SEVERITY_COLORS: Record<string, string> = {
  baixa: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
  media: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300",
  alta: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300",
};

export const STATUS_LABELS: Record<string, string> = {
  aberta: "Aberta",
  em_andamento: "Em Andamento",
  resolvida: "Resolvida",
};

export const BOLETIM_STATUS_LABELS: Record<string, string> = {
  rascunho: "Rascunho",
  enviado: "Enviado",
};

export const BOLETIM_STATUS_COLORS: Record<string, string> = {
  rascunho: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300",
  enviado: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300",
};

export const MESSAGE_TYPE_LABELS: Record<string, string> = {
  mural: "Mural",
  sms: "SMS",
  whatsapp: "WhatsApp",
  geral: "Geral",
};

export const formatDate = (dateStr: string) => {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(d);
  } catch {
    return dateStr;
  }
};
