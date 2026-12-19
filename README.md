<div align="center">

<img src="frontend/public/favicon.svg" alt="TCG Market" width="96" height="96" />

# TCG Market

**Consulte cartas de Yu-Gi-Oh!, acompanhe preços e monte sua lista de favoritas.**

[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com)
[![Prisma](https://img.shields.io/badge/Prisma-7-2d3748?logo=prisma&logoColor=white)](https://www.prisma.io)
[![Supabase](https://img.shields.io/badge/Supabase-Auth%20%7C%20Postgres%20%7C%20Storage-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com)

[**Acessar o app**](https://tcg-market-six.vercel.app) · [Funcionalidades](#funcionalidades) · [Arquitetura](#arquitetura) · [Rodando localmente](#rodando-localmente) · [Deploy](#deploy)

<img src=".github/assets/preview.jpg" alt="Página Mercado do TCG Market: barra de navegação, filtros e grade de cartas de Yu-Gi-Oh! com preços em reais" width="900" />

</div>

---

O TCG Market reúne em um só lugar o catálogo de cartas da [YGOPRODECK](https://ygoprodeck.com/api-guide/) e o histórico de preços da [JustTCG](https://justtcg.com). O navegador nunca fala direto com as APIs pagas: um backend em Express orquestra as fontes, guarda as chaves e devolve um contrato único para o frontend.

## Funcionalidades

- **Mercado**: busca com sugestões e histórico de pesquisas recentes, filtros por tipo, atributo, raça, nível e arquétipo, ordenação e rolagem infinita.
- **Detalhe da carta**: metadados, versões por coleção e raridade, e gráfico do histórico de preços, em dólar ou em real com câmbio do dia.
- **Banlist**: cartas proibidas, limitadas e semi-limitadas, nos formatos TCG e OCG.
- **Coleções**: navegação pelos sets, com o set escolhido na URL para compartilhar.
- **Conta**: login por e-mail ou Google, verificação de e-mail, apelido e foto de perfil com recorte.
- **Favoritas**: lista pessoal salva no banco, isolada por usuário via RLS.

## Arquitetura

```mermaid
flowchart LR
    U[Navegador<br/>React SPA] -->|REST + JWT| B[Backend<br/>Express]
    U -->|Auth e upload de avatar| S[(Supabase<br/>Auth · Storage)]
    B -->|metadados| Y[YGOPRODECK API]
    B -->|preços| J[JustTCG API]
    B -->|Prisma| P[(Supabase<br/>Postgres)]
    B -->|valida o token| S
```

| Camada | Tecnologias |
|---|---|
| Frontend | React 19, Vite, TanStack Router e Query, Zustand, Tailwind CSS 4, Radix UI, Recharts, React Hook Form + Zod |
| Backend | Node.js, Express, Prisma 7 (`@prisma/adapter-pg`), Zod, Helmet, rate limit por IP |
| Dados e auth | Supabase Postgres, Auth (e-mail e Google) e Storage |
| Qualidade | Vitest, Testing Library, MSW, Supertest, testes de RLS em SQL, Biome |

O Prisma modela as tabelas do app (`Profile` e `FavoriteCard`). Grants, policies de RLS e o bucket `avatars` ficam em migrations SQL do Supabase, em [`supabase/migrations`](supabase/migrations).

<details>
<summary><strong>Estrutura do repositório</strong></summary>

```
tcg-market/
├── frontend/            # SPA em React + Vite
│   └── src/
│       ├── routes/      # rotas por arquivo (TanStack Router)
│       ├── pages/       # telas
│       ├── components/  # UI por domínio (cards, chart, banlist, profile…)
│       ├── hooks/       # dados e estado (TanStack Query)
│       └── lib/api/     # clientes HTTP (backend, YGOPRODECK, câmbio)
├── backend/             # API em Express
│   ├── prisma/          # schema, migrations e seed
│   └── src/
│       ├── routes/      # /api/me, /api/favorites
│       ├── services/    # YGOPRODECK, JustTCG, perfil, favoritas
│       └── middleware/  # autenticação via token do Supabase
└── supabase/
    ├── migrations/      # grants, RLS e Storage
    └── tests/           # testes de RLS
```

</details>

### API

| Método | Rota | Auth | Descrição |
|---|---|:---:|---|
| `GET` | `/health` | | Health check |
| `GET` | `/api/tcg/:id` | | Metadados e histórico de preços de uma carta (`?setCode=` e `?rarity=` opcionais) |
| `GET` | `/api/me` | ✓ | Perfil do usuário logado |
| `PATCH` | `/api/me` | ✓ | Atualiza o apelido ou a foto (um por requisição) |
| `GET` | `/api/favorites` | ✓ | Lista as favoritas |
| `POST` | `/api/favorites` | ✓ | Adiciona uma carta |
| `DELETE` | `/api/favorites/:cardId` | ✓ | Remove uma carta |

As rotas autenticadas esperam `Authorization: Bearer <access_token do Supabase>`.

## Rodando localmente

### Pré-requisitos

- [Node.js](https://nodejs.org) 22 ou superior
- Um projeto no [Supabase](https://supabase.com) (o plano Free basta), ou o [Supabase CLI](https://supabase.com/docs/guides/local-development) com Docker para rodar tudo na máquina
- Uma chave da [JustTCG](https://justtcg.com) para o histórico de preços

> [!TIP]
> No Windows, se o PowerShell bloquear o `npm` com erro de execução de scripts, rode uma vez:
> `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env      # preencha as variáveis abaixo
npm run db:generate       # gera o cliente do Prisma
npx prisma migrate deploy # cria as tabelas
npm run dev               # http://localhost:3001
```

| Variável | Descrição |
|---|---|
| `DATABASE_URL` | Connection string do Postgres. No Supabase hospedado, use a **Session pooler** |
| `SUPABASE_URL` | URL do projeto Supabase |
| `SUPABASE_PUBLISHABLE_KEY` | Chave publishable (`sb_publishable_…`) |
| `JUSTTCG_API_KEY` | Chave da API da JustTCG |
| `CORS_ORIGINS` | Origens liberadas, separadas por vírgula (padrão: `http://localhost:3000`) |
| `TRUST_PROXY` | Número de proxies na frente do app (`1` no Render). Deixe vazio em dev |

> [!IMPORTANT]
> Senhas com caracteres como `#`, `@` ou `/` precisam ser codificadas na URL (`#` → `%23`), senão o Prisma não consegue ler a `DATABASE_URL`.

### 2. Permissões do Supabase

Depois que as tabelas existirem, aplique grants, RLS e o bucket de avatares:

```bash
# na raiz do repositório
npx supabase login
npx supabase link --project-ref <ref-do-projeto>
npx supabase db push --include-all --remote
```

> [!NOTE]
> A ordem importa: as migrations do Supabase alteram tabelas criadas pelo Prisma. O script `npm run db:up` faz os dois passos, mas aplica a parte do Supabase na stack **local** (`npx supabase start`).

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev               # http://localhost:3000
```

| Variável | Descrição |
|---|---|
| `VITE_PROXY_URL` | URL do backend (padrão: `http://localhost:3001`) |
| `VITE_SUPABASE_URL` | URL do projeto Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Chave publishable |

> [!WARNING]
> Toda variável `VITE_` vai para o JavaScript do navegador. Nunca coloque nela chaves secretas, como a da JustTCG ou a `service_role` do Supabase.

## Scripts

| Onde | Comando | O que faz |
|---|---|---|
| `backend` | `npm run dev` | Servidor com recarga automática |
| `backend` | `npm start` | Servidor de produção |
| `backend` | `npm test` | Testes de integração (exige `.env.test` com banco **local**) |
| `backend` | `npm run db:migrate` | Cria uma nova migration do Prisma |
| `backend` | `npm run db:seed` | Popula o banco com dados de exemplo |
| `frontend` | `npm run dev` | Vite na porta 3000 |
| `frontend` | `npm run build` | Build de produção em `dist/` |
| `frontend` | `npm test` | Testes unitários e de componentes |
| `frontend` | `npm run check` | Lint e formatação com Biome |

## Deploy

O app em produção roda com custo zero:

| Parte | Serviço | Configuração |
|---|---|---|
| Frontend | [Vercel](https://vercel.com) | Root `frontend`, preset Vite. O [`vercel.json`](frontend/vercel.json) redireciona as rotas para o `index.html` |
| Backend | [Render](https://render.com) | Root `backend`, build `npm ci && npm run build`, start `npm start`, health check `/health` |
| Banco, auth e storage | [Supabase](https://supabase.com) | Plano Free |

Depois do primeiro deploy:

1. No Render, defina `CORS_ORIGINS` com o domínio de produção da Vercel, sem barra no final.
2. No Supabase, em **Authentication → URL Configuration**, coloque o mesmo domínio em **Site URL** e em **Redirect URLs** (`https://seu-dominio.vercel.app/**`).

> [!NOTE]
> No plano Free, o Render desliga o serviço após uns 15 minutos sem acesso, e a primeira requisição depois disso leva cerca de um minuto. Um monitor externo chamando `/health` a cada poucos minutos mantém o serviço acordado. O Supabase pausa projetos sem atividade no banco por uma semana, e o `/health` não consulta o banco, então o uso real do app é o que evita essa pausa.
