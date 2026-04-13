# Linkly — Complete Project Documentation

> **Purpose of this document:** A full technical tour of Linkly (a Zapier-clone visual workflow automation app). Every file is listed with its purpose, every integration explained, and every major flow visualized with flowcharts.

---

## Table of Contents

1. [High-Level Architecture](#1-high-level-architecture)
2. [The 5 Layers of Linkly](#2-the-5-layers-of-linkly)
3. [Database Schema (Prisma)](#3-database-schema-prisma)
4. [Authentication Layer](#4-authentication-layer)
5. [tRPC API Layer](#5-trpc-api-layer)
6. [Inngest Execution Engine](#6-inngest-execution-engine)
7. [The 9 Node Types (Triggers + Actions)](#7-the-9-node-types)
8. [UI Layer: Pages, Layouts, Components](#8-ui-layer)
9. [End-to-End Workflow Execution Flow](#9-end-to-end-workflow-execution-flow)
10. [Per-Integration Flowcharts](#10-per-integration-flowcharts)
11. [Complete File Index](#11-complete-file-index)

---

# 1. High-Level Architecture

Linkly is a **visual workflow automation app** — users build workflows by dragging nodes on a canvas, connecting them, and executing them. Each workflow has:

- **1 Trigger node** (Manual / Google Form / Stripe) — how the workflow starts
- **N Action nodes** (HTTP, AI providers, Discord, Slack) — what the workflow does
- **Connections (edges)** — data flows from node to node via a shared "context" object

```
┌─────────────────────────────────────────────────────────────────────┐
│                         LINKLY ARCHITECTURE                          │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  ┌──────────────┐        ┌──────────────┐        ┌──────────────┐  │
│  │   Browser    │        │  Next.js App │        │  PostgreSQL  │  │
│  │  (React 19)  │◄──────►│  (API Routes)│◄──────►│  (Prisma)    │  │
│  └──────┬───────┘        └──────┬───────┘        └──────────────┘  │
│         │                        │                                   │
│         │ tRPC                   │ Events                            │
│         │ WebSocket              ▼                                   │
│         │               ┌──────────────────┐                        │
│         └──────────────►│  Inngest Engine  │                        │
│                         │ (Workflow Runs)  │                        │
│                         └────────┬─────────┘                        │
│                                  │                                   │
│            ┌─────────────────────┼─────────────────────┐            │
│            ▼                     ▼                     ▼            │
│     ┌──────────────┐      ┌──────────────┐      ┌──────────────┐  │
│     │ Discord API  │      │ OpenAI/Claude│      │   HTTP APIs  │  │
│     │ Slack API    │      │ Gemini APIs  │      │  (any URL)   │  │
│     └──────────────┘      └──────────────┘      └──────────────┘  │
│                                                                       │
└─────────────────────────────────────────────────────────────────────┘
```

**Core Technologies:**
- **Next.js 15.5.4** + **React 19** + **TypeScript** — frontend + API routes
- **tRPC 11** — type-safe API between frontend and backend
- **Prisma 6** + **PostgreSQL** — database ORM and storage
- **Inngest 3.44** + **@inngest/realtime** — workflow execution engine with live status streaming
- **@xyflow/react** — visual node-based editor
- **Better Auth** — email/password + GitHub/Google OAuth
- **AI SDK** (`ai` + `@ai-sdk/*`) — unified LLM interface
- **Handlebars** — template substitution in node configs
- **Cryptr** — encryption for stored API keys
- **ky** — lightweight HTTP client (used by action nodes)
- **Jotai** — editor state management (React Flow instance atom)
- **nuqs** — URL query string state (pagination, search)

---

# 2. The 5 Layers of Linkly

```
┌─────────────────────────────────────────────────────────────┐
│  LAYER 5: UI / Pages (src/app/*, src/features/*/components) │
│  - Dashboard pages, Workflow editor, Auth forms              │
├─────────────────────────────────────────────────────────────┤
│  LAYER 4: tRPC Routers (src/features/*/server/routers.ts)   │
│  - Type-safe API endpoints                                   │
├─────────────────────────────────────────────────────────────┤
│  LAYER 3: Inngest Engine (src/inngest/*)                    │
│  - Background workflow execution                             │
│  - 9 executors (1 per node type)                             │
├─────────────────────────────────────────────────────────────┤
│  LAYER 2: Auth + Encryption (src/lib/*)                     │
│  - Session management, credential encryption                 │
├─────────────────────────────────────────────────────────────┤
│  LAYER 1: Database (prisma/schema.prisma)                   │
│  - PostgreSQL via Prisma                                     │
└─────────────────────────────────────────────────────────────┘
```

---

# 3. Database Schema (Prisma)

**File:** `prisma/schema.prisma`

## Entity Relationship Diagram

```
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│     User     │──────►│   Session    │       │    Account   │
│  id, email   │       │ token, exp   │       │  provider    │
│  name, ...   │◄──────│              │       │  tokens      │
└──────┬───────┘       └──────────────┘       └──────────────┘
       │                                                ▲
       │ 1:many                                         │
       │                                        belongs to User
       ▼
┌─────────────────┐         ┌──────────────────┐
│    Workflow     │────────►│      Node        │
│  id, name       │ 1:many  │  type (enum)     │
│  userId         │         │  position (JSON) │
└────────┬────────┘         │  data (JSON)     │
         │                  │  credentialId?   │◄────┐
         │ 1:many           └────────┬─────────┘     │
         │                           │               │
         ▼                           │ both point    │
┌─────────────────┐                  │ to Node.id    │
│   Connection    │─────from/to─────┘               │
│  fromNodeId     │                                  │
│  toNodeId       │                                  │
│  fromOutput     │                                  │
│  toInput        │                                  │
└─────────────────┘                                  │
                                                     │
┌─────────────────┐        ┌──────────────────┐     │
│   Execution     │        │    Credential    │─────┘
│  status (enum)  │        │  type (enum)     │
│  output (JSON)  │        │  value (encrypted)
│  inngestEventId │        │  userId          │
└─────────────────┘        └──────────────────┘
```

## All Tables

| Model | Purpose | Key Fields |
|-------|---------|------------|
| **User** | Registered users | `id`, `email` (unique), `name`, `emailVerified` |
| **Session** | Login sessions | `token`, `expiresAt`, `userId` |
| **Account** | OAuth linked accounts | `providerId`, `accessToken`, `refreshToken` |
| **Verification** | Email verification tokens | `identifier`, `value`, `expiresAt` |
| **Credential** | Encrypted API keys | `type` (enum), `value` (encrypted), `userId` |
| **Workflow** | User-created workflows | `id` (cuid), `name`, `userId` |
| **Node** | Nodes in a workflow | `type` (enum), `position` (JSON), `data` (JSON) |
| **Connection** | Edges between nodes | `fromNodeId`, `toNodeId`, `fromOutput`, `toInput` |
| **Execution** | Workflow run history | `status`, `output`, `error`, `inngestEventId` (unique) |

## All Enums

- **`NodeType`**: `INITIAL` · `MANUAL_TRIGGER` · `HTTP_REQUEST` · `GOOGLE_FORM_TRIGGER` · `STRIPE_TRIGGER` · `ANTHROPIC` · `GEMINI` · `OPENAI` · `DISCORD` · `SLACK`
- **`CredentialType`**: `OPENAI` · `ANTHROPIC` · `GEMINI`
- **`ExecutionStatus`**: `RUNNING` · `SUCCESS` · `FAILED`

---

# 4. Authentication Layer

**Library:** Better Auth (with Prisma adapter)

## Files

| File | Purpose |
|------|---------|
| `src/lib/auth.ts` | Better Auth config — email/password + GitHub + Google OAuth |
| `src/lib/auth-client.ts` | Browser-side auth client (calls `/api/auth/*`) |
| `src/lib/auth-utils.ts` | `requireAuth()` + `requireUnauth()` helpers for pages |
| `src/app/api/auth/[...all]/route.ts` | Catch-all route handler delegating to Better Auth |
| `src/app/(auth)/layout.tsx` | Auth pages layout |
| `src/app/(auth)/login/page.tsx` | Login page (uses `requireUnauth`) |
| `src/app/(auth)/signup/page.tsx` | Signup page (uses `requireUnauth`) |
| `src/features/auth/components/auth-layout.tsx` | Branded auth card layout |
| `src/features/auth/components/login-form.tsx` | Login form (email/password + OAuth buttons) |
| `src/features/auth/components/register-form.tsx` | Signup form (email/password + OAuth buttons) |

## Auth Flow

```
┌──────────────┐                                     ┌──────────────┐
│   Browser    │                                     │  PostgreSQL  │
│  LoginForm   │                                     │              │
└──────┬───────┘                                     └──────▲───────┘
       │                                                    │
       │ 1. User enters email/password                      │
       │    or clicks "Sign in with GitHub"                 │
       ▼                                                    │
┌───────────────┐                                           │
│  authClient   │                                           │
│  signIn.email │                                           │
│  signIn.social│                                           │
└──────┬────────┘                                           │
       │                                                    │
       │ 2. POST /api/auth/[...all]                         │
       ▼                                                    │
┌───────────────────────┐    3. Better Auth validates       │
│  /api/auth/[...all]   │───────► creates Session           │
│  (Better Auth handler)│       stores via Prisma ──────────┘
└──────┬────────────────┘
       │
       │ 4. Sets session cookie
       ▼
┌──────────────┐
│   Browser    │
│ ▶ redirects  │
│   to /       │
│ ▶ then /ws   │
└──────────────┘
```

**Key point:** Every page uses `requireAuth()` (redirects to `/login` if not logged in) or `requireUnauth()` (redirects to `/` if logged in).

---

# 5. tRPC API Layer

**Purpose:** Type-safe communication between browser and server.

## Files

| File | Purpose |
|------|---------|
| `src/trpc/init.ts` | tRPC init: `baseProcedure`, `protectedProcedure`, `premiumProcedure` |
| `src/trpc/client.tsx` | Client-side tRPC + React Query integration |
| `src/trpc/server.tsx` | Server-side: `prefetch()`, `HydrateClient`, `caller` |
| `src/trpc/query-client.ts` | React Query `makeQueryClient()` factory |
| `src/trpc/routers/_app.ts` | Root router combining `workflows`, `credentials`, `executions` |
| `src/app/api/trpc/[trpc]/route.ts` | Next.js API route exposing the router |

## Procedure Types

```
baseProcedure
  │
  │ + auth middleware (must have session)
  ▼
protectedProcedure  ← Most endpoints
  │
  │ + subscription check (currently NO-OP — aliased to protectedProcedure)
  ▼
premiumProcedure    ← Workflow + Credential CRUD
```

## All tRPC Endpoints

### `workflows` router — `src/features/workflows/server/routers.ts`

| Endpoint | Access | Purpose |
|----------|--------|---------|
| `execute` | protected | Triggers Inngest `workflows/execute.workflow` event |
| `create` | premium | Creates a new workflow with random slug name + one INITIAL node |
| `remove` | protected | Deletes workflow by ID |
| `update` | protected | Saves nodes + edges (transaction: delete old, create new) |
| `updateName` | protected | Renames a workflow |
| `getOne` | protected | Returns workflow with nodes + edges (react-flow format) |
| `getMany` | protected | Paginated search by name |

### `credentials` router — `src/features/credentials/server/routers.ts`

| Endpoint | Access | Purpose |
|----------|--------|---------|
| `create` | premium | Creates credential (encrypts value via `encrypt()`) |
| `remove` | protected | Deletes credential |
| `update` | protected | Updates name/type/encrypted value |
| `getOne` | protected | Single credential |
| `getMany` | protected | Paginated search by name |
| `getByType` | protected | Filter by `CredentialType` (used in AI node dropdowns) |

### `executions` router — `src/features/executions/server/routers.ts`

| Endpoint | Access | Purpose |
|----------|--------|---------|
| `getOne` | protected | Single execution + workflow name |
| `getMany` | protected | Paginated execution history ordered by `startedAt desc` |

## Request Flow

```
Browser Component
    │
    │ useSuspenseQuery(trpc.workflows.getMany.queryOptions({...}))
    ▼
TRPCProvider (src/trpc/client.tsx)
    │
    │ httpBatchStreamLink → /api/trpc/[trpc]
    ▼
fetchRequestHandler (Next.js API route)
    │
    │ appRouter → workflowsRouter → getMany procedure
    ▼
protectedProcedure middleware (checks session via headers)
    │
    ▼
Handler uses Prisma → returns typed data
    │
    ▼
Superjson serialized → browser → React Query cache
```

---

# 6. Inngest Execution Engine

**The heart of Linkly.** When a user clicks "Execute Workflow", it doesn't run in the web request — it's dispatched to Inngest, which runs it as a durable background function.

## Core Files

| File | Purpose |
|------|---------|
| `src/inngest/client.ts` | Inngest client with `realtimeMiddleware()` — id: `"linkly"` |
| `src/inngest/functions.ts` | `executeWorkflow` — the main orchestrator function |
| `src/inngest/utils.ts` | `topologicalSort()` + `sendWorkflowExecution()` |
| `src/inngest/safe-publish.ts` | Wrapper around `publish()` that never throws (fixes local dev crash) |
| `src/app/api/inngest/route.ts` | HTTP endpoint Inngest polls/calls |

## Channel Files (9 — one per node type)

Every node type has a realtime channel for streaming live status (loading → success/error) to the UI:

- `src/inngest/channels/manual-trigger.ts` → channel: `manual-trigger-execution`
- `src/inngest/channels/google-form-trigger.ts` → channel: `google-form-trigger-execution`
- `src/inngest/channels/stripe-trigger.ts` → channel: `stripe-trigger-execution`
- `src/inngest/channels/http-request.ts` → channel: `http-request-execution`
- `src/inngest/channels/anthropic.ts` → channel: `anthropic-execution`
- `src/inngest/channels/openai.ts` → channel: `openai-execution`
- `src/inngest/channels/gemini.ts` → channel: `gemini-execution`
- `src/inngest/channels/discord.ts` → channel: `discord-execution`
- `src/inngest/channels/slack.ts` → channel: `slack-execution`

All use the same topic structure:
```ts
topic("status").type<{
  nodeId: string;
  status: "loading" | "success" | "error";
}>();
```

## Executor Registry

**File:** `src/features/executions/lib/executor-registry.ts`

Maps `NodeType` enum → executor function:

```
NodeType.INITIAL              → manualTriggerExecutor
NodeType.MANUAL_TRIGGER       → manualTriggerExecutor
NodeType.GOOGLE_FORM_TRIGGER  → googleFormTriggerExecutor
NodeType.STRIPE_TRIGGER       → stripeTriggerExecutor
NodeType.HTTP_REQUEST         → httpRequestExecutor
NodeType.ANTHROPIC            → anthropicExecutor
NodeType.OPENAI               → openAiExecutor
NodeType.GEMINI               → geminiExecutor
NodeType.DISCORD              → discordExecutor
NodeType.SLACK                → slackExecutor
```

## `NodeExecutor` Contract

**File:** `src/features/executions/types.ts`

```ts
type NodeExecutor<TData> = (params: {
  data: TData;                 // Node's stored configuration
  nodeId: string;              // For publishing status
  userId: string;              // For looking up credentials
  context: WorkflowContext;    // Accumulated data from previous nodes
  step: StepTools;             // Inngest step.run, step.ai.wrap, etc.
  publish: Realtime.PublishFn; // For live status updates
}) => Promise<WorkflowContext>; // Returns updated context
```

## The `executeWorkflow` Function

```
┌───────────────────────────────────────────────────────────────┐
│                   executeWorkflow (Inngest)                    │
│          Triggered by: "workflows/execute.workflow"            │
├───────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. step.run("create-execution")                               │
│     └─ Insert Execution row (status: RUNNING)                  │
│                                                                 │
│  2. step.run("prepare-workflow")                               │
│     ├─ Load workflow + nodes + connections                     │
│     └─ topologicalSort() → ordered array of nodes              │
│                                                                 │
│  3. step.run("find-user-id")                                   │
│     └─ workflow.userId                                          │
│                                                                 │
│  4. Initialize context = event.data.initialData || {}          │
│     (webhook payload for triggers, or {} for manual)           │
│                                                                 │
│  5. FOR EACH node in sorted order:                             │
│     ├─ executor = getExecutor(node.type)                       │
│     ├─ context = await executor({                              │
│     │     data, nodeId, userId, context, step, publish         │
│     │   })                                                      │
│     └─ (each executor publishes loading → success/error)       │
│                                                                 │
│  6. step.run("update-execution")                               │
│     └─ Update Execution row (status: SUCCESS, output: context) │
│                                                                 │
│  onFailure handler:                                             │
│     └─ Update Execution row (status: FAILED, error, stack)     │
│                                                                 │
└───────────────────────────────────────────────────────────────┘
```

## Context Threading

Each executor adds data to `context` under its configured `variableName`:

```
After Manual Trigger:
  context = {}

After Google Form trigger (via webhook):
  context = { googleForm: { formId, responses, respondentEmail, ... } }

After Gemini node (variableName: "myAi"):
  context = {
    googleForm: { ... },
    myAi: { text: "Generated response..." }
  }

After Discord node (variableName: "myDiscord", content: "{{myAi.text}}"):
  context = {
    googleForm: { ... },
    myAi: { text: "..." },
    myDiscord: { messageContent: "Generated response..." }
  }
```

Handlebars templates like `{{myAi.text}}` are compiled against this context.

---

# 7. The 9 Node Types

Each node type has **4 parts**:
1. **`executor.ts`** — server-side logic (runs inside Inngest)
2. **`channel.ts`** — realtime channel definition (in `src/inngest/channels/`)
3. **`dialog.tsx`** — configuration form shown in editor
4. **`node.tsx`** — visual representation in the React Flow canvas
5. **`actions.ts`** — server action fetching realtime subscription token

## 7.1 Triggers (3)

```
┌─────────────────────────────────────────────────────────────────────┐
│                          TRIGGER NODES                               │
│  Entry points for workflows — no inputs, only outputs                │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  [Manual Trigger]          [Google Form]           [Stripe]          │
│  - No config              - Shows webhook URL     - Shows webhook    │
│  - "Execute" button       - Copy Apps Script       - Setup Stripe    │
│  - Used for testing       - Adds context.googleForm - context.stripe│
│                                                                       │
└─────────────────────────────────────────────────────────────────────┘
```

### Manual Trigger
- **Folder:** `src/features/triggers/components/manual-trigger/`
- **Config:** none
- **On execute:** pass-through (`context` unchanged)
- **Flow:** User clicks "Execute workflow" button → `useExecuteWorkflow` mutation → `workflows.execute` tRPC → `sendWorkflowExecution()` → Inngest picks it up

### Google Form Trigger
- **Folder:** `src/features/triggers/components/google-form-trigger/`
- **Config:** none (but dialog shows generated Apps Script and webhook URL)
- **`utils.ts`:** `generateGoogleFormScript(webhookUrl)` returns Apps Script code the user pastes into Google Forms
- **Trigger path:** User submits form → Apps Script runs `onFormSubmit()` → POSTs to `/api/webhooks/google-form?workflowId=xxx`
- **Webhook route** (`src/app/api/webhooks/google-form/route.ts`):
  ```
  Receive JSON → Extract { formId, formTitle, responses, ... }
              → sendWorkflowExecution({ workflowId, initialData: { googleForm } })
  ```
- **Available variables in downstream nodes:** `{{googleForm.respondentEmail}}`, `{{googleForm.responses['Question Name']}}`, `{{json googleForm.responses}}`

### Stripe Trigger
- **Folder:** `src/features/triggers/components/stripe-trigger/`
- **Config:** none (dialog shows webhook URL to configure in Stripe dashboard)
- **Webhook route** (`src/app/api/webhooks/stripe/route.ts`):
  ```
  Receive Stripe event → Extract { eventId, eventType, livemode, raw }
                      → sendWorkflowExecution({ workflowId, initialData: { stripe } })
  ```
- **Available variables:** `{{stripe.eventType}}`, `{{stripe.amount}}`, `{{json stripe}}`

## 7.2 HTTP Request

- **Folder:** `src/features/executions/components/http-request/`
- **Config:** `variableName` · `method` (GET/POST/PUT/PATCH/DELETE) · `endpoint` (URL, Handlebars) · `body` (JSON, Handlebars, optional)
- **Executor:**
  ```
  1. Validate (endpoint, variableName, method required)
  2. Compile endpoint & body against context
  3. ky(endpoint, { method, body, headers })
  4. Parse response (JSON or text)
  5. Add to context:
     context[variableName] = {
       httpResponse: { status, statusText, data }
     }
  ```
- **Downstream reference:** `{{myHttp.httpResponse.data.fieldName}}`

## 7.3 AI Nodes (3: Anthropic / OpenAI / Gemini)

All 3 work identically — only differ in the SDK and model:

| Node | SDK | Model |
|------|-----|-------|
| Anthropic | `@ai-sdk/anthropic` | `claude-sonnet-4-5` |
| OpenAI | `@ai-sdk/openai` | `gpt-4` |
| Gemini | `@ai-sdk/google` | `gemini-2.0-flash` |

- **Config:** `variableName` · `credentialId` (select from matching `CredentialType`) · `systemPrompt` (optional, Handlebars) · `userPrompt` (Handlebars)
- **Executor:**
  ```
  1. Validate required fields
  2. Compile system/user prompts against context
  3. step.run("get-credential") → fetch + decrypt API key
  4. Create AI client with decrypted key
  5. step.ai.wrap("*-generate-text", generateText, { model, system, prompt })
  6. Add to context:
     context[variableName] = { text: "Generated response..." }
  ```
- **Downstream reference:** `{{myAi.text}}`

## 7.4 Discord

- **Folder:** `src/features/executions/components/discord/`
- **Config:** `variableName` · `webhookUrl` · `content` (Handlebars, max 2000 chars) · `username` (optional, Handlebars)
- **Executor:**
  ```
  1. Validate all required fields UPFRONT
  2. Compile content & username against context
  3. decode HTML entities (Handlebars auto-escapes them)
  4. step.run("discord-webhook"):
       ky.post(webhookUrl, { json: { content, username } })
  5. Add to context:
     context[variableName] = { messageContent: "..." }
  ```
- **Discord API format (verified):** `POST` with JSON body `{ content, username? }` — `content` field name is correct.

## 7.5 Slack

- **Folder:** `src/features/executions/components/slack/`
- **Config:** `variableName` · `webhookUrl` · `content` (Handlebars)
- **Executor:** Same pattern as Discord, BUT uses `{ text: content }` (Slack's required field name, NOT `content`).
- **Slack API format (verified):** Incoming Webhook expects `{ "text": "message" }`.

---

# 8. UI Layer

## 8.1 Routing Structure

```
src/app/
│
├── layout.tsx                       ← Root layout: Geist fonts, TRPCReactProvider,
│                                       NuqsAdapter, Jotai Provider, Toaster
│
├── (auth)/                          ← Auth group (no dashboard chrome)
│   ├── layout.tsx                      ← AuthLayout wrapper
│   ├── login/page.tsx                  ← /login
│   └── signup/page.tsx                 ← /signup
│
├── (dashboard)/                     ← Dashboard group
│   ├── layout.tsx                      ← Sidebar + SidebarInset
│   │
│   ├── (rest)/                      ← Pages WITH AppHeader
│   │   ├── layout.tsx                  ← Adds AppHeader
│   │   ├── workflows/page.tsx          ← /workflows (list)
│   │   ├── credentials/page.tsx        ← /credentials (list)
│   │   ├── credentials/new/page.tsx    ← /credentials/new
│   │   ├── credentials/[id]/page.tsx   ← /credentials/{id} (edit)
│   │   ├── executions/page.tsx         ← /executions (list)
│   │   └── executions/[id]/page.tsx    ← /executions/{id} (detail)
│   │
│   └── (editor)/                    ← Pages WITHOUT AppHeader (full canvas)
│       └── workflows/[id]/page.tsx     ← /workflows/{id} (visual editor)
│
└── api/
    ├── auth/[...all]/route.ts       ← Better Auth handler
    ├── trpc/[trpc]/route.ts         ← tRPC handler
    ├── inngest/route.ts             ← Inngest handler
    └── webhooks/
        ├── google-form/route.ts     ← Google Form submissions
        └── stripe/route.ts          ← Stripe events
```

## 8.2 Shared Components

| File | Purpose |
|------|---------|
| `src/components/app-sidebar.tsx` | Main nav: Workflows, Credentials, Executions + Logout |
| `src/components/app-header.tsx` | Top bar with sidebar toggle |
| `src/components/entity-components.tsx` | Reusable list-page building blocks (EntityHeader, EntityList, EntitySearch, EntityPagination, LoadingView, ErrorView, EmptyView, EntityItem) |
| `src/components/workflow-node.tsx` | Wrapper for every workflow node with Settings/Delete toolbar |
| `src/components/initial-node.tsx` | The "+" placeholder when workflow is empty |
| `src/components/node-selector.tsx` | Sheet modal listing all 9 node types to add |
| `src/components/upgrade-modal.tsx` | Shown on FORBIDDEN errors (currently no-op since no billing) |
| `src/components/react-flow/base-node.tsx` | Base card for nodes with status icons |
| `src/components/react-flow/base-handle.tsx` | Connection points on nodes |
| `src/components/react-flow/node-status-indicator.tsx` | Border/overlay for loading/success/error |
| `src/components/react-flow/placeholder-node.tsx` | Dashed placeholder node |
| `src/components/ui/*` | shadcn UI primitives (Button, Dialog, Form, Input, etc.) |

## 8.3 Feature Folders

Each feature follows the same structure:

```
src/features/<feature>/
├── server/
│   ├── routers.ts          ← tRPC procedures
│   ├── params-loader.ts    ← URL params parser (for server pages)
│   └── prefetch.ts         ← Server-side prefetch helpers
├── hooks/
│   ├── use-<feature>.ts           ← React Query hooks
│   └── use-<feature>-params.ts    ← URL state hook
├── components/
│   └── <feature>.tsx       ← List + detail components
└── params.ts               ← nuqs parser definitions
```

**Features:**
- `src/features/auth/` — login/register forms
- `src/features/workflows/` — workflow list + CRUD
- `src/features/credentials/` — credential list + CRUD
- `src/features/executions/` — execution list + detail + node components + executors
- `src/features/triggers/` — trigger node components + executors
- `src/features/editor/` — the visual workflow editor
- `src/features/subscriptions/` — subscription hooks (currently no-op)

## 8.4 Editor

**Folder:** `src/features/editor/`

| File | Purpose |
|------|---------|
| `store/atoms.ts` | Jotai atom holding `ReactFlowInstance` reference |
| `components/editor.tsx` | Main canvas: React Flow + Background + Controls + MiniMap + node panels |
| `components/editor-header.tsx` | Top bar: breadcrumb + inline-editable name + Save button |
| `components/add-node-button.tsx` | "+" button opening NodeSelector |
| `components/execute-workflow-button.tsx` | "Execute workflow" button (only shown when workflow has a Manual Trigger) |

---

# 9. End-to-End Workflow Execution Flow

## 9.1 Complete Lifecycle (Manual Trigger → Discord)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ PHASE 1: USER BUILDS WORKFLOW                                             │
└──────────────────────────────────────────────────────────────────────────┘
   │
   │  User → /workflows → "New workflow" button
   │  → trpc.workflows.create → redirects to /workflows/{id}
   │
   │  Editor loads: trpc.workflows.getOne (nodes + edges)
   │  User clicks "+" → NodeSelector → picks "Manual Trigger" → Discord
   │  User connects ManualTrigger → Discord
   │  User double-clicks Discord node → Dialog opens
   │  User fills: variableName="myDiscord", webhookUrl, content
   │  User clicks Save
   │  Editor state updated (nodes + edges)
   │  User clicks "Save" in header
   │  → trpc.workflows.update (nodes + edges saved to DB)
   │
   ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ PHASE 2: USER EXECUTES WORKFLOW                                           │
└──────────────────────────────────────────────────────────────────────────┘
   │
   │  User clicks "Execute workflow" button
   │  → useExecuteWorkflow hook
   │  → trpc.workflows.execute.mutate({ id: workflowId })
   │
   ▼
  workflows.execute (tRPC, protectedProcedure):
    1. Verify workflow ownership (prisma.workflow.findUniqueOrThrow)
    2. sendWorkflowExecution({ workflowId })
       → inngest.send({ name: "workflows/execute.workflow", data: {...} })
    3. Return workflow (UI shows success toast)
   │
   ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ PHASE 3: INNGEST PICKS UP EVENT                                           │
└──────────────────────────────────────────────────────────────────────────┘
   │
   │  Inngest dev server receives the event
   │  → POSTs to /api/inngest
   │  → serve() routes to executeWorkflow function
   │
   ▼
  executeWorkflow runs (see full flowchart in Section 6)
   │
   ▼
  Step-by-step:
   ├─ create-execution: Execution row (RUNNING)
   ├─ prepare-workflow: topologicalSort → [ManualTrigger, Discord]
   ├─ find-user-id: userId = "..."
   ├─ context = {}
   │
   ├─ Execute Manual Trigger:
   │   ├─ safePublish(loading) on manual-trigger-execution channel
   │   ├─ step.run("manual-trigger"): pass-through (context unchanged)
   │   └─ safePublish(success)
   │
   ├─ Execute Discord:
   │   ├─ safePublish(loading) on discord-execution channel
   │   ├─ Validate: variableName ✓, webhookUrl ✓, content ✓
   │   ├─ Compile content with Handlebars (no vars yet)
   │   ├─ step.run("discord-webhook"):
   │   │   └─ ky.post(webhookUrl, { json: { content, username? } })
   │   │       → Discord receives the message ✅
   │   ├─ context.myDiscord = { messageContent: "..." }
   │   └─ safePublish(success)
   │
   └─ update-execution: Execution row (SUCCESS, output: context)
   │
   ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ PHASE 4: UI SEES THE RESULT                                               │
└──────────────────────────────────────────────────────────────────────────┘
   │
   │  Meanwhile in the browser, each node is subscribed to its channel
   │  via useNodeStatus hook. When safePublish fires, the UI updates
   │  the node border: gray → spinning blue → green (or red on error)
   │
   │  User can also navigate to /executions to see history
   │  trpc.executions.getMany returns all runs
   │
   ▼
  Discord message appears in the channel ✅
```

## 9.2 Simplified Flow

```
[User clicks Execute]
        │
        ▼
[useExecuteWorkflow mutation]
        │
        ▼
[trpc.workflows.execute] ──────► [Inngest event dispatched]
                                          │
                                          ▼
                                 [executeWorkflow function]
                                          │
              ┌───────────────────────────┼───────────────────────────┐
              ▼                           ▼                           ▼
      [Topological sort]          [For each node run          [Update DB
      of workflow nodes]          its executor(context)]      status=SUCCESS]
                                          │
                                          ▼
                                 [Context grows with each
                                  node's output]
                                          │
                                          ▼
                                 [Discord/Slack API called,
                                  LLM responses generated,
                                  HTTP responses captured, etc.]
```

---

# 10. Per-Integration Flowcharts

## 10.1 Discord Integration

```
┌─────────────────────────────────────────────────────────────┐
│                      DISCORD FLOW                            │
└─────────────────────────────────────────────────────────────┘

  User configures Discord node in editor
    ├─ variableName: "myDiscord"
    ├─ webhookUrl: "https://discord.com/api/webhooks/..."
    ├─ content: "Hello {{googleForm.respondentEmail}}"
    └─ username: "My Bot" (optional)
                          │
                          ▼
                 Saved to Node.data in DB
                          │
                          ▼ (when workflow executes)
                          │
  ┌────────────────────────────────────────────────────────┐
  │         discordExecutor (src/features/executions/      │
  │                    components/discord/executor.ts)     │
  └────────────────────────────────────────────────────────┘
                          │
                          ▼
           ┌─────────────────────────────┐
           │ safePublish(loading)        │ ─────► UI: spinning border
           └─────────────────────────────┘
                          │
                          ▼
           ┌─────────────────────────────┐
           │ Validate:                    │
           │   - variableName required   │
           │   - webhookUrl required     │
           │   - content required        │
           └─────────────────────────────┘
                          │ all pass
                          ▼
           ┌─────────────────────────────┐
           │ Handlebars.compile(content) │
           │ + decode(html-entities)     │
           └─────────────────────────────┘
                          │
                          ▼
           ┌─────────────────────────────┐
           │ step.run("discord-webhook")│
           │ ky.post(webhookUrl, {       │
           │   json: {                   │
           │     content: <= 2000 chars, │
           │     username                │
           │   }                         │
           │ })                          │
           └─────────────────────────────┘
                          │
                ┌─────────┴─────────┐
                ▼                    ▼
         [Discord 200 OK]     [Discord error]
                │                    │
                ▼                    ▼
        Add to context:       throw error
        context.myDiscord     → caught by catch
        = {messageContent}    → safePublish(error)
                │                    │
                ▼                    ▼
        safePublish(success)   Workflow fails
                │              (Execution.FAILED)
                ▼
        UI: green border
        Message sent to
        Discord channel ✅
```

## 10.2 Google Form → AI → Discord Pipeline

```
┌──────────────────────────────────────────────────────────────────────┐
│                  GOOGLE FORM → AI → DISCORD PIPELINE                  │
└──────────────────────────────────────────────────────────────────────┘

  1. User submits Google Form
          │
          ▼
  2. Apps Script onFormSubmit() (pasted in Google Forms)
     → POST /api/webhooks/google-form?workflowId=xxx
        with JSON body { formId, responses, respondentEmail, ... }
          │
          ▼
  3. Next.js route handler receives:
     sendWorkflowExecution({
       workflowId,
       initialData: { googleForm: { ... } }
     })
          │
          ▼
  4. Inngest event: "workflows/execute.workflow"
          │
          ▼
  5. executeWorkflow starts, context = { googleForm: {...} }
          │
          ▼
  6. Execute nodes in topological order:
          │
      ┌───┴──────────────────────────┐
      ▼                               ▼
  [GoogleFormTrigger]           (passes context through
     executor                     unchanged)
      │
      ▼
  [Gemini node]
     ├─ userPrompt: "Summarize: {{json googleForm.responses}}"
     ├─ Handlebars compiles → "Summarize: { 'Name': 'John', ... }"
     ├─ step.run → fetch+decrypt Gemini API key
     ├─ step.ai.wrap → generateText({ model: gemini-2.0-flash, prompt })
     └─ context.mySummary = { text: "John submitted the form..." }
      │
      ▼
  [Discord node]
     ├─ content: "New submission: {{mySummary.text}}"
     ├─ Handlebars compiles → "New submission: John submitted the form..."
     ├─ ky.post(webhookUrl, { json: { content } })
     └─ context.myDiscord = { messageContent: "..." }
      │
      ▼
  7. update-execution: SUCCESS, output = full context

  ┌───────────────────────────────────────────────────┐
  │  DATA FLOW THROUGH CONTEXT:                        │
  │                                                     │
  │  {} → {googleForm:{...}}                           │
  │     → {googleForm:{...}, mySummary:{text:"..."}}   │
  │     → {googleForm, mySummary, myDiscord:{...}}     │
  └───────────────────────────────────────────────────┘
```

## 10.3 Realtime Status Flow (Live Node Border Animation)

```
┌──────────────────────────────────────────────────────────────────┐
│                 REALTIME STATUS (browser ↔ Inngest)               │
└──────────────────────────────────────────────────────────────────┘

  EDITOR SIDE (browser)                    SERVER SIDE (Inngest)
  ─────────────────────                    ──────────────────────

  DiscordNode mounts                        executeWorkflow runs
        │                                          │
        ▼                                          ▼
  useNodeStatus({                           discordExecutor begins
    nodeId: "abc123",                              │
    channel: "discord-execution",                  ▼
    topic: "status",                         safePublish(publish, 
    refreshToken: fetchDiscordRealtimeToken    discordChannel().status({
  })                                              nodeId: "abc123",
        │                                          status: "loading"
        ▼                                        })
  useInngestSubscription subscribes to       )
  Inngest realtime channel                         │
        │                                          │
        │       <──── WebSocket message ────       │
        ▼                                          │
  setStatus("loading")                             │
        │                                          ▼
        ▼                                    ky.post → Discord
  Node component re-renders                        │
  with blue spinning border                        │
                                                   ▼
                                             safePublish(publish,
                                               discordChannel().status({
                                                 nodeId: "abc123",
                                                 status: "success"
                                               })
                                             )
        │       <──── WebSocket message ────       │
        ▼                                          │
  setStatus("success")
        │
        ▼
  Node component re-renders
  with green border ✅
```

## 10.4 HTTP Request Node Flow

```
     [HTTP Request node configured]
      ├─ variableName: "weatherApi"
      ├─ method: GET
      ├─ endpoint: "https://api.weather.com/{{googleForm.city}}"
      └─ body: (ignored for GET)
              │
              ▼
      httpRequestExecutor
              │
              ▼
      Compile endpoint with Handlebars
      → "https://api.weather.com/Chicago"
              │
              ▼
      step.run("http-request"):
        ky(endpoint, { method: "GET" })
              │
              ▼
      Parse response:
        - If content-type application/json → response.json()
        - else → response.text()
              │
              ▼
      context.weatherApi = {
        httpResponse: {
          status: 200,
          statusText: "OK",
          data: { temperature: 72, ... }
        }
      }
              │
              ▼
      Downstream nodes can use:
      {{weatherApi.httpResponse.data.temperature}}
```

---

# 11. Complete File Index

Every file in the project, grouped by layer:

## Configuration & Root

| File | Purpose |
|------|---------|
| `package.json` | Dependencies + scripts (`dev`, `build`, `inngest:dev`, `dev:all`) |
| `next.config.ts` | Redirect `/` → `/workflows` |
| `tsconfig.json` | TypeScript config (path alias `@/*`) |
| `biome.json` | Linter/formatter config |
| `components.json` | shadcn UI config |
| `postcss.config.mjs` | PostCSS (Tailwind) |
| `mprocs.yaml` | Multi-process runner (Next.js + Inngest + ngrok) |
| `.env.example` | Template for env vars |
| `prisma/schema.prisma` | Database schema |
| `prisma/migrations/` | Generated Prisma migrations |

## Generated (don't edit)

| File | Purpose |
|------|---------|
| `src/generated/prisma/` | Prisma client (regenerated by `prisma generate`) |

## Layer 1: Database + Core Libs

| File | Purpose |
|------|---------|
| `src/lib/db.ts` | Prisma singleton client |
| `src/lib/encryption.ts` | `encrypt()` / `decrypt()` via Cryptr (lazy init) |
| `src/lib/utils.ts` | `cn()` — classname merger |
| `src/config/constants.ts` | Pagination constants |
| `src/config/node-components.ts` | `nodeComponents` map (NodeType → React component) |

## Layer 2: Authentication

| File | Purpose |
|------|---------|
| `src/lib/auth.ts` | Better Auth config |
| `src/lib/auth-client.ts` | Browser auth client |
| `src/lib/auth-utils.ts` | `requireAuth()` / `requireUnauth()` |
| `src/app/api/auth/[...all]/route.ts` | Auth API route |
| `src/app/(auth)/layout.tsx` | Auth pages layout |
| `src/app/(auth)/login/page.tsx` | Login page |
| `src/app/(auth)/signup/page.tsx` | Signup page |
| `src/features/auth/components/auth-layout.tsx` | Branded card wrapper |
| `src/features/auth/components/login-form.tsx` | Login form |
| `src/features/auth/components/register-form.tsx` | Register form |

## Layer 3: tRPC

| File | Purpose |
|------|---------|
| `src/trpc/init.ts` | Procedures + context |
| `src/trpc/client.tsx` | Browser tRPC + React Query |
| `src/trpc/server.tsx` | Server tRPC + HydrateClient + prefetch |
| `src/trpc/query-client.ts` | React Query factory |
| `src/trpc/routers/_app.ts` | Root router |
| `src/app/api/trpc/[trpc]/route.ts` | tRPC API route |

## Layer 4: Inngest Engine

| File | Purpose |
|------|---------|
| `src/inngest/client.ts` | Inngest client (id: "linkly") + realtime middleware |
| `src/inngest/functions.ts` | `executeWorkflow` function |
| `src/inngest/utils.ts` | `topologicalSort` + `sendWorkflowExecution` |
| `src/inngest/safe-publish.ts` | `safePublish()` wrapper |
| `src/app/api/inngest/route.ts` | Inngest HTTP handler |
| `src/inngest/channels/anthropic.ts` | Anthropic realtime channel |
| `src/inngest/channels/openai.ts` | OpenAI realtime channel |
| `src/inngest/channels/gemini.ts` | Gemini realtime channel |
| `src/inngest/channels/discord.ts` | Discord realtime channel |
| `src/inngest/channels/slack.ts` | Slack realtime channel |
| `src/inngest/channels/http-request.ts` | HTTP Request realtime channel |
| `src/inngest/channels/manual-trigger.ts` | Manual Trigger realtime channel |
| `src/inngest/channels/google-form-trigger.ts` | Google Form realtime channel |
| `src/inngest/channels/stripe-trigger.ts` | Stripe realtime channel |
| `src/features/executions/lib/executor-registry.ts` | NodeType → Executor map |
| `src/features/executions/types.ts` | `NodeExecutor` type |

## Layer 4b: Executors (9)

| File | Purpose |
|------|---------|
| `src/features/executions/components/discord/executor.ts` | Discord webhook POST |
| `src/features/executions/components/slack/executor.ts` | Slack webhook POST |
| `src/features/executions/components/http-request/executor.ts` | HTTP request |
| `src/features/executions/components/anthropic/executor.ts` | Claude LLM call |
| `src/features/executions/components/openai/executor.ts` | GPT-4 LLM call |
| `src/features/executions/components/gemini/executor.ts` | Gemini LLM call |
| `src/features/triggers/components/manual-trigger/executor.ts` | Pass-through |
| `src/features/triggers/components/google-form-trigger/executor.ts` | Pass-through |
| `src/features/triggers/components/stripe-trigger/executor.ts` | Pass-through |

## Layer 4c: Webhook Routes

| File | Purpose |
|------|---------|
| `src/app/api/webhooks/google-form/route.ts` | Receives Google Form submissions → triggers workflow |
| `src/app/api/webhooks/stripe/route.ts` | Receives Stripe events → triggers workflow |

## Layer 5a: Dashboard Pages & Layouts

| File | Purpose |
|------|---------|
| `src/app/layout.tsx` | Root layout (fonts, providers) |
| `src/app/globals.css` | Tailwind + CSS variables |
| `src/app/(dashboard)/layout.tsx` | Sidebar + SidebarInset |
| `src/app/(dashboard)/(rest)/layout.tsx` | AppHeader wrapper |
| `src/app/(dashboard)/(rest)/workflows/page.tsx` | Workflows list page |
| `src/app/(dashboard)/(rest)/credentials/page.tsx` | Credentials list page |
| `src/app/(dashboard)/(rest)/credentials/new/page.tsx` | New credential form |
| `src/app/(dashboard)/(rest)/credentials/[credentialId]/page.tsx` | Edit credential |
| `src/app/(dashboard)/(rest)/executions/page.tsx` | Executions list |
| `src/app/(dashboard)/(rest)/executions/[executionId]/page.tsx` | Execution detail |
| `src/app/(dashboard)/(editor)/workflows/[workflowId]/page.tsx` | Workflow editor |

## Layer 5b: Shared Components

| File | Purpose |
|------|---------|
| `src/components/app-sidebar.tsx` | Left sidebar nav + sign out |
| `src/components/app-header.tsx` | Top header with sidebar trigger |
| `src/components/entity-components.tsx` | List page building blocks |
| `src/components/workflow-node.tsx` | Node wrapper with settings/delete |
| `src/components/initial-node.tsx` | "+" placeholder node |
| `src/components/node-selector.tsx` | Modal for picking node type |
| `src/components/upgrade-modal.tsx` | Upgrade dialog (currently no-op) |
| `src/components/react-flow/base-node.tsx` | Base node card |
| `src/components/react-flow/base-handle.tsx` | Connection points |
| `src/components/react-flow/node-status-indicator.tsx` | Loading/success/error border |
| `src/components/react-flow/placeholder-node.tsx` | Dashed placeholder |
| `src/components/ui/*` | ~50 shadcn UI primitives |

## Layer 5c: Feature Modules

### Workflows
- `src/features/workflows/server/routers.ts` — tRPC procedures (CRUD + execute)
- `src/features/workflows/server/params-loader.ts` — URL params loader
- `src/features/workflows/server/prefetch.ts` — Server prefetch helpers
- `src/features/workflows/hooks/use-workflows.ts` — React Query hooks
- `src/features/workflows/hooks/use-workflows-params.ts` — URL state hook
- `src/features/workflows/components/workflows.tsx` — List UI
- `src/features/workflows/params.ts` — nuqs param definitions

### Credentials
- `src/features/credentials/server/routers.ts` — tRPC procedures
- `src/features/credentials/server/params-loader.ts`
- `src/features/credentials/server/prefetch.ts`
- `src/features/credentials/hooks/use-credentials.ts`
- `src/features/credentials/hooks/use-credentials-params.ts`
- `src/features/credentials/components/credentials.tsx` — List UI
- `src/features/credentials/components/credential.tsx` — Form (create/edit)
- `src/features/credentials/params.ts`

### Executions
- `src/features/executions/server/routers.ts` — tRPC procedures (`getOne`, `getMany`)
- `src/features/executions/server/params-loader.ts`
- `src/features/executions/server/prefetch.ts`
- `src/features/executions/hooks/use-executions.ts`
- `src/features/executions/hooks/use-executions-params.ts`
- `src/features/executions/hooks/use-node-status.ts` — Realtime status subscription
- `src/features/executions/components/executions.tsx` — Execution list
- `src/features/executions/components/execution.tsx` — Execution detail view
- `src/features/executions/components/base-execution-node.tsx` — Base for all action nodes
- `src/features/executions/params.ts`

### Per-node components (executors + UI)
Each folder has `node.tsx`, `dialog.tsx`, `actions.ts`, `executor.ts`:
- `src/features/executions/components/discord/*`
- `src/features/executions/components/slack/*`
- `src/features/executions/components/http-request/*`
- `src/features/executions/components/anthropic/*`
- `src/features/executions/components/openai/*`
- `src/features/executions/components/gemini/*`

### Triggers (node + dialog + actions + executor, plus utils for google-form)
- `src/features/triggers/components/base-trigger-node.tsx`
- `src/features/triggers/components/manual-trigger/*`
- `src/features/triggers/components/google-form-trigger/*` (includes `utils.ts` for Apps Script generation)
- `src/features/triggers/components/stripe-trigger/*`

### Editor
- `src/features/editor/store/atoms.ts` — Jotai atom for ReactFlowInstance
- `src/features/editor/components/editor.tsx` — React Flow canvas
- `src/features/editor/components/editor-header.tsx` — Header with save/rename
- `src/features/editor/components/add-node-button.tsx`
- `src/features/editor/components/execute-workflow-button.tsx`

### Subscriptions (stub)
- `src/features/subscriptions/hooks/use-subscription.ts` — Returns always-active (no billing)

## Layer 5d: Hooks

| File | Purpose |
|------|---------|
| `src/hooks/use-entity-search.tsx` | Debounced search for list pages |
| `src/hooks/use-upgrade-modal.tsx` | Opens upgrade modal on FORBIDDEN errors |
| `src/hooks/use-mobile.ts` | Mobile breakpoint hook |

## Static Assets

| Path | Purpose |
|------|---------|
| `public/logos/logo.svg` | Linkly logo |
| `public/logos/github.svg`, `google.svg` | OAuth provider logos |
| `public/logos/anthropic.svg`, `openai.svg`, `gemini.svg` | AI provider icons |
| `public/logos/discord.svg`, `slack.svg`, `googleform.svg`, `stripe.svg` | Integration icons |

---

# Quick Reference: How To Add a New Node Type

If in the future you want to add a new integration (say, Telegram), here's the pattern:

1. **Schema:** Add `TELEGRAM` to `NodeType` enum in `prisma/schema.prisma` → run migration
2. **Channel:** Create `src/inngest/channels/telegram.ts` following existing pattern
3. **Executor:** Create `src/features/executions/components/telegram/executor.ts`
4. **Register executor:** Add mapping in `src/features/executions/lib/executor-registry.ts`
5. **Register channel:** Add to `channels: [...]` array in `src/inngest/functions.ts`
6. **Dialog:** Create `src/features/executions/components/telegram/dialog.tsx`
7. **Node UI:** Create `src/features/executions/components/telegram/node.tsx`
8. **Token action:** Create `src/features/executions/components/telegram/actions.ts`
9. **Register node component:** Add to `nodeComponents` in `src/config/node-components.ts`
10. **Register in NodeSelector:** Add entry in `src/components/node-selector.tsx`
11. **Add icon:** Drop SVG in `public/logos/telegram.svg`

---

# Summary

Linkly is a **well-architected, modular Zapier clone** with clear separation of concerns:

- **PostgreSQL + Prisma** for persistence
- **Better Auth** for identity
- **tRPC** for type-safe APIs
- **Inngest** for durable workflow execution with realtime UI updates
- **React Flow** for the visual builder
- **9 node types** (3 triggers + HTTP + 3 AI + 2 messaging) — each with a uniform `executor.ts` / `dialog.tsx` / `node.tsx` / `actions.ts` structure
- **Context threading with Handlebars** makes nodes composable

The design pattern "one folder per node type with 4 files" means adding new integrations is mechanical and safe.
