---
title: "We are bad at showing what we have"
description: "An honest checklist of what the Cratis platform covers today: Chronicle, Arc, identity, compliance, rehearsals, modelling, testing, operations, AI and more."
date: 2026-12-16
authors: einar
excerpt: "We build a lot and show very little of it. This is the whole surface in one place, grouped by area: what you can use today, what is in preview, and where to read more."
tags:
  - ecosystem
  - chronicle
  - arc
  - ai
---

Let's face it: we are bad at showing what we have.

We spend our days building. Something lands, the docs get a page, maybe a blog post goes deep on one mechanism, and we move on to the next thing. What we almost never do is step back and show the whole surface. So when someone asks what Cratis actually covers, they usually see a fraction of it, and that's on us, not on them.

This post is the step back. It's a checklist, grouped by area, and it's long on purpose.

- ✅ means it's released and you can use it today.
- 🧪 means you can try it, but it's a preview: the surface is smaller, the API can still move, or it isn't on the usual package registry yet.

Where a page on [cratis.io](https://www.cratis.io) covers an item, the item links there.

## Event sourcing: Chronicle

- ✅ **An event store you can trust with history.** [Chronicle](https://www.cratis.io/chronicle/) appends one event or many, keeps an immutable log with explicit revision and redaction, and reads it in pages filtered by tag, event source type or stream type.
- ✅ **Your database, not ours.** Chronicle stores events on [MongoDB, PostgreSQL, SQL Server or SQLite](https://www.cratis.io/chronicle/hosting/configuration/storage/), with an in-memory provider for tests. MongoDB is the default, and SQLite is for a single node.
- ✅ **A kernel you run as a container.** It's built on Orleans, talks gRPC with TLS, and ships as the `cratis/chronicle` Docker image.
- ✅ **[Projections](https://www.cratis.io/chronicle/projections/).** Declarative, with from, join, children, auto-map, counters and graph projections, or model-bound with attributes on the read model.
- ✅ **[Reducers](https://www.cratis.io/chronicle/reducers/).** For when a read model reads better as code, active or passive.
- ✅ **[Reactors](https://www.cratis.io/chronicle/reactors/).** Side effects with batches, once-only handlers, replay notifications, start-at-tail and a stable [delivery identity](https://www.cratis.io/chronicle/reactors/delivery-identity/).
- ✅ **[Constraints](https://www.cratis.io/chronicle/constraints/) checked at append time.** Unique values, unique event types and closed streams, declared or model-bound, with the constraint index repairable from the log.
- ✅ **[Dynamic consistency boundary](https://www.cratis.io/chronicle/dynamic-consistency-boundary/).** Decision reads let a decision guard exactly the events it depends on.
- ✅ **Closing streams.** Scoped closing, with inspect and repair.
- ✅ **Failures you can work with.** Observers process each partition in order, and a failed partition can be recovered or quarantined instead of silently stopping everything.
- ✅ **Durable [jobs](https://www.cratis.io/chronicle/jobs/).** Steps and progress, stop, resume and delete, with throttling you configure.
- ✅ **Replay.** Replay a reactor or a single partition, with hooks for projections and reducers.
- ✅ **Getting events in and out.** [Webhooks](https://www.cratis.io/chronicle/webhooks/), [event store subscriptions](https://www.cratis.io/chronicle/subscriptions/), scheduled appends, bulk import and event seeding.
- ✅ **A secured kernel.** Authorization and bearer tokens on the kernel itself.
- ✅ **Neo4j as a read-model sink.** For when the read side is a graph.

## Clients in seven languages

Chronicle's [clients](https://www.cratis.io/chronicle-clients/) talk to the same kernel, but they aren't equally mature, so here is where each one stands.

- ✅ **C# and .NET.** The most complete client, with ASP.NET Core, Aspire and xUnit integration and a Roslyn analyzer package.
- ✅ **Kotlin and Java.** One JVM client with coroutines, a blocking Java facade and a Spring Boot starter, on Maven Central.
- ✅ **TypeScript.** Decorators for event types, reactors, reducers, projections and constraints, plus transactions, jobs, webhooks, rehearsals and branches, PII and OpenTelemetry, on npm.
- ✅ **Elixir.** On Hex, with reactors, reducers, projections, graphs, constraints, decision reads, imports, jobs, webhooks, a testing kernel and OpenTelemetry.
- 🧪 **Go.** Typed events, single and batch appends, reactors, reducers and projections. Some features are restricted and it targets one specific kernel version, so treat it as an early preview.
- 🧪 **Python.** An async client with appends, reducers, projections, reactors, rehearsals and branches. It isn't on PyPI yet, you install it from Git, and compliance, jobs, webhooks and OpenTelemetry aren't there yet.

## CQRS: Arc

- ✅ **Commands.** [Arc](https://www.cratis.io/arc/) commands are model-bound or controller-based, with pipelines, filters and typed results. Command operations keep the decision apart from inline side effects.
- ✅ **Queries, including live ones.** Paging and sorting, and observable queries that push changes over WebSocket or Server-Sent Events.
- ✅ **Validation all the way to the browser.** Data annotations, FluentValidation and concept validators, with rules carried to the client and an optional server preflight from React forms.
- ✅ **Authorization.** Roles, verified callers, workload callers, signed forwarded identity and on-behalf-of.
- ✅ **Multi-tenancy.** The tenant comes from a header, query, claim, subdomain or a fixed value, and maps to a database or a namespace.
- ✅ **[Generated TypeScript proxies](https://www.cratis.io/arc/backend/csharp/proxy-generation/).** Generated at build time, with the validation metadata included.
- ✅ **With or without event sourcing.** Arc integrates with Chronicle for events, projections, reducers, aggregates, reactors, concurrency and compliance, and it also works with MongoDB, EF Core or Neo4j without it.
- ✅ **MCP, OpenAPI and introspection.** Commands and queries you explicitly declare can be served as MCP tools.
- ✅ **Personal access tokens.** With a Chronicle-backed variant.
- ✅ **[Arc for Kotlin and Java](https://www.cratis.io/arc/backend/kotlin/).** Spring Boot hosting with live queries over SSE or WebSocket, validation, tenancy, generated TypeScript proxies, JPA and MongoDB read models, OpenAPI, Micrometer and a Gradle plugin. It doesn't claim full parity with .NET.
- ✅ **[Arc for TypeScript](https://www.cratis.io/arc/backend/typescript/getting-started/).** Commands and queries on Node with Express, Fastify or Hono, MongoDB or Drizzle, Chronicle integration and its own testing package. It's stable, with bounded parity with .NET.
- 🧪 **Arc for Elixir.** Commands, queries and live queries with Phoenix and LiveView, tenancy and identity. A source preview, not parity with .NET.
- 🧪 **Arc for Go.** Typed commands, queries and live queries over HTTP, with authorization, validation and availability. Experimental.

## Frontend: Arc React and Components

- ✅ **React bindings.** `@cratis/arc.react` has hooks for commands and queries, forms, dialogs, identity and messaging, plus an MVVM package and a Vite plugin.
- ✅ **[Components](https://www.cratis.io/components/).** `CommandForm` and `CommandDialog` with typed fields and multi-step flows, and query-backed tables, lists, filters and detail views.
- ✅ **Structured editors.** JSON, JSON Schema, canvas, pivot and chat.
- ✅ **Your design system.** Adapters for MUI, PrimeReact and Designsystemet, an ESLint plugin and localization packs.

## Identity, authorization and availability

- ✅ **[AuthProxy](https://www.cratis.io/authproxy/) at the edge.** One container for OIDC with several providers (Entra ID, Google, GitHub, Apple or your own), OAuth 2.0, JWT bearer and client credentials.
- ✅ **Authorization before anything is forwarded.** By claim, role, group, GitHub organization or team.
- ✅ **Tenants resolved at the edge.** From the host, subdomain, claim, route, a selection page or a fixed value, forwarded downstream in one header.
- ✅ **Getting people in.** Signed invitations, self-serve registration, linking another sign-in to an account, and identity enrichment through `/.cratis/me`. There's an Aspire composition for local development.
- 🧪 **Per-service bearer routes in AuthProxy.** Accepting tokens from an external authorization server.
- 🧪 **Identity.** An OAuth 2.1 and OIDC authorization server with mandatory PKCE, GitHub sign-in, a consent screen with a tenant picker, rotating refresh tokens, revocation, introspection, and opt-in device authorization and token exchange. It ships as a Docker image; there is no library package yet.
- ✅ **Availability, separate from authorization.** Arc's availability engine uses audiences and expressions to decide whether a command or query is offered at all, before authorization runs.

## Compliance and GDPR

- ✅ **[Personal data encrypted per subject](https://www.cratis.io/chronicle/compliance/).** Mark a value as PII and Chronicle encrypts it under a key that belongs to that person.
- ✅ **[Erasure that keeps the log intact](https://www.cratis.io/chronicle/compliance/erasing-a-subject/).** Erase the subject's key and the values become unreadable, while the events keep their positions in the log.
- ✅ **Redaction and key stores.** Redact events, and keep keys in Azure Key Vault or Vault.
- ✅ **[Read models included](https://www.cratis.io/chronicle/compliance/read-models/).** You can release PII from a read model when you need it in the clear.
- ✅ **[Encrypted values](https://www.cratis.io/chronicle/security/encrypted-values/).** For secrets you have to store, under a separate key.

One honest line, because the docs say it too: none of this makes an application compliant on its own. It gives you the mechanisms; the obligations are still yours.

## Branches and rehearsals

- ✅ **Branches.** A leased copy of production or of a rehearsal, with a fork point, that you merge or discard. Branches live in the kernel and the .NET client, and reactors opt in per branch.
- ✅ **Rehearsals.** A named stage inside production, where merging back is optional.

The TypeScript client has rehearsals and branches, and the Python preview client has them too.

## Modelling: Screenplay, Stage, Scene and Cratis Studio

Most of the model-first layer is young, so read the marks carefully here.

- 🧪 **[Screenplay](https://www.cratis.io/screenplay/).** A language for event models in `.play` files: modules, features and slices, commands, events, queries, projections, screens and reactions. It has built-in grammars for projections and change data capture, and a compiler, a language service and an editor.
- 🧪 **Marking personal data in the model.** `@pii` and `@sensitive` on a concept carry through to every use of it.
- 🧪 **Screenplay generation.** An SDK that generates verified Screenplay from existing .NET source.
- 🧪 **[Screenplay MCP server](https://www.cratis.io/screenplay/mcp/).** Lets an assistant work on the same `.play` files a person does.
- 🧪 **Stage.** `cratis run` starts a sandbox that executes a supported subset of Screenplay, a semantic runner checks the specifications declared in the model, and Stage can plan reviewable Arc and Chronicle source. The sandbox isn't durable hosting.
- 🧪 **Scene.** A UI model with React packages and seventeen blueprints, from administration and approvals to CRM, invoicing and ticketing.
- 🧪 **[Prologue](https://www.cratis.io/prologue/).** Drafts a first event model from a running system, by capturing SQL Server change data capture, PostgreSQL logical replication, HTTP and OpenTelemetry, and writes it out as a `.play` file. Experimental.
- 🧪 **[Cratis Studio](https://cratis.studio).** Our collaborative board for designing event models together. It's a paid product, and cratis.studio has the details.

## Testing and specifications

- ✅ **[Specifications](https://www.cratis.io/specifications/).** Given/When/Then for .NET, on xUnit (v2 and v3), NUnit, TUnit or a native Microsoft.Testing.Platform runner.
- ✅ **Scenarios for the backend.** Arc command scenarios and Chronicle testing helpers in .NET, `CommandScenario`, `QueryScenario` and `ObservableQueryScenario` in Arc for TypeScript, and a testing kernel in Elixir.
- ✅ **[Roslyn analyzers](https://www.cratis.io/code-analysis/).** For Chronicle's .NET client and for Arc (with code fixes), plus a separate package of architecture rules: exception naming, `LoggerMessage` logging, no `async void` and more.
- 🧪 **Synopsis.** Turns C#, JavaScript and TypeScript specs, Gherkin and Screenplay specifications into searchable HTML and versioned JSON with evidence links. Available as a GitHub release only.

## Operations

- ✅ **[Workbench](https://www.cratis.io/chronicle/workbench/).** A browser UI bundled with the kernel for inspecting what it's doing.
- ✅ **[OpenTelemetry](https://www.cratis.io/chronicle/hosting/configuration/open-telemetry/).** Metrics, traces and logs over OTLP from the kernel, spans from the .NET client, and alerting on observer failures.
- ✅ **[The Cratis CLI](https://www.cratis.io/cli/).** [`cratis chronicle diagnose`](https://www.cratis.io/cli/chronicle/diagnose/) checks the connection, observers, failed partitions and the sequence tail and recommends what to do. The CLI also covers events, projections, read models, jobs and identities, `cratis arc` for command and query discovery, [project creation](https://www.cratis.io/cli/new/), environments and shell completions. Install it from NuGet or Homebrew.
- ✅ **[Chronicle MCP](https://www.cratis.io/chronicle-mcp/).** An MCP server for assistants, read-only by default. The only changes it can make are stopping, resuming and deleting jobs, and only behind an explicit allowlist.
- ✅ **Narrator.** A VS Code extension for browsing event stores: streams, namespaces, event types, read models, observers and projections.

## AI and agentic development

- 🧪 **[The Cratis AI corpus](https://www.cratis.io/ai/).** Skills and rules that teach an assistant how Cratis is built. [`cratis ai install`](https://www.cratis.io/ai/getting-started/) puts it in your repository once, with thin adapters for Claude Code, Codex, Copilot, Cursor, OpenCode and Pi, and by default it won't overwrite files it doesn't own.
- ✅ **A Pi plugin.** `@cratis/pi` on npm.
- 🧪 **Plugin marketplaces.** A published subset of the skills for Claude Code, Codex, Copilot CLI, Gemini CLI, Kiro and Pi. These are unsupported 0.x evaluations.
- ✅ **AI on the backend.** The `Cratis.AI` package handles providers, pools, tiers, concurrency, conversations, agents and usage.
- ✅ **Montage.** From a prompt to a narrated MP4: planning with a language model, text-to-speech voice-over, word-level alignment and a deterministic render. Its editor is an Arc and Chronicle application.

## Cratis Direct

Cratis Direct is our control plane for agentic engineering: it turns GitHub signals into governed AI work. Access opens in stages, and the public pieces live at [cratis.direct](https://cratis.direct) and in [DirectPublic](https://github.com/Cratis/DirectPublic).

- 🧪 **The Direct Agent Runner.** Runs Cratis Direct's agent workers in Docker on your own machine, after enrollment and against an allow-list of worker image digests. Install it for macOS or Linux from GitHub releases or Homebrew.
- 🧪 **The Direct MCP server.** Personal access tokens with scopes, tools for reading work, filing and commenting on issues and working on content, and ready-made prompts.
- 🧪 **Story tools and local sessions in the MCP server.**
- ✅ **A deploy-freeze check.** A GitHub Action that fails a deploy job while an environment is frozen.

## Running a product: Showrunner

- ✅ **Box Office.** Tenant licensing with trials, seats, modules, compute allowances and suspension.
- ✅ **Usher.** In-app support and issue reporting, with time-limited support access through AuthProxy.
- ✅ **GuestList.** Audience grants per tenant, user or system, feeding availability.
- ✅ **Marquee, Playbill, Cue and Notes.** Announcements, release notes, narrated guided tours and product feedback tied to the app context.
- ✅ **Payments.** A provider-neutral payment contract with a Mollie implementation.
- ✅ **Herald.** Email from templates, with queued delivery and retries, and the events recorded in Chronicle.

## Workflows: Choreography

- ✅ **Workflows.** Versioned graphs of trigger, action, decision, wait, approval, for-each and join nodes, with pinned definitions.
- ✅ **State machines.** On Orleans.
- ✅ **Undo and redo.** Operation history with explicit reversal.
- ✅ **Durable jobs.** Steps as grains, at-least-once.
- ✅ **Storage and integration.** MongoDB, SQL Server, PostgreSQL or SQLite through EF Core, or in-memory, and event-sourced variants on Chronicle. Workflows and state machines can run Arc commands as actions, and there's a JavaScript package too.

## Foundations: Fundamentals

- ✅ **[Fundamentals](https://www.cratis.io/fundamentals/) for .NET.** Concepts as value types, dependency injection and type discovery, value generation, geospatial types, Result, Option and Catch, metrics and OpenTelemetry defaults. It's AOT-compatible.
- ✅ **Fundamentals for Kotlin.** Concepts, correlation, monads, geospatial and derived types, with Jackson modules. It's a partial port.
- 🧪 **Fundamentals for Go.** Experimental.

## Integrations

- ✅ **Aspire.** For Chronicle clients and for AuthProxy.
- ✅ **Spring Boot.** Starters for the Chronicle client, Arc, and Arc with Chronicle.
- ✅ **Node servers.** Express, Fastify and Hono through Arc for TypeScript.
- 🧪 **Phoenix and LiveView.** Through Arc for Elixir.
- ✅ **Data.** MongoDB, EF Core, Neo4j, Drizzle and Spring Data JPA.
- ✅ **Eventmodelers Build Kits.** An agent loop that picks up slices marked Planned on an Eventmodelers board and implements them as Arc and Chronicle vertical slices in C#, Java or Kotlin. Available as GitHub releases.

## Samples, templates and workshops

- ✅ **[Templates](https://www.cratis.io/templates/).** `dotnet new` templates for a full-stack web application (Arc, React, Vite and Components) in C#, Kotlin or Java, an Aspire-orchestrated app, Chronicle web and console apps, and extensions. The CLI creates projects from the same templates.
- ✅ **[Samples](https://www.cratis.io/samples/).** Sixteen runnable samples across eight tracks, from getting started and event processing to multi-tenancy, cross-store boundaries, operations diagnosis, event modeling and model-first.
- ✅ **Workshops.** A hands-on event modeling and event sourcing workshop with Arc, Chronicle and React that runs on MongoDB, PostgreSQL, SQL Server or SQLite.

## What comes next year

That's the list, and it still isn't everything. Reading it back, the problem is obvious: most of these deserved a post of their own when they landed, and they didn't get one.

Next year, we will be better at sharing what we have. That means writing about things when they ship rather than months later, showing them with something you can run, and being just as clear about what's in preview as about what's done.

If something here was news to you, that's exactly the problem we're fixing. Tell us on [Discord](https://discord.gg/kt4AMpV8WV) which item you want to read about first.
