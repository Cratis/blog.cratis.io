---
title: "We are bad at showing what we have"
description: "How the pieces of Cratis work together, from Chronicle and Arc to identity, modelling, tooling and AI, with a checklist of what's shipped, in preview and in development."
date: 2026-12-17
authors: einar
excerpt: "We build a lot and show very little of it. Here are six ways the pieces work together, from rehearsing a payment in production to going from a board to running code, and an overview of what we have and what's still missing."
tags:
  - ecosystem
  - chronicle
  - arc
  - ai
---

Let's face it: we are bad at showing what we have.

I can happily spend an entire blog post explaining how copy-on-write read models work in Chronicle. What I should probably have told you first is that you can walk through a payment flow in your production application, with live production data, and switch off settlement just for that rehearsal.

We do this a lot. We build something, write the docs, maybe go into great detail about how we built it, and move on to the next thing. Somewhere along the way we forget to show you what you can actually do with it. And we're particularly bad at showing what becomes possible when you put the pieces together.

So if you think Cratis is an event store, we probably haven't explained ourselves very well.

What we're working on goes all the way back to sitting down with the people who know a business and figuring out how it works. How much of what we agree on there can we carry into the software? Can we run the model? Generate code from it? Check what the running system actually did? And when we want to change it, how do we decide what an AI agent can do on its own and where we'd like a person involved?

We've built quite a bit around those questions.

I'll start by showing you how the pieces work together. Then comes the checklist, area by area, including the things we haven't finished and the gaps we know about.

- ✅ means it's released and you can use it today.
- 🧪 means you can try it, but it's a preview: experimental, bounded, early, or not on the usual package registry yet.
- 🚧 means it's in development or documented ahead of wider availability, not released for general use.

Where a page on [cratis.io](https://www.cratis.io) covers an item, the item links there.

## Four ways in
![A diagram titled “Four ways in.” Four cards show Cratis Studio and the modelling tools, with model to code marked preview; the open-source stack of Chronicle, Arc, Components and Specifications; Cratis Direct, marked preview, for governing agent work; and operations and product infrastructure, including Workbench, CLI, Identity and Showrunner. The bottom band reads “Use any entry point on its own.”](./four-ways-in.png)

You don't have to adopt all of Cratis. Where you start depends on what you're trying to do.

- **Cratis Studio and the modelling tools.** Sit down together, draw how the business works and evolve the event model as you learn more. You can model a system built on another stack, too. The path from that model to running code is in preview.
- **The open-source stack.** Build the application with Chronicle, Arc, Components, Specifications and the infrastructure around them. If you want Arc without Chronicle, that's fine. The other way around works too. If you just need durable jobs, workflows or state machines on Orleans, you can use [Cratis Choreography](https://www.cratis.io/choreography/) on its own, too.
- **Cratis Direct.** Decide which work agents can take on, what they need to verify and when they have to stop and ask a person. We run our own engineering on Cratis Direct. It's in preview, with access opening in stages, and you don't need Chronicle or Studio to use it.
- **Operations and product infrastructure.** Inspect what's happening in a running system with the Workbench and the CLI. Give people a way to sign in, invite others and get started. Showrunner covers things like licensing, seats and entitlements.

These are different ways into Cratis, not four things you have to buy or deploy together. They're also at different stages of maturity. That's what the status marks are for.

Now, about that payment rehearsal.

## How it all fits together

### A rehearsal runs through every layer
![A diagram titled “A rehearsal across the stack.” Arrows take a rehearsal request to AuthProxy, which strips the caller header and sets the confirmed one, then to Arc, which routes to the rehearsal, and through the Chronicle client to the kernel. A branch off Arc says availability can turn off settlement. Production events keep flowing into the kernel, which keeps rehearsal events and read models separate. Arrows lead to Arc React, where live queries reconnect on switch, and to the Workbench, which inspects events and read models. A red band says Arc refuses an old rehearsal tab’s save into production.](./rehearsal-across-the-stack.png)

✅ Say you want to try a settlement decision in `Staging`. AuthProxy strips the selection headers the browser sends and forwards the selection Arc confirmed under signed identity. Arc resolves the tenant and rehearsal to a Chronicle namespace. The Chronicle client writes there and the kernel keeps those changes apart from production, even as new production events keep coming in. MongoDB and EF Core LINQ queries can see the combined view; raw SQL still reads the tables you name.

✅ Suspend settlement through availability, and set the partner's sandbox URL explicitly. Rehearsal data is separate, but settings you don't override still come from production. You can fork a branch from `Staging` in code. In the Workbench you can see its fork point, events and read models. Merging back checks for conflicts, and merging the rehearsal into production is a separate opt-in.

🧪 Lens can ask to switch through the signed-in page. ✅ Arc React reconnects live queries when the context changes. Leave a draft open in another tab and its generated command still carries the context it started with. If you've since switched back to production, Arc refuses the save before the handler runs. Selection, refusal and overrides leave an audit trail.

### Change a projection without a deploy
![A diagram titled “Edit a live projection.” Arrows run from writing a projection in PDL in the Workbench to previewing it against stored events, then saving to register it. The kernel checks actual history and asks whether a replay is needed. The paths split into “No replay” and “Replay,” which rebuilds in a shadow container. The bottom band reads “No deploy.”](./live-projection-edit.png)

✅ Say you already record when an order goes on hold, but nobody can see which holds are open. Try a projection in the Workbench's PDL editor against the events you already have. Check that releasing a hold takes it off the list. A preview doesn't register anything. Save in the Workbench or through the kernel API, not through the CLI or Chronicle MCP.

✅ The kernel checks the actual history to decide if it needs to replay. A rebuild goes into a shadow container before it takes over. You can leave that decision to a person by choosing manual definition evolution. Once the projection does what you meant, generate client code from it. Screenplay uses the same projection grammar.

### Personal data, from attribute to erasure
![A diagram titled “Personal data, from mark to erasure.” Arrows run from a property marked PII to Chronicle, which encrypts it per person in the event, then to Arc, which reveals the value on read-model queries. The path continues to erasing the person’s key. The last card reads “Event stays” and “Value unreadable.”](./personal-data-lifecycle.png)

✅ Mark a property `[PII]` in C# (the other supporting clients have their own forms). Chronicle encrypts it under a subject's key. Arc can select whose key to use, keep `[PII]` values out of causation and release values on supported queries through read-model interceptors. A subscription can keep the subject when forwarding an event, and copy the key where allowed. Branches and rehearsals share the namespace's keys.

✅ When the person asks to be erased, stop appends and forwarding for that subject, then erase their keys in production. The log keeps its shape, but erased values come back empty. Erasure covers the stores in that namespace, including inbox copies, not exports, backups or stale read models. If a key write was already in flight, repeat erasure once it stops. Keep personal data out of named tags, append keys and stored causation values.

### An approval that survives a restart
![A diagram titled “An order waits for approval.” The Chronicle event “Order placed” starts a Cratis Choreography workflow that waits for approval, survives restart and keeps its starting definition. After approval the path leads to an Arc release command, which can still refuse. A separate Stage sandbox lane marked preview shows a once-only outside call with an uncertain outcome stopping for a person to reconcile, without retrying. A note says the default ledger refuses once-only calls.](./choreography-approval.png)

✅ A large order needs a sign-off. Chronicle records the order and the [Choreography adapter](https://www.cratis.io/choreography/workflows/chronicle-journal-and-triggers/) starts a workflow. The wait survives a restart and keeps the definition it started with. On approval, the workflow runs the Arc release command, which can still refuse. With the Chronicle journal, you can inspect the order's facts and the workflow's transitions in the same place.

✅ Studio and Screenplay can model the wait and script the supplier’s reply in a spec. 🧪 Stage can suspend the ability in the sandbox. ✅ In the sandbox, Choreography can journal the call and retry safe or idempotent effects. An uncertain once-only call stops for a person to reconcile. The sandbox’s default in-memory ledger refuses once-only calls unless overridden. A new sandbox session won’t recover active waits, and generated workflows don’t render the outside call yet.

### From a board to running code
![A diagram titled “From board to running code,” marked preview. Arrows branch from a Cratis Studio board’s Screenplay model to the Stage sandbox, which runs the model, and to Arc and Chronicle, for generating code for review. The bottom band reads “Same model. The sandbox is not a deployment.”](./board-to-running-code.png)

🧪 The model-first path goes from a [Cratis Studio](https://cratis.studio) board or Screenplay `.play` text through the compiler to Stage. Stage runs supported behaviour against an in-memory Chronicle kernel: try commands, inspect facts and read models, and run specs. What compiles isn’t necessarily what runs.

🧪 The same model can render reviewable source: Arc commands and queries, Chronicle events, projections and reactors, and a React frontend. ✅ Recover supported declarations from existing code or check a model against what a Chronicle namespace registered and recorded. Those answer different questions.

### Cratis Direct: who decides and where agents stop
![A diagram titled “Cratis Direct: who decides?”, marked preview. An arrow leads from people deciding which work starts to agents taking admitted work and verifying it. The next arrow, labeled “Stop for review,” leads to people deciding at the review gate.](./cratis-direct-who-decides.png)

🧪 We run our own engineering on [Cratis Direct](https://cratis.direct); access for everyone else opens in stages. Screening an issue doesn't start work. Work starts only when a person admits it. The issue can go through investigation, planning, implementation and release, with a ceiling on how far it may go unattended.

A gate can ask for an explanation, a repair or a review. Unknown never means allow, and a required gate with no rules holds. An agent can work in an isolated worker and bring back a change and its evidence. A person decides where the work must stop and what gets approved. Accepting a change isn't merging it. 🚧 When a run proposes a lesson, a person decides whether future runs see it.

### More places the pieces meet

- ✅ **An unused fact becomes a read model.** Chronicle MCP finds facts with no consumer and tries or scaffolds a projection; the Workbench saves it and the Workbench or CLI can approve a rebuild.
- ✅ **Share less.** Store subscriptions preserve subjects for Support; federation shares public facts with granted peers, never events with protected properties.
- ✅ **One declaration, many surfaces.** On .NET, Arc feeds HTTP, proxies, forms, OpenAPI and opt-in MCP from commands and queries.
- ✅ **Trials.** Schedule an expiry fact atomically, trigger a fresh renewal decision when due, and guard today's credit decision against a stale append.
- ✅ **Create a project.** Components builds the form and a live Arc query shows the result. 🧪 Scene can open the new project from the returned id.
- ✅ **A bug report isn't access.** Notes points to a control; in Usher the reporter can separately grant and revoke time-boxed AuthProxy support. Arc records both actors.
- ✅ **Two borrowers, one copy.** A supported Screenplay protected read renders to an Arc command; Chronicle refuses the stale append and [React can offer a retry](https://www.cratis.io/decisions-that-hold-walkthrough/).
- ✅ **Agents inspect the same system.** Chronicle MCP inspects, diagnoses and compares with Screenplay; Arc MCP exposes app operations and audits calls.
- ✅ **Buying isn't permission.** Box Office entitlements, GuestList rollout grants and caller authorization are separate; React follows availability, but Arc enforces it.
- ✅ **Discovery isn't permission either.** Screenplay lists tools, Cratis AI checks provider access, and Arc still authorizes the call; Chronicle can record the agent.
- ✅ **Refund approval.** AuthProxy reads role authority. 🚧 Cratis Direct product-access and rehearsal controls keep role, environment admission and in-rehearsal audience separate.
- 🧪 **Rebuild a legacy route.** Capture it with Prologue, review the suggested model and shadow the rebuilt slice. ✅ Move its writes without changing the query or React contract.
- 🧪 **Publish separately from Play.** Studio publishes and Showrunner rolls out a Stage package. ✅ Stage Manager mounts it; backups and watchdogs are separate.
- 🧪 **Observe a legacy system.** Prologue only knows what it captured. ✅ Compare declarations recovered from code or evidence from a running namespace separately.
- ✅ **Four checks.** Test the proposal and check its event baseline. 🧪 Verify in Stage, check generated-file drift and let the kit verify the build.
- ✅ **Hand off a model.** Grip orders carry portable guidance; Studio can mark changed slices stale or rebuild them.
- 🧪 **Agentic loop.** Corpus guidance and guards, running-system diagnostics through CLI and MCP, and governed work in Cratis Direct.
- 🧪 **From probe to fix.** Cratis Direct groups failures, gates the fix, verifies it with the original probe and can include it in a reviewed digest.
- ✅ **Failed partitions.** Chronicle records them. 🚧 Cratis Direct diagnoses and applies retry policy; a retry isn't a fix.
- 🚧 **Wait for upstream.** Route vision clashes to a guardian; hold downstream work for a downloadable package or group changes in a release train.
- 🚧 **Memory across runs.** A runner gets approved memory; a person approves proposed lessons.

## Chronicle: the event store kernel

### History and decisions

- ✅ **[Chronicle](https://www.cratis.io/chronicle/).** Orleans kernel, event stores and isolated namespaces.
- ✅ **Storage connections.** Resolve by store, namespace and purpose.
- ✅ **Sequences.** Event log, inboxes, system sequence and outbox for public events.
- ✅ **Event contracts.** Enforced JSON schemas and protected kernel-owned types.
- ✅ **Routing and provenance.** Sources, streams, correlation, identity, causation and subject.
- ✅ **Event values and tags.** Geography, .NET cross-cutting properties and queryable tags.
- ✅ **Appends and receipts.** Atomic batches, units of work and keyed retries where supported.
- ✅ **Reading and copying.** Page or filter history and tails; copy between sources.
- ✅ **Scheduled appends.** Durable, editable intents, batchable with events; not for PII.
- ✅ **Corrections.** Revision with history, linked compensation or redaction.
- ✅ **[Concurrency and dynamic consistency boundaries](https://www.cratis.io/chronicle/dynamic-consistency-boundary/).** Refuse intervening events in the decision's scope.
- ✅ **Decision reads.** Fold keyed history and carry the guard into the append.
- ✅ **[Constraints](https://www.cratis.io/chronicle/constraints/).** Uniqueness and repair of claims and closures.
- ✅ **Stream closure.** Close or reopen without erasing history.
- ✅ **Generations.** Cast, migrate or backfill versions; opt into pinned delivery.
- ✅ **[Schema annotation cleanup](https://www.cratis.io/chronicle/operations/schema-annotation-cleanup/).** Normalize selected annotations; PII markers aren't retroactive.

### Running and securing the kernel

- ✅ **[Storage](https://www.cratis.io/chronicle/hosting/configuration/storage/).** MongoDB replica set, PostgreSQL, SQL Server or single-node SQLite; SQL migration or verification.
- ✅ **Orleans clustering.** Writer lease, standby, role placement, mTLS, rolling-deploy guidance and observer recovery.
- 🧪 **Distributed grain directory.** Opt-in; changing it takes a full restart.
- ✅ **Authentication and transport.** OAuth, bootstrap, password policy, throttling, TLS and certificate-protected keys.
- ✅ **Event-store grants.** Audit-only by default; don't enforce on subscription workloads; drain imports elsewhere.
- ✅ **Federation.** Granted, authenticated pull of public events without protected properties.
- 🧪 **Hosted federation.** Enrolment documented; design still open.
- ✅ **Captures.** CDL turns outside records into events; local destinations require approval outside development.
- ✅ **Deployment.** Docker, Kubernetes reference manifest, Aspire, Azure and Compose.
- ✅ **[Health](https://www.cratis.io/chronicle/hosting/configuration/health-endpoint/) and [OpenTelemetry](https://www.cratis.io/chronicle/hosting/configuration/open-telemetry/).** Liveness, readiness, kernel and .NET client telemetry, alerts and recovery playbooks.

### Privacy, delivery and operations

- ✅ **[PII and key stores](https://www.cratis.io/chronicle/compliance/).** Field or concept markers, per-subject encryption, built-in storage or key vaults.
- ✅ **[Subject erasure](https://www.cratis.io/chronicle/compliance/erasing-a-subject/).** Fence, destroy namespace keys, release claims and evict caches; re-keying needs authorization.
- ✅ **[Encrypted values](https://www.cratis.io/chronicle/security/encrypted-values/) and [read-model release](https://www.cratis.io/chronicle/compliance/read-models/).** Protect non-PII secrets, too, and release supported values.
- ✅ **Compliance responsibilities.** What Chronicle covers and what remains yours.
- ✅ **Observers.** Position tracking, replay, retry, catch-up, tuning, stall detection, quarantine and sampled progress.
- 🚧 **Ordered observation lanes.** Designed, not switched on.
- ✅ **[Kernel jobs](https://www.cratis.io/chronicle/jobs/).** Inspect, stop, resume or remove work; memory-aware scheduling.
- ✅ **Bulk import and seeds.** Staged validation, resumable commits and tracked seeds.
- ✅ **[Store subscriptions](https://www.cratis.io/chronicle/subscriptions/).** Filtered outbox-to-inbox delivery; preserve subjects, forward keys where allowed.
- ✅ **[Webhooks](https://www.cratis.io/chronicle/webhooks/).** Partition order, Ed25519, rotation and circuit-breaker telemetry.
- ✅ **Occurrences and effect receipts.** At-least-once triggers, recorded outcomes and deduplicated startup and shutdown.

## Projections, read models, reducers and reactors

- ✅ **[Projection styles](https://www.cratis.io/chronicle/projections/).** Fluent, model-bound where supported, PDL or explicit registration.
- ✅ **Mappings.** Event and context values, templates, joins, children, removals, arithmetic and dictionaries.
- ✅ **Keys and lifecycle.** Custom keys, initial values, variants, inboxes, pinned generations, passive and non-rewindable definitions.
- ✅ **Filters and labels.** Event filters where supported; definition tags are labels.
- ✅ **Graphs.** Nodes, edges, typed views and bounded in-memory preview.
- ✅ **Live editing.** Infer schemas, preview or query ad hoc, save and generate client code where supported.
- ✅ **[Definition evolution](https://www.cratis.io/chronicle/projections/registration-lifecycle/).** Report registration failures, guard newer definitions and rebuild in shadow containers automatically or by approval.
- ✅ **Sinks.** MongoDB, SQL, Neo4j, custom graph sinks or event output (no PII).
- ✅ **Global views and redelivery.** Mapping limits apply; duplicate-fold protection depends on the key.
- ✅ **Read-model access.** Get, page, observe, watch, react and inspect snapshots.
- ✅ **[Read consistency](https://www.cratis.io/chronicle/read-models/consistency/).** Materialize, wait or fold passively; projections aren't synchronous.
- ✅ **Protected reads.** .NET read protection, keyed decisions and per-stream models.
- ✅ **[Reducers](https://www.cratis.io/chronicle/reducers/).** Stateful, self-reducing, batch or passive folds, with filtered sequence and subscription selection.
- ✅ **[Reactors](https://www.cratis.io/chronicle/reactors/).** Stable identities, filters, batches, runtime JSON registration and keyed returned events.
- ✅ **[Replay and delivery identity](https://www.cratis.io/chronicle/reactors/delivery-identity/).** Once-only handlers can still see redelivery; use delivery ids for idempotency.

## Branching and rehearsals

- ✅ **[Rehearsals](https://www.cratis.io/chronicle/rehearsals/).** A named stage sees live production but writes separately; definitions are shared, not rehearsal-specific.
- ✅ **Branches.** Fork production or a rehearsal, not another branch; read the fork plus your own events and keep origin concurrency and uniqueness checks.
- ✅ **Leases and lifecycle.** Renew, expire, discard or purge branches; the system sequence and catalog keep their history.
- ✅ **Branch side effects.** Projections and reducers run, reactors opt in, and webhooks and store subscriptions stay in production.
- ✅ **Copy-on-write and replay.** Copy changed instances and tombstone deletions; fork-time reads and branch replay exclude inbox views.
- ✅ **Merge.** Conflict-checked, resumable and selective, with provenance and cleanup; rehearsal merges require opt-in.
- ✅ **Discard.** Dry-run for rehearsals; actual discard and purge for branches.
- ✅ **Corrections and privacy.** Production revisions and redactions propagate down, not up; shared subject keys are erased only from production.
- ✅ **Context and inspection.** Event context names the stage or branch; Workbench shows both.

## The Workbench

- ✅ **[Workbench](https://www.cratis.io/chronicle/workbench/).** Standalone or embedded, in English and Norwegian; separate mutation authorization.
- ✅ **Dashboard and catalog.** Health, throughput, schemas, stores and processing definitions.
- ✅ **Editors.** Write, preview, step and save projections; author capture declarations with completions.
- ✅ **Time Machine and Time Scrubber.** See snapshots per correlation or step event by event.
- ✅ **Event investigation.** Browse, append, revise, compensate, redact, export and diff visible payloads.
- ✅ **[Saved event queries](https://www.cratis.io/chronicle/workbench/saved-queries/).** Keep event filters in folders for later investigations.
- ✅ **Operations.** Trace and group failures; manage observers, jobs, recommendations, identities, constraints and closures.
- ✅ **System views.** Clients, users, servers, federation, development tools, patterns and heatmaps.
- 🧪 **Pivot.** Explore appended events by type, correlation and time.

## Chronicle clients in six languages

The [clients](https://www.cratis.io/chronicle-clients/) share gRPC contracts, not feature parity.

- ✅ **.NET.** ASP.NET Core namespaces and unit of work, Aspire, in-process and kernel test fixtures, embedded Workbench and Roslyn analyzers.
- ✅ **TypeScript.** On npm.
- ✅ **Kotlin and Java.** Maven Central, Spring Boot, testing, Kotlin suspending calls and Java blocking facades.
- ✅ **Elixir.** On Hex; reread state after watch reconnects.
- 🧪 **Go.** Sessions can recover; interrupted watches end.
- 🧪 **Python.** Install from source, not PyPI.
- ✅ **[Concurrency defaults differ](https://www.cratis.io/chronicle/clients/where-the-clients-differ/).** Check append results and handle transport errors separately; seeding failure behaviour also varies.
- ✅ **.NET connection and registration.** Discovery reports, foreign stores and short-lived clients.
- 🧪 **[.NET serverless mode](https://www.cratis.io/chronicle/clients/dotnet/serverless-mode/).** Reads and appends, not observers.
- ✅ **Coverage and examples.** Language tabs show supported examples; see the [Go](https://www.cratis.io/chronicle/go/parity/), [Elixir](https://www.cratis.io/chronicle/clients/elixir/limits-and-gaps/) and [Python](https://www.cratis.io/chronicle/clients/python/feature-coverage/) gap pages.

| Capability | .NET | TypeScript | Kotlin/Java | Elixir | Go | Python |
| --- | --- | --- | --- | --- | --- | --- |
| Append, batch, concurrency | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Event types, generations, schemas | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ except migrations |
| Keyed append | ✅ | ✗ | ✗ import only | ✗ import only | ✗ import only | ✅ |
| Scheduled appends | ✅ | ✅ | ✅ | ✅ | ✅ | 🚧 |
| Stream closure | ✅ | 🧪 | 🧪 | ✅ | ✅ | ✗ |
| Reactors with once-only and replay | ✅ | ✅ | ✅ | ✅ | 🧪 effects can repeat | ✅ |
| Reducers | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ active, 🚧 passive |
| Declarative projections | ✅ | ✅ | ✅ | ✅ | 🧪 | ✅ |
| Model-bound projections | ✅ | ✅ | 🧪 | 🧪 | 🧪 | ✗ |
| Graph projections | ✅ | ✅ | ✅ | ✅ | 🧪 no graph read API | ✗ |
| Read models: get, watch, snapshots | ✅ | ✅ | ✅ | ✅ | 🧪 | ✅ get, 🚧 watch and snapshots |
| Constraints | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Decision reads | ✅ | ✗ | ✗ | ✅ | 🧪 needs a recent kernel | ✗ |
| PII, encryption, jobs, seeding, webhooks, subscriptions | ✅ | ✅ | ✅ | ✅ | ✅ | ✗ |
| Rehearsals and branches | ✅ | ✅ | ✅ | ✅ | ✅ | 🚧 |
| Imports | ✅ | ✅ | ✅ | ✅ | ✅ | not listed |
| Unit of work | ✅ | ✅ | ✅ | ✅ | ✅ explicit owner | ✗ |
| Testing scenarios | ✅ | ✅ | ✅ | ✅ | 🧪 | ✗ |
| OpenTelemetry | ✅ | ✅ | ✅ | ✅ | recipe only | ✗ |

## Cratis Choreography

- ✅ **[Cratis Choreography](https://www.cratis.io/choreography/).** The Orleans runtime behind Chronicle jobs also works without Chronicle.
- ✅ **[Workflows](https://www.cratis.io/choreography/workflows/).** Durable decisions, waits and parallel branches, with a pinned definition per run.
- ✅ **Journals and triggers.** Orleans storage or Chronicle events; start from events, clocks or state changes, and run Arc commands from actions.
- ✅ **Uncertain effects.** Stable keys, suspended callbacks and stopping for reconciliation instead of repeating an uncertain action. 🧪 Stage uses this for sandbox abilities.
- ✅ **[State machines](https://www.cratis.io/choreography/state-machines/).** Guard transitions, run entry and exit actions and recover state on activation.
- ✅ **[Operation history](https://www.cratis.io/choreography/operations/).** Group events by operation; undo and redo through new operations you define, with TypeScript and React controls.
- ✅ **[Jobs](https://www.cratis.io/choreography/jobs/).** Plan stages and bounded parallel steps, report progress, check admission and drain; interrupted steps may repeat.
- ✅ **[Hosting](https://www.cratis.io/choreography/hosting/).** Co-hosted silos, tenant scoping, durable storage or in-memory workers, and recovery testing.
- ✅ **Collaboration rooms.** Ephemeral presence, cursors and selections without recording business events.
- ✅ **[Startup patches](https://www.cratis.io/choreography/patching/).** Discover and record successful patches per store; failure stops startup.

## Arc: the application framework

### Backend

- ✅ **[Arc](https://www.cratis.io/arc/).** ASP.NET Core or standalone Arc.Core; with or without Chronicle, with `ArcOptions` and a `Cratis` meta-package.
- ✅ **Commands.** Model-bound or MVC, including in-process execution, `Provide`, multi-returns, response handlers, contexts, filters and execution scopes.
- ✅ **Validation.** DataAnnotations, FluentValidation, concept rules, generated client rules, severity, MVC model state and `[FromRequest]`.
- 🧪 **`[IgnoreValidation]`.** Opt one member out.
- ✅ **Command results.** Validate without executing; supply server-generated values, map exceptions safely or opt into native responses.
- ✅ **Transactions and operations.** Atomic Chronicle batches, ordered side effects and compensation where possible; no reversing committed work.
- ✅ **Queries.** Model-bound or MVC, with `QUERY`, server paging and sorting, rendering and interception, and calendar-bound reevaluation.
- ✅ **Live queries.** SSE, WebSocket or polling, shared hubs, collection deltas, per-emission access checks and an authenticated health feed.
- ✅ **Identity.** Roles, policies, manifests, EasyAuth, signed forwarding, acting on behalf, verified browser and workload callers and dedicated capability ports.
- ✅ **Tenancy.** Tenant and connection resolution, explicit membership checks, endpoint groups, `/.cratis/me` and loopback development identities.
- ✅ **Personal access tokens.** Resource-local authority, recovery and policy; Chronicle audit records aren't token authority.
- ✅ **Secure defaults.** Forwarded-header and discovery trust, production introspection policy and verified ingress.
- ✅ **Availability.** Typed audiences, gates, context, suspensions, layered overrides and a portable manifest; grant-all is non-production only.
- ✅ **Rehearsal selection.** Audited, policy-gated switching with a separate AuthProxy lock, stale-tab refusal, per-stage services and MongoDB or EF LINQ overlays.
- ✅ **Chronicle integration.** Return events, route to typed streams, tag and close streams, use occurrence receipts, tenant namespaces and compliance subjects.
- ✅ **Protected decisions.** On by default for covered reads; keyed read models, aggregates and reactor-returned commands with an explicit actor.
- ✅ **Persistence.** Tenant-aware MongoDB, EF Core and Neo4j, with change observation, migrations or graph access as applicable.
- ✅ **[Arc MCP](https://www.cratis.io/arc/backend/csharp/mcp/).** Explicit tools and scopes, verified callers, capability manifests, authorization, session controls and audit.
- ✅ **[TypeScript proxies](https://www.cratis.io/arc/backend/csharp/proxy-generation/).** Configurable generation with slice context, stale-file cleanup, OpenAPI and a shared HTTP contract.
- ✅ **Hosting details.** UI-language negotiation, invariant formatting, telemetry and correlation, plus a migration guide from MediatR and MVC.
- ✅ **Tests and [analyzers](https://www.cratis.io/code-analysis/).** In-process scenarios and Chronicle fixtures; Arc and integration diagnostics with fixes.
- ✅ **Event model from C#.** Generate Screenplay and embed a read-only board in the app.

### Arc beyond .NET

- ✅ **[TypeScript](https://www.cratis.io/arc/backend/typescript/getting-started/).** Commands, validation, identity, availability, OpenAPI and Node hosts.
- 🧪 **Bounded TypeScript features.** Discovery, operations, keyed reads, queries and live queries, tenancy, rehearsals, proxies, lint, testing, telemetry, MongoDB, Drizzle and `@cratis/platform`; Chronicle integration is experimental.
- ✅ **[Kotlin and Java](https://www.cratis.io/arc/backend/kotlin/).** KSP, Spring Boot, live queries, generated proxies, availability, JPA, MongoDB and Chronicle scenarios.
- 🧪 **JVM signed forwarding and rehearsals.** Partial; signed forwarding is off by default.
- 🚧 **JVM scheduling in the command append.** Not there yet.
- 🧪 **Go.** Pipelines, live queries, availability, `arc-vet` and `arctest`; operations, aggregates, rehearsals, `arc-gen`, Chronicle and MongoDB are partial.
- ✅ **Elixir.** Phoenix, Plug, LiveView, React proxies, event-model explorer, availability (no grant-all switch or MCP filter), rehearsals and ARCE analyzers. 🧪 MongoDB isn't on Hex.
- 🧪 **Python.** ASGI commands, queries, proxies, live queries (not over Chronicle), rehearsals, availability, MongoDB, Chronicle, event-model explorer and tests; install from git.

### Arc in the browser

- ✅ **[`<Arc>` for React](https://www.cratis.io/arc/frontend/react/) and standalone `@cratis/arc`.** Proxies, command results, validation and localization; React adds typed identity, role and live availability guards.
- ✅ **Editing.** Command drafts, [forms](https://www.cratis.io/arc/frontend/react/command-form/), server pre-validation, population and grouped saves (not a transaction).
- ✅ **Live data.** Conditional queries, suspense, paging, query scopes, subscription sharing, change streams and browser diagnostics.
- ✅ **UI context.** Scoped messages, awaitable dialogs with your renderer, [application context](https://www.cratis.io/arc/frontend/react/application-context/) and React-free MVVM.
- ✅ **Tooling.** Locale tests, UI primitives, [Storybook layouts](https://www.cratis.io/arc/frontend/react/stories/), Vite and lint plugins, [tutorial](https://www.cratis.io/arc/tutorial/) and [vertical slices](https://www.cratis.io/arc/vertical-slices/).

## Fundamentals, Specifications and Architecture

- ✅ **[Fundamentals](https://www.cratis.io/fundamentals/) for .NET.** Concepts, convention DI, type discovery, result types, generated values, geography, serialization, metrics and traces.
- ✅ **TypeScript Fundamentals.** Concepts, Guid, dates and durations, property paths, ValueMap, serializers, geospatial types and lint presets.
- ✅ **Go Fundamentals.** Correlation, UUIDs and wire-compatible times. 🧪 Concepts, naming and DI. 🚧 Constructor-plan preflight docs.
- ✅ **JVM Fundamentals.** Concepts, values, correlation, results, naming and Jackson modules. 🧪 Docs are being reworked.
- ✅ **[Specifications](https://www.cratis.io/specifications/).** Given/When/Then for xUnit, NUnit and TUnit, a Microsoft.Testing.Platform runner, reports, timing, sharding guidance and analyzers.
- 🧪 **Shared spec resources.** Isolated leases.
- ✅ **Architecture analyzers.** Rules for dependencies, logging, async work, naming and production/test boundaries.

## Frontend, identity and product building blocks

### Components and Scene

- ✅ **Components rendering.** Owned DOM and React Aria behaviour, subpath imports, CSS tokens and themes, localization and shared formatting.
- ✅ **Renderer adapters.** Built-in, MUI, PrimeReact and Designsystemet skins; stable slots, adapter ABI and conformance kit.
- ✅ **Arc-bound forms.** CommandForm, automatic fields, dialogs and steppers; field registries let you supply your own controls.
- ✅ **Data displays.** DataTable, DataPage, FilterPanel, QueryStatus, PivotViewer, TimeMachine and object inspection, editing and breadcrumbs.
- ✅ **Controls and editors.** Dialogs, notifications, menus, inputs, status and layout, plus schema, configuration, icon and Markdown editors.
- ✅ **Canvas, Chat and ComponentPicker.** Boards, observable discussion and feedback on rendered controls; Canvas doesn't own collaboration or storage.
- ✅ **Components tooling.** ESLint, migrator and per-renderer Storybook.
- 🧪 **Scene model and engine.** Framework-neutral screens, templates, packages, profiles, bindings and guarded actions; C# and TypeScript resolution, React renderer only.
- 🧪 **Scene blueprints.** Reusable shells, templates and slots, navigation checks, previews, business and Components packs, and third-party authoring.
- 🧪 **Scene editing and design.** Screenplay bridge, server-checked edits, editors, extensions and Chronicle-backed storylines, with constrained AI proposals.

### AuthProxy, Identity and Ante

- ✅ **AuthProxy sign-in.** OIDC, email codes and machine tokens, opt-in DPoP, token exchange and provider grants.
- ✅ **Edge authorization and tenancy.** Roles or groups, tenant resolution and verification, admission, enrichment and signed forwarding.
- ✅ **Account journeys.** Invitations, linking, hand-off, on-behalf support, fresh authentication and confirmed rehearsal switching.
- ✅ **Edge hosting.** Capability admission, multi-host routing, webhooks and gRPC, TLS and operational telemetry; Aspire and Azure guides.
- ✅ **[Self-hosted identity](https://www.cratis.io/self-hosted-identity-profiles/).** AuthProxy with your provider, without calls to Cratis cloud.
- 🚧 **Minimal identity profile gaps.** No full Cratis realm or local PATs.
- 🧪 **Identity.** OpenIddict authorization server: PKCE, scoped resource tokens, discovery, introspection, revocation, rotating refresh tokens, device flow and opt-in exchange.
- 🧪 **Consent and connected apps.** Live tenant checks, API and MCP scopes, revocable grants, restylable screens and loopback development.
- 🧪 **Revocation and specifications.** Independent fence log and outage runbooks; Chronicle outage blocks refresh, not revocation.
- 🚧 **Account erasure.** The workflow isn't enabled in production.
- 🧪 **Identity Access Control.** Declared roles, group and machine assignments, operator and embedded UI, AuthProxy role authority and Box Office tenant source.
- ✅ **Ante contracts.** On NuGet.
- 🧪 **Ante onboarding.** Join, create or register; signed invitations, attested exchange, outbox decisions, uniqueness, legal documents and branding.

### Showrunner and Lens

- ✅ **Box Office.** Catalog, provisioning, entitlements, seats, metering, compute admission, trials, read-only suspension, checkout, portal, rollout conditions and React UI.
- ✅ **Box Office routing.** Audience-tagged outbox and opt-in operator enrolment through Cratis Direct.
- ✅ **GuestList.** Reactive operator audience grants and reporting of declared roles, gates, rehearsals and applied decisions.
- ✅ **Usher and Notes.** Issues, support conversations and time-boxed grants; component feedback and status.
- ✅ **Marquee, Cue and Playbill.** Audience announcements, guided tours and release notes with per-user acknowledgement or history.
- ✅ **Herald and Payments.** Templated SMTP delivery and retry; Mollie subscriptions and verified webhook updates.
- ✅ **Stage Manager.** Kubernetes and Pulumi for `Performance` app hosting, `Production` Chronicle and [Understudy database and key backups](https://www.cratis.io/showrunner/stagemanager/understudy/).
- 🚧 **More Stage Manager resources.** Schemas without reconciliation.
- 🧪 **[Published Stage hosting](https://www.cratis.io/showrunner/stagemanager/published-stage-applications/).** Rollout, rollback, route expiry and usage where cluster metrics exist.
- ✅ **Operations watchdog.** Kubernetes health, escalation, heartbeat checks and alerts to email, Discord or Cratis Direct.
- 🧪 **Lens.** Dev-browser context switching, command/query catalogue and declared headers for HTTP and WebSocket (not SSE); signed-in switching behind AuthProxy.

## Modelling: Screenplay, Stage and Cratis Studio

The model-first layer is experimental. ✅ here means a tool is released, not that the whole path is ready for production.

### Screenplay

- ✅ **Language and structure.** `.play`, imports, modules, features, four slice types, structured values, notes, storylines, file references and inline code.
- ✅ **Types and values.** Concepts, PII, generated values, clocks and translated strings.
- ✅ **Write model.** Events and generations, commands, contexts, seeds, sources, streams, concurrency and append constraints.
- ✅ **Read model.** Live queries, keys, filters, embedded PDL, graphs and named sinks.
- ✅ **Translation and effects.** CDL, outbound public events, operations and typed outside-system abilities.
- ✅ **Behaviour and access.** Reactions, triggers, workflows, state machines, roles, personas, authorization and row narrowing.
- ✅ **Environment and compliance.** Identity, onboarding, environment values, availability, rehearsals, processing inventory and an explicit agent allowlist.
- ✅ **Screens.** Intent to concrete components, layouts, forms, navigation, guarded interactions, outlets, row actions, design systems and sample data.
- ✅ **Specifications.** Persona, stream, redelivery and scripted outside answers; run against proposals without calling the service, redact PII and secrets.
- ✅ **Compiler and ESM.** Authoritative admission, diagnostics, optional completeness checks, migration, printer, typed AST and interoperable workspace/API/UI contracts.
- ✅ **Comparison and libraries.** Model and observation diffs, concept checks, shared contracts and canonical corpus.
- 🧪 **Semantic conformance.** Compare meaning and declared losses in preview test support.
- 🚧 **TypeScript compiler.** Bundled in editors, not separately on npm.
- ✅ **Authoring tools.** CLI, CI image, event baselines, VS Code text and board, Monaco and a machine-readable language contract.
- ✅ **Screenplay MCP.** Explore, diagnose, propose, review and explicitly apply; [local desktop setup](https://www.cratis.io/cli/reference/screenplay-desktop-mcp/) still requires user approval.
- 🚧 **MCP app and board previews.** Not published yet.
- ✅ **Code to model.** Screenplay.Generation, Roslyn adapter toolkit, Arc and Vogen adapters; compare with code or Chronicle namespace evidence.
- 🚧 **Finer-grained source facts and lineage.** More evidence from members, bindings and roles.

### Stage

- ✅ **Sandbox.** Disposable in-memory Chronicle, API and Scalar, generated or authored screens, real events and explicit refusal of unsupported behaviour.
- ✅ **Spec runner and feature matrix.** Check the sandbox, renderer and runner separately.
- 🧪 **Sandbox extras.** Feedback, local AuthProxy and Ante, development identities, sample data and disposable verification.
- 🧪 **Published apps.** Immutable packages with declared sign-in and storage; no sandbox administration endpoints.
- ✅ **Cratis renderer.** Deterministic scoped plans, pinned scaffold, supported Arc/Chronicle/React slices, Entra sign-in and separate customizations.
- ✅ **Renderer contracts.** Declarative bodies, UI packages, template kits, custom targets and corpus checks.
- 🧪 **Regeneration.** `cratis render --check`, file ownership and recovery; event baseline checking is separate.
- ✅ **Extensions.** Out-of-process abilities, C# SDK, HTTP blocks, inbound webhooks, execution tiers, package admission and digest locks.
- 🚧 **More extension SDKs.** Kotlin, TypeScript and Go aren't published on their registries.
- ✅ **Journalled outside calls.** Sandbox reconciliation for uncertain once-only attempts; not rendered into generated lifecycles.
- 🧪 **Suspended abilities.** Durable Choreography invocation can wait for a callback in a sandbox session.
- 🧪 **Stage.Axon.** Java and Spring target with inline Java, uniqueness and strict refusal for unsupported semantics. ✅ Verification corpus.

### Cratis Studio and related tools

- ✅ **[Cratis Studio](https://cratis.studio).** Collaborative event model and brainstorming boards, context maps and UML, imports, rich editors, history and gap checks.
- ✅ **Screens and behaviour.** Persona preview, templates and sketches, workflows, specs and isolated Play sessions. 🧪 Check Stage admission for drawn behaviour.
- ✅ **Implementation.** Git sync, four implementation modes, issue links, build previews and review, slice assignment and rebuild policies.
- ✅ **Builders and agent context.** Leased build orders, AI gateway, local kits, scoped context export and credential-isolating bridge.
- ✅ **Board AI and sharing.** Voice, chat, suggestions, own providers, Studio MCP, snapshot links, exports and Miro.
- ✅ **Organizations and projects.** Roles, seats, usage, trials, webhooks, project protection and reviewer settings; AI off by default per application.
- 🧪 **Publish and collect feedback.** Addressable Stage app and model-linked feedback. 🚧 Saved access lists don't enforce admission yet.
- 🧪 **Studio Prologue import.** Start a model from captured evidence.
- ✅ **Prologue.** Capture metadata, not rows; propose Screenplay from code and traffic, review evidence and shadow acceptance or refusal, not full equivalence.
- 🧪 **Multi-service Prologue.** CLI correlation and a model module per service.
- ✅ **Grip.** Portable builder contracts and kits for Axon, C# and Node.
- ✅ **Eventmodelers kits.** Java and Kotlin board-to-slice builds, documentation and Studio builder support. 🧪 C# kit.
- ✅ **Synopsis.** Searchable behaviour documentation and JSON from spec source, not execution; Stage results and Studio views are planned.

## Templates, samples and workshops

- ✅ **Templates.** Arc and Chronicle, Aspire, console, web, Java, Kotlin, and Stage backend and frontend extensions; AI guidance included.
- ✅ **Chronicle samples.** HTTP backend, TypeScript, learning path, processing styles, projection styles, tenancy, cross-store and operations diagnosis.
- ✅ **Application samples.** Idea Loom, ASP.NET Core, Coffee Counter, Community Kitchen, Model-First Library, Generated Values Shop, Library and Capstone; model-first examples remain experimental.
- ✅ **Event Modeling Conference workshop.** Employment slices with Arc, Chronicle and React; standalone or Aspire.

## AI, agentic development and Cratis Direct

- 🧪 **[Cratis AI corpus](https://www.cratis.io/ai/).** Skills hand off from modelling to slices to implementation; [profiles](https://www.cratis.io/ai/profiles/) select guidance for six [harnesses](https://www.cratis.io/ai/harnesses/).
- ✅ **[Managed installer](https://www.cratis.io/ai/getting-started/).** Install, test, update or uninstall without overwriting project-owned rules.
- 🧪 **Guards, hooks and evaluations.** Check writes, secrets and mutations; run configured gates, compiled examples and install checks. Real model sessions are opt-in.
- 🧪 **[Plugins and distribution](https://www.cratis.io/ai/trust-and-distribution/).** Native plugins including single-harness Pi, on-demand Screenplay, CodeScene and Playwright, and unsupported [AI.Distribution](https://github.com/Cratis/AI.Distribution).
- ✅ **[Cratis.AI](https://www.cratis.io/ai/) and `@cratis/ai`.** Agents, providers, pools, conversations, workers, portable guidance and TypeScript proxies.
- ✅ **Policies and attribution.** Management denies by default; check the initiating person's provider access and record agent identity without granting authority.
- ✅ **Models and decisions.** Multimodal prompts, streaming chat, provider failover before output, and ranked decisions through the Cratis Decision Engine or Jev.
- ✅ **AI operations.** Usage and OpenTelemetry, OpenAI/Anthropic reverse proxy and self-hosted workers.

[Cratis Direct](https://docs.cratis.direct) opens access in stages. Unmarked tools are for enabled accounts, not general availability. See [the Cratis Direct walkthrough](/cratis-direct-agentic-development-life-cycle/).

- **Intake.** GitHub signals, fail-closed issue screening, idea capture, story canvases, mapped work and roadmap; Forgejo documented, GitLab, Azure DevOps and Jira still coming.
- **Delivery.** Ordered cross-repository stages wait for merge, release or registry evidence; shared pull requests require enabled governance.
- **Journeys and gates.** Admission, ceilings, versioned rules, simulations, decision evidence and bounded remediation before human review.
- **Workers.** Isolated queues, provider assignment and console streams; [Agent Runner](https://github.com/Cratis/DirectPublic) placement.
- ✅ **Local inference.** Agent Runner models-only mode with an enabled account.
- **Tooling.** Scoped MCP, REST, [Claude connector](https://github.com/Cratis/direct-claude-plugin), `direct-deploy-check` and CLI setup; 🧪 local session claims.
- 🧪 **Product work.** Product grouping, separate human classification, pull request review, proposed policy changes and health monitoring.
- 🧪 **Content and customers.** Editorial journeys, observed publication, digests, onboarding, sales and scheduled workflows.
- 🚧 **Launch and access.** Product provisioning, role assignments, environment rehearsal controls, team roles and invitations.
- 🚧 **Planning and operations.** Projects versus deliveries, existing PR journeys, release trains, Today notifications, decisions, proposed memory, incidents, public status, auto-heal gates, failed builds and evidence-led publishing.

## CLI, MCP and tooling

- ✅ **[Cratis CLI](https://www.cratis.io/cli/).** Native binary from Homebrew or releases; Chronicle [diagnostics](https://www.cratis.io/cli/chronicle/diagnose/), [failed partitions](https://www.cratis.io/cli/chronicle/failed-partitions/), [jobs](https://www.cratis.io/cli/chronicle/jobs/), [namespaces](https://www.cratis.io/cli/chronicle/namespaces/) and terminal Workbench.
- ✅ **Application tools.** Arc command/query listing, AI corpus and Cratis Direct setup, [Screenplay authoring](https://www.cratis.io/cli/reference/screenplay/), code-model [view](https://www.cratis.io/cli/reference/view/), [scaffolding](https://www.cratis.io/cli/new/) and affected specs.
- ✅ **CLI settings.** Contexts, environments, secrets, [resolution diagnostics](https://www.cratis.io/cli/reference/global-options/), [effect-labelled assistant catalog](https://www.cratis.io/cli/reference/llm-context/), extensions, completions, updates and offline release notes.
- 🧪 **Stage CLI and Prologue.** Render, build, run, verify and stop; run kits offline or capture legacy writes and interpret with or without a model.
- ✅ **Chronicle MCP.** Read-only by default: [diagnose observers](https://www.cratis.io/chronicle-mcp/operate-side/diagnose-observer/), trace history, find schema gaps and try or scaffold projections; job mutations need an expiring allowlist.
- ✅ **Arc and [Screenplay MCP](https://www.cratis.io/screenplay/mcp/).** App and model tools; Screenplay writes only on explicit apply or recovery.
- 🧪 **Narrator.** VS Code explorer for Chronicle.

## Documentation, distribution and infrastructure

- ✅ **[cratis.io](https://www.cratis.io).** Language tabs, search, [capability map](https://www.cratis.io/cratis-stack/), [roadmap](https://www.cratis.io/roadmap/) and [agentic development](https://www.cratis.io/agentic-development/).
- ✅ **Docs for assistants.** [Platform and product exports](https://www.cratis.io/llms.txt), including separate Cratis Direct exports.
- ✅ **Distribution.** MongoDB replica-set and base images, [Homebrew tap](https://github.com/Cratis/homebrew-cratis) and [release action](https://github.com/Cratis/release-action).
- **Reusable workflows.** Public to read; built for our own checks and releases.
- ✅ **Find what changed.** [What's new](https://www.cratis.io/whats-new/), [Cratis Pulse](https://www.cratis.io/pulse/) and [release digests](https://www.cratis.io/release-digests/).
- ✅ **Learn and adopt.** [Learning paths](https://www.cratis.io/learning-paths/), [incremental adoption](https://www.cratis.io/adopting-cratis/), a [full app](https://www.cratis.io/build-a-full-app/), [live chat](https://www.cratis.io/scenarios/chat/), [casing](https://www.cratis.io/scenarios/camel-casing/), [slices](https://www.cratis.io/scenarios/vertical-slices/) and [tenancy](https://www.cratis.io/identity-and-tenancy/).
- ✅ **Upgrade and operate.** [API reference](https://www.cratis.io/api-reference/), [compatibility](https://www.cratis.io/compatibility/), [upgrade planner](https://www.cratis.io/upgrade-path/), [readiness](https://www.cratis.io/production-readiness/), [observability](https://www.cratis.io/observability/) and [telemetry collection](https://www.cratis.io/collect-telemetry/).
- ✅ **Help and participation.** Discord, [professional help](https://www.cratis.io/professional-help/), [feedback](https://www.cratis.io/feedback/) and [governance](https://www.cratis.io/governance/).
- ✅ **Prompter.** Discord answers with citations and issue filing with consent.
- 🧪 **Montage.** Editable narrated video with deterministic rendering.
- 🧪 **Cast.** Event-sourced profile sites, printable CVs and verified directory.

## What we are not yet

We found the gaps while writing this too. You’d find them anyway, so we’d rather you heard it from us.

- **Not everything is open.** Cratis Direct admits only enabled accounts for now.
- **The model-first layer is experimental.** Stage is a sandbox. The Axon renderer doesn't cover screens, agents, external systems, caller identity or audiences; several SDKs and the standalone TypeScript compiler aren't published.
- **Clients aren't equal.** .NET leads; keyed appends, decision reads and model-bound projections differ, and Go and Python are still previews.
- **Not everything is on the usual registry.** Arc for Python installs from git; Arc Elixir MongoDB isn't on Hex, Go integrations aren't published and RxJava isn't on Maven Central. Chronicle MCP ships as releases; only .NET Arc serves MCP.
- **Operations gaps.** No Helm chart, retention or legal hold, HMAC webhook signing or ordered observation lanes. Hosted federation and Pivot are previews. CLI and MCP can't save projections. Arc MongoDB typed Polygon reads are documented as failing.
- **AI is young.** The corpus is in preview, AI.Distribution is unsupported, Pi doesn't delegate to sub-agents, and no Cratis Direct provider uses the runner's advertised Codex and OpenCode harnesses yet.
- **Docs drift.** Some CLI docs list missing Cratis Direct commands, old links go to the wrong site, and the CLI's bundled Screenplay MCP can lag. Kotlin Fundamentals docs aren't on cratis.io yet.

## What comes next

This is the overview. The deep dives follow, one subject per post: rehearsals and branches end to end; projections; personal data and erasure; Chronicle clients across six languages; Cratis Choreography; Arc beyond .NET; from a Studio board to running code; identity, AuthProxy and availability; AI guidance and Cratis Direct; and operating it with the Workbench, CLI and MCP.

We've been building this for a long time, mostly heads down, and writing it all out was a bit humbling. Not because of how much there is, but because of how little of it we'd shown. We'll get better at sharing what we have as it lands. So pick the part that matters to you, try it, break it, and tell us [on Discord](https://discord.com/invite/kt4AMpV8WV) or [on GitHub](https://github.com/Cratis). We'd love to hear from you.
