# Sistema Escolar

Sistema de gestão escolar brasileiro com módulos de usuários, alunos, ocorrências, boletins e mural de mensagens.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite (`artifacts/escola`, serves at `/`)
- API: Express 5 (`artifacts/api-server`, serves at `/api`)
- DB: PostgreSQL + Drizzle ORM (`lib/db`)
- Validation: Zod (`zod/v4`), `drizzle-zod` (`lib/api-zod`)
- API codegen: Orval from OpenAPI spec (`lib/api-spec`) → `lib/api-client-react`
- Build: esbuild (CJS bundle)

## Where things live

- DB schema: `lib/db/src/schema/index.ts`
- OpenAPI spec: `lib/api-spec/openapi.yaml`
- Generated React Query hooks: `lib/api-client-react/src/generated/api.ts`
- Generated Zod schemas: `lib/api-zod/src/generated/`
- Frontend pages: `artifacts/escola/src/pages/`
- API routes: `artifacts/api-server/src/routes/`
- CSS theme: `artifacts/escola/src/index.css` (deep navy/teal + amber accent)

## Architecture decisions

- Auth is real login (email + password) via `POST /api/auth/login`. Session stored in localStorage via `AuthContext`. No JWT/sessions.
- Responsável (guardian) login: `POST /api/responsavel/login` with {ra, phone}. Session stored in localStorage key "escola-responsavel-session".
- OpenAPI-first: all endpoints defined in `openapi.yaml` first, then server routes implement them, then `codegen` generates typed hooks.
- Role-based visibility: `canViewIncidents` controls whether a user sees the ocorrências module. Professors can see incidents by default.
- Incidents enriched server-side with `studentName` and `reportedByName` via DB join on every list/get request.
- Report card send flow: `PATCH /api/report-cards/:id/send` sets `status = 'enviado'` and `sentAt = NOW()`, returns a confirmation message.
- Incidents have `parentObservation` and `parentReadAt` fields visible to both school and responsável portal.
- Turmas are managed via `/api/turmas` CRUD. Students have a `turma` (text) field with autocomplete in the UI.
- Professor chamada: batch attendance via `POST /api/chamadas/batch`; agenda via full CRUD `/api/agenda`.

## Product

- **Login**: Email + senha reais. Demo: admin@escola.edu.br/admin123, secretaria@escola.edu.br/sec123, diretor@escola.edu.br/dir123, vice@escola.edu.br/vice123, prof.fernanda@escola.edu.br/prof123, financeiro@escola.edu.br/fin123
- **Portal Responsável**: Login por RA + telefone. Ver boletins enviados, ocorrências, adicionar observações.
- **Painel**: Stats cards (alunos, usuários, ocorrências abertas, boletins pendentes), alunos por ano/série, ocorrências e mensagens recentes
- **Usuários**: CRUD completo com perfil de acesso, telefone/WhatsApp, disciplinas/anos (professor), switch `canViewIncidents`
- **Alunos**: CRUD com foto 4x4/RA, turma (autocomplete), dados do responsável (telefone + WhatsApp), busca, filtro por ano/turma, importação via JSON
- **Turmas**: Gerenciadas via API (6A, 6B, 7A, 7B, 8A, 8B, 9A, 9B criadas); autocomplete no cadastro de alunos
- **Ocorrências**: Registro por aluno/usuário, gravidade (baixa/média/alta), status (aberta/em andamento/resolvida), visibilidade por perfil; mostra se responsável leu e observação do responsável
- **Boletins**: Notas por disciplina (JSON), média, faltas, fluxo rascunho → enviado com confirmação, importação JSON
- **Mural**: Mensagens tipo mural/SMS/WhatsApp/geral, público-alvo, disparo com confirmação
- **Chamada & Agenda** (professor): Chamada batch por turma/data (presente/ausente/justificado), agenda de atividades/provas/reuniões com CRUD
- **Financeiro**: Módulo exclusivo do perfil `financeiro` (e admin). Criar boletos por aluno/turma com valor, desconto, bolsista, vencimento. Três formas de pagamento: Boleto (PDF imprimível), PIX (QR Code gerado com `qrcode`), Cartão (crédito/débito — UI demo). Aba financeira no Portal do Responsável com alertas de atraso.
- **Turmas**: Botão "Gerenciar Turmas" na página de Alunos abre dialog para criar/excluir turmas com autocomplete.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After adding routes, restart the `api-server` workflow (it rebuilds with esbuild before starting).
- Codegen must run after any OpenAPI spec change: `pnpm --filter @workspace/api-spec run codegen`
- DB schema changes require `pnpm --filter @workspace/db run push` followed by a server restart.
- The frontend uses `import.meta.env.BASE_URL` for routing — do not hardcode `/`.
- Hook mutation signature: `.mutate({ data: payload })` — payload is wrapped in `{ data: ... }`.
- Hook query signature: second arg is `{ query: { queryKey: getXxxQueryKey(params) } }`.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
