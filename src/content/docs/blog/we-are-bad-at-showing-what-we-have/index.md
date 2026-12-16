---
title: "We are bad at showing what we have"
description: "The whole Cratis platform in one place: how Chronicle, Arc, identity, modelling, tooling and AI work together, and a full checklist of what is shipped, in preview and in development."
date: 2026-12-16
authors: einar
excerpt: "We build a lot and show very little of it. This is the whole platform in one place: first how the pieces work together, from rehearsals that run through every layer to one event model that goes from a board to running code, then every capability we have, area by area, with honest status marks and the gaps we know about."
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

This post is long on purpose. I'll start by showing you how the pieces work together. Then comes the full checklist, area by area, including the things we haven't finished and the gaps we know about.

- ✅ means it's released and you can use it today.
- 🧪 means you can try it, but it's a preview: experimental, bounded, early, or not on the usual package registry yet.
- 🚧 means it's in development: on main, but not in a release.

Where a page on [cratis.io](https://www.cratis.io) covers an item, the item links there.

## Four ways in

You don't have to adopt all of Cratis. Where you start depends on what you're trying to do.

- **Cratis Studio and the modelling tools.** Sit down together, draw how the business works and evolve the event model as you learn more. You can model a system built on another stack, too. The path from that model to running code is in preview.
- **The open-source stack.** Build the application with Chronicle, Arc, Components, Specifications and the infrastructure around them. If you want Arc without Chronicle, that's fine. The other way around works too.
- **Cratis Direct.** Decide which work agents can take on, what they need to verify and when they have to stop and ask a person. We run our own engineering on Cratis Direct. It's in preview, with access opening in stages, and you don't need Chronicle or Studio to use it.
- **Operations and product infrastructure.** Inspect what's happening in a running system with the Workbench and the CLI. Give people a way to sign in, invite others and get started. Showrunner covers things like licensing, seats and entitlements.

These are different ways into Cratis, not four things you have to buy or deploy together. They're also at different stages of maturity. That's what the status marks are for.

Now, about that payment rehearsal.

## How it all fits together

### A rehearsal runs through every layer

A rehearsal is a stage inside your production deployment where an authorized person can try things with real, live production data, without changing production. What makes it work is that every layer knows about it, and all of the links below are ✅ shipped:

- **The kernel** keeps the rehearsal's events and read models apart, copies production in as it happens, applies copy-on-write and tombstones, and can merge back with conflict checks.
- **Every Chronicle client** (.NET, TypeScript, Kotlin and Java, Elixir and Go) can work with rehearsals and branches. Python has it on main.
- **Arc** resolves tenant and rehearsal to a Chronicle namespace (`acme~staging`), so your commands need no changes. It gives each rehearsal its own configuration, like a partner sandbox URL, runs reactors in the rehearsal their events came from, and overlays MongoDB and EF Core queries so a read sees production plus the rehearsal's changes.
- **Availability** lets a rehearsal grant audiences and suspend parts, like `Payments/Settlement`, so nothing reaches a real payment provider by accident.
- **AuthProxy** strips the rehearsal and branch headers from every incoming request and writes the confirmed ones itself under signed identity, so a caller can't talk their way into a rehearsal.
- **Arc React** exposes `useRehearsal()`, live queries reconnect when you switch, and commands carry the rehearsal they expect. **Lens** switches a page into a rehearsal and shows clearly that you're in one.
- **The Workbench** shows rehearsals and branches, their fork points, leases and lifecycle, and lets you browse their events and read models.
- Every selection, refusal and override is **audited**.

### Personal data, from attribute to read model

Mark a property `[PII]` (or `@Pii`, `@pii()`, `pii`) and the kernel encrypts it per subject. Erasing the subject's key shreds the values everywhere while the log keeps its shape. Arc keeps `[PII]` values out of causation, chooses whose key encrypts, and releases values on queries through read-model interceptors. Event sinks refuse to publish PII-carrying events, subscriptions carry the subject across stores, and branches and rehearsals share the namespace's keys, so a person is the same person everywhere. All ✅.

### Projections you change without a deploy

Write a projection in PDL in the Workbench, preview it against stored events, save it, and the kernel decides from the actual history whether a replay is needed and rebuilds in a shadow container. When the prototype is right, the kernel generates the client code for C#, TypeScript, Kotlin or Elixir. The same PDL grammar is Screenplay's projection grammar. All ✅.

### One declaration, many surfaces

An Arc command or query you write once becomes an HTTP endpoint, a generated TypeScript proxy with React hooks, a validated form, an OpenAPI operation and, if you opt in, an MCP tool that keeps the same validation, authorization, tenancy and availability. Availability declared once is refused over HTTP, hidden in React and removed from MCP tool lists. All ✅ on .NET; the other Arc ports implement the same HTTP contract and proxies with the coverage shown in their table.

### Agents see the same system

Chronicle MCP (read-only by default) lets an agent inspect observers, failed partitions, jobs and read models, run ad-hoc projections, step a projection and check a store against Screenplay models. Arc MCP exposes your own commands and queries, gated and audited. The CLI's `diagnose` and the Workbench work from the same kernel contracts. All ✅.

### One event model, from board to running code

Draw an event model in [Cratis Studio](https://cratis.studio) or write it as Screenplay `.play` text, run it in the Stage sandbox to see commands, events and read models behave, and render reviewable Arc and Chronicle source from it. It also works the other way: Screenplay can be generated from existing code, and the Chronicle MCP server can check a store against Screenplay models. This whole chain is 🧪: the modelling layer calls itself experimental and Stage is a sandbox, not hosting. The Arc and Chronicle it renders into are ✅.

### The agentic loop

The Cratis AI corpus installs the same skills and rules into six coding harnesses, guards and hooks keep agents inside the rules, the `cratis` CLI and the Chronicle MCP server let an agent diagnose a running system, and Cratis Direct (🧪, access opens in stages) runs governed work through stories, journeys and gates. Every piece reads the same event-sourced facts.
## Chronicle: the event store kernel

[Chronicle](https://www.cratis.io/chronicle/) is released, and main is effectively the same. The kernel is a Microsoft Orleans silo on .NET 11, shipped as a chiseled, self-contained container image for linux-x64 and linux-arm64. Everything in this section is ✅ unless it says otherwise.

### Events and the store model

- **Event stores and namespaces.** An event store is the boundary your application connects to. Namespaces segregate data inside it, typically one per tenant, with their own databases. `EnsureNamespace` returns once projections and captures are subscribed in a new namespace. The docs say it outright: a namespace name is not authorization.
- **Storage connection resolution.** A platform can resolve server, database, schema and identity per event store, namespace and purpose, instead of one connection string.
- **Event sequences.** The event log, an outbox for public events, one inbox per subscribed source, and a kernel-owned system sequence. Sequence names that collide with provider storage names are refused. The system event store is administrator-only.
- **JSON schemas enforced.** The kernel validates every appended payload against the event type's registered schema.
- **Four routing values.** Event source type, event source id, stream type and stream id place an event and can narrow a concurrency scope. Event source definitions declare a source's streams and default concurrency dimensions once.
- **Correlation, identity, causation and subjects** recorded with every event, so a change traces back to the operation and the person, and PII is keyed to the subject it's about.
- **Geospatial values** (Point, LineString, Polygon) in events and read models, and **cross-cutting properties** like a tenant id that the .NET client adds without every event type declaring them.
- **Public and private events.** Visibility keeps internal events out of the outbox, and an event type that names another store is that service's public contract.

### Appending, reading and correcting

- **Append and AppendMany.** One event, or an all-or-nothing batch across event sources, with a clear succeeded or rejected result. The .NET unit of work stages events and commits them as one batch, and the docs are explicit that it isn't a distributed transaction.
- **Server-owned types protected.** Clients can't append the kernel's own event types, whichever path they try.
- **Keyed, idempotent appends** on their own RPCs, and **receipts** for mutation operations.
- **Tags.** Static and per-append tags, named tags like `import-batch=4711` you can query and histogram, tag enrichers that fill tags in on every append path, and the well-known `audience` tag that subscription filters match.
- **Reading.** By event source, by sequence number or by metadata, keyset-paged from a sequence number, filtered, with a filtered tail to capture a boundary. The .NET client reports local append outcomes.
- **Copying history** from one event source to another.
- **Scheduled appends.** Store a durable intent that's appended when it's due. Keyed, replaceable and cancellable, and refused for unregistered types, bad schemas and PII.
- **Revision, compensation and redaction.** Correct content in place and keep the original, append an offsetting event linked to the original, or replace a payload with a redaction marker that keeps the slot and the audit trail.

### Concurrency, DCB, constraints and closing streams

- **Concurrency scopes.** An expected position plus filters over the routing values. The append is rejected if matching events arrived after the decision.
- **[Dynamic consistency boundary](https://www.cratis.io/chronicle/dynamic-consistency-boundary/).** The scope is the DCB append condition, guards are derived from definitions, and decision reads capture the boundary before reading.
- **Decision reads.** Fold one key's history and guard only the appends that carry the guard. They complement constraints, which can't count or sum.
- **[Constraints](https://www.cratis.io/chronicle/constraints/) checked inside the append.** Unique values and unique event types, declared fluently or with attributes, settled by the store in every provider.
- **Constraint index repair.** A durable `ReindexConstraints` job rebuilds claims and closures from history, and governed appends are refused until it's repaired.
- **Closing streams.** Close with an event (`[ClosesStream]`) or a call (`CompleteStream`), reopen when needed. The limits are documented: closing isn't erasure, and the event and the index update aren't crash-atomic.

### Event types and generations

- **Generations.** One event type id, consecutive generation numbers, a schema per generation, and all generations stored on append.
- **Upcasters and downcasters**, or declarative migrations: split, combine, renamed-from, defaults and value maps, with nested paths. Optional properties need no migration, and incomplete chains are rejected.
- **Backfill** missing generations without overwriting anything.
- **Pinned delivery.** Reactors, reducers and typed projections can receive exactly the generation they subscribe to, on live, catch-up, replay and retry.
- **Adding PII to an existing generation** is allowed without a new generation. It isn't retroactive.

### Storage

- **[MongoDB, PostgreSQL, SQL Server or SQLite](https://www.cratis.io/chronicle/hosting/configuration/storage/).** MongoDB is the default and needs a replica set. SQL Server works with Azure SQL and Entra managed identity, no database passwords. SQLite is single-node. An in-memory provider is there for tests and samples.
- **Single-writer lease.** One active node per kernel storage by default, with standby for start-before-stop rollouts.
- **Platform-managed databases**, connection details from a file, and SQL schema modes that either migrate or verify.
- **Key stores** for compliance: default storage, HashiCorp Vault or Azure Key Vault, with a dual-write migration from the default.
- **Sinks.** Read models in MongoDB or SQL, graph projections in Neo4j, and an event-sequence sink that publishes a projection's output as an event.
- **Honest about look-alikes.** MongoDB-API look-alikes like Azure DocumentDB aren't supported, because they lack change streams and index collation, and the docs include a procedure to check compatibility yourself.

### Clustering and scale

- **Clustering on Orleans.** Grains for event sequences, observers and jobs. Choose `Localhost` (one active node, the default), `MongoDB` or `Sql` clustering, and unsupported combinations fail at startup.
- **Role-based placement.** Give nodes event-sequence or observer roles. The docs are upfront that a placement director only knows its own silo's roles.
- **Mutual TLS between nodes**, defunct-silo cleanup, an advertised IP, and no sticky routing needed for clients behind a load balancer.
- **A rolling-deploy runbook** with compatibility checks, backups and node-by-node replacement, and the releases that need a full stop are listed.
- **Startup and idle behaviour.** A bounded wait for busy silos, idle observers released, dormant ones woken, observers fanned out to scaled-out client instances, and a cap on concurrent registrations.
- A known limit, documented: after losing a node, observers can lag until the watchdog catches up.

### Security

- **Authentication on by default**, with a built-in OAuth authority or your own, and clients bootstrapped from configuration.
- **Event-store grants**, audit-only by default, with a single authorization decision point and administrators kept separate from users.
- **Password policy and sign-in throttling** per address and per user name.
- **TLS by default**, HTTP/2 and HTTP/1.1 on one port, never silently downgraded in production, and h2c behind a proxy.
- **An encryption certificate** that protects Data Protection keys, webhook credentials and OAuth signing, and a separate health port with its own TLS setting.
- **Federation** between event stores across networks. It's pull-only, with TLS 1.3, client certificates, public-key pinning, per-link grants limited to public event types, rate limits and an audit trail as system events, and it never forwards events with protected properties. 🧪 Hosted federation, with the kernel as certificate authority and one-time enrolment, is documented while its design is still open.
- **An SSRF guard.** Captures can't reach local destinations outside development unless you approve them.

### Compliance and personal data

- **[PII declared in every client](https://www.cratis.io/chronicle/compliance/)** that has compliance: `[PII]` in C#, `@Pii` in Kotlin and Java, `@pii()` in TypeScript, `pii` in Elixir, also at concept level.
- **Per-subject envelope encryption.** A fresh AES-256-GCM data key per value, wrapped with RSA-OAEP-SHA256.
- **[Erasure by crypto-shredding](https://www.cratis.io/chronicle/compliance/erasing-a-subject/).** Erasing a subject fences it, deletes every key revision, releases unique claims and evicts caches on every silo. Erased values come back empty, and the log keeps its shape.
- **Key lifecycle and an erasure fence**, plus a table of what each key store actually guarantees on erasure.
- **A regulatory responsibilities map** across GDPR, HIPAA, SEC/PCAOB, PCI DSS and data transfers, saying what's built in, optional, planned or yours.
- **PII across subscriptions.** The subject is preserved, and the key is copied to the target when that's permitted.
- **[`[Encrypted]`](https://www.cratis.io/chronicle/security/encrypted-values/)** for secrets that aren't personal data.
- **[Releasing PII from read models](https://www.cratis.io/chronicle/compliance/read-models/)** when you need values in the clear.

### Observers, failures and jobs

- **Failed partitions instead of a stopped world.** Each event-source partition fails on its own while the rest continue, with exponential backoff, a retry limit and quarantine for partitions or whole observers. The docs explain retrying versus replaying.
- **[Replay](https://www.cratis.io/chronicle/reactors/)** with replay handlers and once-only handlers, batched delivery on every path, and one durable partition owner.
- **[Jobs](https://www.cratis.io/chronicle/jobs/).** List, inspect, stop, resume and remove long-running kernel work, with progress counts and throttling, and a memory budget that queues large work.
- **An observer supervisor** with idle and dormant release, catch-up when clients come back, and stalled-observer detection. All observers share one gRPC stream per connection.
- **Per-observer tuning.** Retry overrides, subscriber timeouts, bounded calls, page bounds and abandoned deliveries.
- **Quarantine you can end**, including when a position is ahead of the log, and failure kinds that say what went wrong.
- **Operations from the Workbench and the CLI.** Replay, replay a partition, retry, fast-forward, clear quarantine and remove.
- **Sampled progress.** The kernel's own measurement of where an observer is and how far it is from the tail, and the docs explain that the distance counts sequence slots, not work left.
- 🚧 **Ordered lanes** over a sequencing key are designed but not switched on. Don't plan on them yet.

### Getting events in and out

- **Bulk import sessions.** Stream events in, staged in chunks, validated against constraints as a whole import, and committed by a resumable job. Invalid events are rejected or skipped, nothing is locked, and observers see the events once.
- **Event seeding.** Global or per-namespace seeds at connect, tracked so they don't repeat.
- **[Event store subscriptions](https://www.cratis.io/chronicle/subscriptions/).** Outbox to inbox forwarding owned by the kernel, so it survives a client disconnecting, with tag and audience filters.
- **[Webhooks](https://www.cratis.io/chronicle/webhooks/).** A versioned envelope ordered per partition, masked header values, Ed25519 Standard Webhooks signatures with key rotation, probes and circuit-breaker metrics.
- **Occurrences and effect receipts.** Durable triggers delivered at least once under fenced leases, startup and shutdown occurrences deduplicated across instances, and receipts that recover the first committed outcome. Timers and idempotent side effects without building your own infrastructure.
- **Captures and external services.** The Capture Declaration Language turns API changes and incoming public events into local events, with named HTTP, gRPC and database connections per event store.

### Hosting, operations and observability

- **Docker images.** Production, development with embedded MongoDB, a slim development image and a Workbench image, for amd64 and arm64.
- **A Kubernetes reference manifest** with a StatefulSet, probes, a disruption budget, spread, a locked-down security context and a NetworkPolicy. There is no Helm chart.
- **Aspire, Azure** (Container Apps or AKS, with managed identity to Azure SQL or PostgreSQL), **Docker Compose**, configuration files, environment variables, feature toggles and container resource guidance.
- **[OpenTelemetry](https://www.cratis.io/chronicle/hosting/configuration/open-telemetry/).** Metrics, traces and logs over OTLP, with event-source ids raw, hashed or omitted. Instruments cover MongoDB and SQL, live queries, startup, observer failures and state, jobs, append latency, subscriber calls, suspected skipped events, spills to catch-up and alert incidents. Metric names come in legacy, convention or both, with a migration map, and there are Aspire Dashboard, Prometheus and Grafana examples.
- **Client tracing.** The .NET client traces appends, unit-of-work commits and observer handling.
- **Alerting on observer failures** with OpenTelemetry rules or scheduled CLI checks, and **playbooks** for stopped observers, preserving versus rebuilding, the diagnostics endpoint and troubleshooting.
- **Recipes.** Rebuild a read model, enforce uniqueness, evolve an event type, recover processing, plus upgrading guidance and a guide to building a client in a new language.
- **Testing packages and analyzers** for the .NET client (more on those in the clients section).


## Projections, read models, reducers and reactors

The thing people miss most about Chronicle's [projections](https://www.cratis.io/chronicle/projections/) is that they're data held by the kernel, not code compiled into your server. C#, TypeScript, Kotlin, Java and Elixir, PDL text, the Workbench editor and Screenplay all produce the same projection definition. All ✅ unless marked.

### Ways to write a projection

- **Declarative.** A fluent builder with `From`, `Join`, `Children`, `RemovedWith` and the rest. The workhorse.
- **Model-bound.** Attributes on the read model itself, with convention-based mapping by name and attributes for the exceptions. The JVM client supports it partially; some attributes have no Kotlin or Java equivalent yet.
- **Projection Declaration Language (PDL).** An indentation-based text language, compiled by the Screenplay compiler into the same definition the clients send. A projection can exist without any client code at all.
- **Explicit registration** without assembly discovery, a guide to choosing between projection, reducer and passive read, and an architecture page for the kernel pipeline.

### Every operation

- From one or several events, with properties set from the event, literals, `$eventSourceId`, the event context (like when it occurred) and `$causedBy`.
- Text templates, auto-map on by default (or off per block), joins with other event sources, recursive children identified by a key, and nested objects you can clear.
- Removal by event, removal through a join across every instance, `every` mappings like `LastUpdated`, and reacting to all events.
- Counters and arithmetic (`increment`, `decrement`, `count`, `add`, `subtract`), set-once, dictionary removal and sorted children.
- Dictionaries keyed by content, context or identity, composite keys, a constant key for global totals, and custom key and parent expressions.
- Initial values, and **variants** that give each lifecycle stage its own read model.
- Projecting from an inbox or another sequence, pinned event generations, passive projections computed on read, and `NotRewindable()`.
- Event-type filtering and descriptive tags.
- **Graph projections** onto nodes and edges, with counters and detach, and **typed graph views** anchored at a node, with nested views, edge properties, `GraphScenario` tests and analyzers.
- Description and `file` directives in PDL that tie a declaration to a file in your repository.
- No synchronous projections. The docs say so, and tell you how to wait for your own append, read passively or use a decision read instead.

### Changing projections in a running system

- **Edit and save in the Workbench.** A PDL editor with live validation. Saving compiles against the registered read models and the latest event schemas, and registers a server-owned projection. Save is refused when there are errors, when the read model is defined by code, or when another projection already targets it.
- **Inferred read models.** Save a projection without a read model, name one, and the kernel infers its schema from the events. Read-model types can be created and edited in the Workbench too, and types defined by code are locked.
- **Preview before you save.** Run a draft against stored events and see the instances, without registering anything.
- **Graph preview in memory.** The first 1,000 relevant events run through the real graph engine, no graph database and no save, with nodes, edges and a view.
- **From prototype to code.** The kernel generates declarative or model-bound client code for C#, TypeScript, Kotlin (declarative only) and Elixir from a declaration.
- **Ad-hoc querying.** Send a declaration and get JSON read models over a bounded set of events, without registering it.
- **Definitions compared at connect.** Changes are pushed to every silo without a kernel restart. The kernel looks at the actual history and decides between doing nothing and a full replay, and versions or tags alone never trigger one.
- **A policy for it.** `definitionEvolution` replays automatically by default, or turns rebuilds into recommendations a human approves from the Workbench or the CLI.
- **Shadow rebuilds.** A replay builds into a shadow container and is promoted when done, with older versions kept as configured and indexes recreated.
- **Safe with older clients.** An older client's registrations never retire or replay anything, rolling back is supported, and client-owned and server-owned projections can't retire each other.

### Sinks

- **MongoDB** by default, **SQL** on SQLite, PostgreSQL or SQL Server, and **Neo4j** for graphs, plus your own graph sink.
- **Projections that publish events.** Point a projection or reducer at an event type and the folded state is published to the outbox or a named sequence, with deterministic publication identity. Guardrails reject PII-carrying targets, private types in the outbox and duplicate publishers, and a replay appends new publications instead of rewriting public history. Preview, code generation and Workbench authoring for event targets aren't there yet.

### Read models

- Keyed and collection reads, materialized pagination, observing a collection or a page, and watching changes.
- **Read-model reactors** for added, modified and removed instances.
- **Snapshots per instance.** See how an instance got its value, one correlation at a time.
- **Decision reads and per-stream read models**, like one account's monthly stream guarding a withdrawal.
- **Consistency choices:** passive, materialized, or wait for the observer.
- **Read protection** in .NET hosts, refusing raw reads in a decision unless you open an allowance.
- **Releasing PII** for the resolved subject, defined semantics for missing versus empty child collections, querying the backing store directly, and explorer and lookup contracts.

### [Reducers](https://www.cratis.io/chronicle/reducers/)

- Folds with state-dependent logic, self-reducing read models with static `Reduce` methods, batch reducers and passive reducers.
- Sequence and inbox selection, subscriptions to external stores, filters by tag, source type or stream type, and documented handler selection and failure behaviour.

### [Reactors](https://www.cratis.io/chronicle/reactors/)

- Side effects outside the append path, with a stable identity that survives renames.
- `OnceOnly` (with an honest note that recovery and catch-up can still invoke the handler), replay handlers, replay begin and end notifications, and start at tail.
- **[Delivery identity](https://www.cratis.io/chronicle/reactors/delivery-identity/)** as a key for idempotent side effects.
- Return events from a reactor, protected by derived keys.
- Batches with per-partition failure or delay, fluent registration, and runtime registration of JSON events without a class.
- Sequence and inbox selection, external store subscriptions and filters.


## Branching and rehearsals

This has shipped, and it's the feature we most want people to know about. Everything here is ✅.

- **Rehearsals.** A named stage inside your production deployment, with its own data. It sees production live, and nothing it does changes production. Names are case-insensitive, start with a letter, run to 32 characters, and `Production` and `Main` are reserved.
- **Branches.** A runtime copy of production or of a rehearsal, with a kind (like `Simulation`) and an identifier your application chooses. It records the tail of the log as its fork point. A branch of a branch isn't allowed.
- **Leases.** A branch must have a lease and a grace period, so an abandoned branch can't live forever. It moves through Active, Expiring, Expired (read-only, but renewable, mergeable or discardable), Purged, Merged and Discarded. Appending renews the lease, and a sweep runs every minute.
- **The lifecycle is events.** `BranchStarted`, `BranchRenewed`, `BranchExpiring`, `BranchExpired`, `BranchMerged`, `BranchDiscarded`, `BranchPurged` and `RehearsalRegistered` land in the namespace's system sequence, and a catalog per namespace keeps the ended ones too.
- **Working in a branch.** `Branches.ForRehearsal(name)` or `branch.GetEventStore()`. Every event sequence is branched. The outbox and inboxes stay in production.
- **Fork-point reads.** A branch reads as its origin up to the fork, then its own events. Origin events after the fork never show up.
- **Concurrency and uniqueness across the whole path.** The origin's events count for concurrency, and a value taken in production can't be taken again in a branch.
- **Safe by default.** Projections and reducers run in a branch. Reactors don't, unless they opt in for that branch name. In a rehearsal they run on the rehearsal's own events only. Webhooks and store subscriptions never run there.
- **Copy-on-write read models.** A read looks in the branch, then the origin. The first change copies the instance, removal writes a tombstone, and a branch keeps its fork-time view by copying an instance before the origin changes it.
- **Rehearsals see production live.** Production events are copied into the rehearsal's log in a stored order with watermarks, and production changes are applied to the instances the rehearsal copied, including when production's observer is behind or ahead.
- **Merge.** Append everything, or chosen sequence numbers, back to the origin. The whole merge is rejected if the origin got events for the same event source after what the branch saw. It's idempotent and resumable, and merged events record where they came from. A rehearsal merges only if it was registered with merge allowed.
- **Discard and purge.** Discarding, or running out the grace period, deletes everything the branch stored.
- **Replay inside a branch**, into its own container. Replaying in production also replays in every open rehearsal and branch.
- **Redaction and revision propagate** from production into the rehearsals and branches that saw the event.
- **Personal data stays consistent.** A rehearsal or branch uses its namespace's encryption keys, so a subject is the same person everywhere.
- **`EventContext.Rehearsal` and `EventContext.Branch`** tell you where an event came from.
- **Every client language** has it: .NET, TypeScript, Kotlin and Java, Elixir and Go. Python has it on main.
- **The Workbench** lists rehearsals and branches with fork point, lease and status, shows the lifecycle history, and lets you browse a branch's events and read models.

One honest constraint: projections, reducers and event types are defined once per event store, so a rehearsal always runs production's definitions. You can't try out a changed projection in a rehearsal only.


## The Workbench

The [Workbench](https://www.cratis.io/chronicle/workbench/) ships in the dev and standalone images, or embedded in your app. It's available in English and Norwegian, and it comes with a guardrail stated plainly: inspection does not authorize mutation, so keep the dev image and its default credentials out of production. All ✅ unless marked.

- **Dashboard.** Health tiles, throughput, top event types, observers over time, jobs, namespaces, server health, and an attention widget for disconnected observers and failed partitions.
- **The general screens.** Event types, event sources, read-model types, read models, namespaces, sequences, projections, captures, reducers, reactors, sinks, seed data, webhooks and external services.
- **The projection editor.** Write a projection in PDL, preview it against stored events, save it, and step through it.
- **Time Machine.** A read-model instance's snapshots per correlation: what each action did to it.
- **Time Scrubber.** Step one instance through its history, event by event.
- **Captures editor.** Monaco with completions for the Capture Declaration Language.
- **Sequences.** Browse and inspect events, append, redact, revise, compensate and export, with saved queries in folders.
- **Compare revisions.** A read-only diff by JSON Pointer between any two retained revisions of an event. It tells you when the diff can't be trusted: redacted content, invalid JSON, inexact numbers, or safety limits.
- **From a failed attempt to the event.** Follow a failed partition to the exact event that broke it, then go back.
- **Observers** with sampled progress and actions, **failed partitions**, and **failed partition groups** by observer and failure kind.
- **Jobs, recommendations, identities, closed streams, constraints** and namespace read models.
- **Rehearsals and branches.**
- **Behavior patterns and a pattern heatmap.** Recurring actions in event context, like what a user usually does on a Monday morning.
- 🧪 **Pivot.** A pivot over appended events by event type, source type, stream type, correlation and hour. The menu says experimental, and it means it.
- **System.** Users, applications, connected clients, servers, federation and development tools.


## Chronicle clients in six languages

Chronicle's [clients](https://www.cratis.io/chronicle-clients/) all talk to the same kernel over the same gRPC contracts, so a projection declared in Kotlin is the same server-side definition as one declared in C#. They aren't equally mature, though, and we'd rather show you where each one stands than let you find out.

- ✅ **.NET** (`Cratis.Chronicle` on NuGet), with packages for ASP.NET Core, Aspire, testing, xUnit integration, the embedded Workbench and code analysis.
- ✅ **TypeScript** (`@cratis/chronicle` on npm).
- ✅ **Kotlin and Java** (`io.cratis:chronicle` on Maven Central), with a Spring Boot starter and a testing artifact.
- ✅ **Elixir** (`cratis_chronicle` on Hex).
- 🧪 **Go** (`github.com/cratis/chronicle.go`, pre-1.0).
- 🧪 **Python.** There's a baseline release on GitHub, but it isn't on PyPI, so you install from source. Main has moved well past that tag.

| Capability | .NET | TypeScript | Kotlin/Java | Elixir | Go | Python |
| --- | --- | --- | --- | --- | --- | --- |
| Event types, generations, schemas | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ (generation migrations not yet) |
| Append, append many, concurrency scopes | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Keyed append (`AppendOnce`) | ✅ | ✗ | ✗ (key on import only) | ✗ (key on import only) | ✗ (key on import only) | ✅ |
| Scheduled appends | ✅ | ✅ | ✅ | ✅ | ✅ | 🚧 |
| Complete or close a stream | ✅ | 🧪 | 🧪 | ✅ | ✅ | ✗ |
| Reactors with once-only and replay | ✅ | ✅ | ✅ | ✅ | 🧪 (effects can repeat) | ✅ |
| Reducers | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ active, 🚧 passive |
| Declarative projections | ✅ | ✅ | ✅ | ✅ | 🧪 | ✅ |
| Model-bound projections | ✅ | ✅ | 🧪 | 🧪 | 🧪 | ✗ |
| Graph projections | ✅ | ✅ | ✅ | ✅ | 🧪 (no graph read API) | ✗ |
| Read models: get, watch, snapshots | ✅ | ✅ | ✅ | ✅ | 🧪 | ✅ get, 🚧 watch and snapshots |
| Constraints | ✅ (with analyzers) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Decision reads (DCB) | ✅ | ✗ | ✗ | ✅ | 🧪 (needs a recent kernel) | ✗ |
| PII, compliance, encryption | ✅ | ✅ | ✅ | ✅ | ✅ | ✗ |
| Jobs | ✅ | ✅ | ✅ | ✅ | ✅ | ✗ |
| Rehearsals and branches | ✅ | ✅ | ✅ | ✅ | ✅ | 🚧 |
| Event seeding | ✅ | ✅ | ✅ | ✅ | ✅ | ✗ |
| Webhooks and store subscriptions | ✅ | ✅ | ✅ | ✅ | ✅ | ✗ |
| Imports | ✅ | ✅ | ✅ | ✅ | ✅ | not listed |
| Unit of work | ✅ | ✅ | ✅ | ✅ | ✅ (explicit owner) | ✗ |
| Testing scenarios | ✅ | ✅ | ✅ | ✅ | 🧪 | ✗ |
| OpenTelemetry | ✅ | ✅ | ✅ | ✅ | recipe only | ✗ |
| Framework integration | ASP.NET Core, Aspire | none | Spring Boot | none | none | plain asyncio |

🚧 in the Python column means it's on main but not in the tagged release. Each client has an honest page about its gaps: [where the clients differ](https://www.cratis.io/chronicle/clients/where-the-clients-differ/), [Python feature coverage](https://www.cratis.io/chronicle/clients/python/feature-coverage/), [Go parity](https://www.cratis.io/chronicle/go/parity/) and [Elixir limits and gaps](https://www.cratis.io/chronicle/clients/elixir/limits-and-gaps/).

What the integration packages give you:

- ✅ **ASP.NET Core.** One-call registration, namespace resolvers by header or subdomain, causation middleware, an identity provider, unit-of-work middleware and filters, a health check, OpenTelemetry and compliance registration.
- ✅ **Aspire.** A Chronicle resource with MongoDB, PostgreSQL, SQL Server or SQLite, TLS and encryption certificates, and Azure Key Vault or HashiCorp Vault.
- ✅ **Testing.** In-process scenarios, assertions and in-memory artifacts, plus xUnit fixtures that run the kernel in a container, in process, out of process or on Orleans, a `ChronicleWebApplicationFactory` and an event-append collection.
- ✅ **The embedded Workbench**, hosted inside your own app.
- ✅ **81 Roslyn diagnostics with 6 code fixes**, covering event-type hygiene, reactor and reducer signatures and purity, declarative projections and constraints, model-bound mapping, PII and encryption misuse, event-type migrations, batch observers, graph views, scenario misuse and DCB concurrency scopes.
- ✅ **Kotlin Spring Boot starter.** Auto-configuration, properties, artifact activation through beans, namespace resolvers (fixed, header, subdomain, authentication), and identity, causation and unit-of-work filters.


## Arc: the application framework

[Arc](https://www.cratis.io/arc/) is where commands, queries and the HTTP contract live. The .NET implementation is the reference, on NuGet and npm, and everything in this section is ✅ unless it says otherwise.

### Commands

- ✅ **Model-bound commands.** A `[Command]` record with a public `Handle()` becomes an HTTP endpoint that is validated, authorized and proxied, without a controller. Services are injected straight into `Handle()`, so the record stays pure data.
- ✅ **Controller-based commands.** ASP.NET Core MVC actions can act as commands that return `CommandResult`, keeping MVC routing and binding.
- ✅ **`Provide` before `Handle`.** Load the inputs a decision needs first, short-circuit if needed, and keep the decision itself testable.
- ✅ **Several return values.** A handler can return events, a response value and side-effect values together, as tuples or `OneOf` alternatives, and Arc routes each one. Response value handlers consume the values that don't go to the client.
- ✅ **Command context, filters and execution scopes.** `CommandContext` carries metadata, key, values and the chosen response. Filters run shared checks, with availability and authorization always first. Execution scopes time a command or coordinate resource lifetimes after the response.
- ✅ **The command pipeline from code.** Run commands from background jobs and services with the same validation and authorization.
- ✅ **Validate without executing.** `POST <route>/validate` runs authorization and validation only, for pre-flight form feedback. Malformed JSON comes back as a validation result, after authorization, never as a 500.
- ✅ **Generated values.** Server-owned identifiers, codes and secrets arrive as `Handle` parameters instead of being trusted from the client.
- ✅ **Command operations.** Side effects are returned as operations, executed in order and compensated in reverse when that's possible. An operation can be backed by a Screenplay system ability, and there is a guide for moving a service write into an operation.
- ✅ **Transactional commands.** Chronicle events and transactional appends commit as one batch, and other writes coordinate through operations.
- ✅ **Validation severity.** Information, Warning and Error results, with warnings confirmed by the caller through a header.
- ✅ **Context values.** Values the model provides, like "the vessel being viewed", readable in handlers, performers, policies and validators.
- ✅ **Exception response mapping.** Map exceptions to safe statuses, stable public error codes and `Retry-After`, without leaking details.

### Queries and live queries

- ✅ **Model-bound queries.** Public static methods on a read model become query endpoints with generated clients, with `[RequireQuery]` if you prefer explicit selection. Controller-based queries are there too.
- ✅ **The HTTP `QUERY` method.** Arguments can travel in a `QUERY` body as well as a GET query string.
- ✅ **Paging and sorting.** Return `IQueryable` and Arc pages, sorts and counts, provider-aware.
- ✅ **Observable queries.** Return an observable and the client gets live updates over SSE, WebSocket or polling. A hub multiplexes many subscriptions over one connection, with revisions and transfer modes.
- ✅ **Change-stream deltas.** Live collections send snapshots or added, replaced and removed deltas with stable item identities.
- ✅ **Emission guards.** Access is re-checked before each update goes out: allow, suppress or end the subscription.
- ✅ **Query health feed.** `/.cratis/queries/health` lists the hub's subscriptions behind configurable authentication.
- ✅ **Read-model interceptors and renderers.** Transform snapshots and emissions, which is how PII release works on queries.
- ✅ **Application calendar.** Resolve local dates in an IANA time zone, and re-evaluate live results when a clock boundary passes.

### Validation

- ✅ **DataAnnotations and FluentValidation**, discovered for commands and queries, with structured failures.
- ✅ **Concept validators.** One rule for a `ConceptAs<T>` applies everywhere the concept is used.
- ✅ **Rules shared with the client.** The supported subsets end up as generated TypeScript validators.
- ✅ **MVC model state** checked before controller actions, and **`[FromRequest]`** to bind JSON, route and query into one validated model.
- 🧪 **`[IgnoreValidation]`** to opt one member out. Marked Partial.

### Security, identity and tenancy

- ✅ **Authorization attributes** for roles, policies and schemes on commands, read models and query methods, enforced by the pipeline even outside HTTP. Roles can be declared as types, and an authorization manifest lists who may do what.
- ✅ **Authentication without ASP.NET Core** in Arc.Core, plus **Microsoft identity platform (EasyAuth)** principals with explicit ingress trust.
- ✅ **Signed forwarded identity.** v1 binds identity headers to method and path with HMAC-SHA256. v2 is an ES256 envelope with covered headers, authenticated TLS and replay protection, with public test vectors and a generator tool.
- ✅ **Acting on behalf of.** Verify an on-behalf session forwarded by AuthProxy, authorize as the represented user, and keep both identities in Chronicle causation.
- ✅ **Verified callers, Kubernetes workload callers and capability hosting.** Signed browser callers, projected service-account tokens on a capability port, and dedicated ports that require verified callers and record capability causation in Chronicle.
- ✅ **Endpoint groups.** Serve internal commands and queries on their own local ports, with route prefixes and proxies per group.
- ✅ **`/.cratis/me` and identity details.** App-specific details for the frontend, replacing the old identity cookie, and `IIdentityProvider` to read or change them.
- ✅ **Development principals, users and tenants.** Simulate users and roles with local headers on a loopback-only dev host, and feed `/.cratis/users` and `/.cratis/tenants` to dev tooling.
- ✅ **Tenant resolution.** Fixed, header, query, claim or your own strategy, with storage deciding where data goes.
- ✅ **Personal access tokens.** A resource-local PAT module with a trusted store, recovery authority, policy and a refusal suite every adapter must pass. **PAT audit with Chronicle** records audit events and an owner listing, and is explicitly audit-only.
- ✅ **Secure defaults.** Forwarded-header trust and discovery access are locked down by default, and there's an upgrade guide for older applications. Introspection endpoints have a production access policy.
- ✅ **Connection resolution contract.** A language-neutral REST contract for resolving per-tenant storage connections for Arc and Chronicle, with an Azure package.

### Availability

- ✅ **An availability engine.** Refuse commands and queries for parts of the app that aren't available to a tenant, user or system, and tell the client why.
- ✅ **Audiences** from tenant, user and system grants, **gate expressions** (for, when, with) with three-valued results and reasons, and **context values** at application, module, feature and slice level, resolved once per request.
- ✅ **Suspending parts.** Suspend and resume a module, feature, slice or part for a tenant, user or system, without declaring anything first.
- ✅ **Typed declarations and a manifest.** Availability is readable as data through `IAvailabilityManifest`, and a shared manifest JSON format with test vectors lets the other language ports evaluate the same thing.
- ✅ **Overrides** in layers, which is what rehearsals use.
- ✅ **One declaration, three surfaces.** Unavailable parts are refused over HTTP, hidden in React, and disappear from MCP tool lists.

### Rehearsals

- ✅ **Declare, select, configure and audit rehearsals.** Covered in detail in the rehearsals section above: who may select them, granted audiences, suspended parts, per-rehearsal configuration, MongoDB and EF Core overlays, and an audit of every selection and override.

### MCP

- ✅ **[Arc MCP](https://www.cratis.io/arc/backend/csharp/mcp/).** Your existing commands and queries become Model Context Protocol tools that keep validation, authorization and tenancy. There's a quick start with a personal access token.
- ✅ **Opt-in exposure.** Choose what becomes a tool, with read and write scopes and a startup tool catalog.
- ✅ **Gated by default.** MCP is served only to verified callers, authorized through verified callers, PATs or forwarded identity.
- ✅ **An audit log** of which agent called which tool, for whom, and with what outcome.
- ✅ **A capability manifest** (`screenplay-capability-manifest/1`): a versioned allowlist of the operations agents may reach.
- ✅ **The advanced bits.** Curated tool sources, tool authorizers, session authority, an Origin allowlist, client connection guides, MCP Inspector and troubleshooting.

### Proxies, OpenAPI and the HTTP contract

- ✅ **[Generated TypeScript proxies](https://www.cratis.io/arc/backend/csharp/proxy-generation/).** Built from the compiled C# at build time, so the frontend's contracts come from the backend: commands, queries with React hooks, paging and observable variants, type mapping for enums, collections, concepts and derived types, and typed identity details.
- ✅ **Configurable.** Namespace roots, routing, slice location, exclusions, the `.proxy` suffix, interfaces, library mode, assembly-to-npm mappings. Stale proxies are found and cleaned up through inline metadata.
- ✅ **Slice location** (module, feature, slice) available in backend contexts and in proxies through `useSliceContext`.
- ✅ **OpenAPI** transformers for concepts, enums, commands, queries and `[FromRequest]`, Swashbuckle filters, and a basic `MapOpenApi()` for the lightweight host.
- ✅ **A language-neutral HTTP contract.** Routes, headers, envelopes, statuses, identity and validation, written down as the spec every Arc port implements.

### Hosting, configuration, telemetry and localization

- ✅ **Two hosts.** The ASP.NET Core host, and Arc.Core for running pipelines in a console or worker with `HttpListener`, no ASP.NET Core and no event store, with static files and an SPA fallback.
- ✅ **`ArcOptions`** from appsettings, environment or code, with a full key reference, minimal setups with and without Chronicle, and the **`Cratis` meta-package** that registers Arc, the Chronicle client and a header-based identity adapter in one call.
- ✅ **Native responses** with `[AspNetResult]`, and invariant culture defaults.
- ✅ **UI-language negotiation.** Validation messages negotiate their language separately from formatting culture, with a Norwegian locale package and ICU catalogs.
- ✅ **OpenTelemetry** with stable span names, outcome tags, durations and MongoDB meters, plus `X-Correlation-ID` propagation.
- ✅ **A guide for coming from MediatR and MVC.**

### Arc and Chronicle together

- ✅ **Return events from a command.** They're appended only when the command succeeds.
- ✅ **Event source definitions and routing.** Typed definitions share stream names and append policies, with scenarios per entity, owner, period and process. Fresh identifiers never extend an existing history.
- ✅ **Event tags, completing streams, stream decisions and concurrency scopes** straight from command metadata.
- ✅ **Occurrence commands with receipts.** A redelivery reuses the recorded outcome.
- ✅ **Causation recording** that keeps `[PII]` and `[NotAudited]` values out.
- ✅ **Compliance subjects and PII release.** Choose whose key encrypts the events, and release values on supported queries.
- ✅ **Read protection, on by default.** Command reads are guarded so a decision on stale state is refused. Off, Measure and On modes, a Measure report for adoption, certified validators and protected key accessors.
- ✅ **Read models injected by key** from Chronicle, EF Core or MongoDB, with failures surfaced as validation, authorization or configuration errors.
- ✅ **Aggregate roots**, for deciding from one entity's history.
- ✅ **Reactors that return commands**, so follow-up work is validated and authorized through Arc.
- ✅ **Tenant to namespace mapping.**
- ✅ **Event sourcing one slice at a time.** Move one slice from database writes to events while the query and React contracts stay the same. And Arc works fine without event sourcing, with the same commands, queries and proxies.

### Persistence

- ✅ **MongoDB.** Injectable collections, class maps, convention packs, serializers, naming policies, tenant databases, connection resolution, named sinks for reading a Chronicle sink on another server, a shared change-stream watcher, and GeoJSON. Typed reads of Polygon are documented as currently failing.
- ✅ **Entity Framework Core.** Pooled contexts for SQLite, PostgreSQL and SQL Server, `BaseDbContext`, concept, Guid, JSON, point and polygon conversion, read-only query contexts, upserts, migration helpers, per-tenant connections and observed query results.
- ✅ **Neo4j.** Tenant-aware graph sessions, concepts in Cypher, Chronicle graph views read through `IGraph`, and test substitutes.

### Testing, analyzers and the event model from code

- ✅ **Command and query scenarios** that run the pipeline in process, Chronicle command scenarios with an in-memory event log, and a `Cratis.Testing` umbrella.
- ✅ **[Analyzers](https://www.cratis.io/code-analysis/).** 18 documented ARC rules and 38 ARCCHR rules with code fixes. They catch things like unsupported query return types, missing `[Command]`, generated-value misuse, reactors that bypass the pipeline, secret-like command properties written to the log, unsafe immediate appends and gaps in read-protection coverage. `Cratis.CodeAnalysis` bundles them.
- ✅ **Screenplay from C#.** Emit a `.play` document from your source to review the event model, with diagnostics for what stays in code.
- ✅ **An embedded event model.** Embed the generated documents and browse a read-only event-model board inside your app, no separate server.

### Arc in other languages

Every port publishes its own evidence-linked parity table, and they all implement the same HTTP contract and emit the same TypeScript proxies. That means the React side doesn't care which backend it talks to.

- ✅ **[Arc for TypeScript](https://www.cratis.io/arc/backend/typescript/getting-started/)** (on npm). `@command()` commands with `@field`, or `defineCommand` with Zod; the validate route, `provide()`, execution scopes; validators, severity and shared rules; authorization, JWT bearer, EasyAuth, signed forwarded identity v1, v2 and v3, on-behalf forwarding and `/.cratis/me`; introspection and OpenAPI 3.1; Express 5, Fastify 5, Hono 4 and a standalone Node host. It doesn't claim identical behaviour to .NET everywhere.
  - 🧪 Marked Bounded: artifact discovery, command operations, read models by key, model-bound queries, observable queries, tenancy and rehearsals, the proxy generator, the ESLint plugin, MongoDB and Drizzle (with PostgreSQL NOTIFY observation), testing scenarios, telemetry and `@cratis/platform`. The Chronicle package is published but described as experimental.
- ✅ **[Arc for Kotlin and Java](https://www.cratis.io/arc/backend/kotlin/)** (on Maven Central). Model-bound commands and queries through KSP and a Gradle plugin, a Spring Boot starter, coroutines and Java async, multi-returns, live queries, `QUERY`, Spring Data `Pageable`, validation, authorization, tenancy, availability, Spring Data JPA and MongoDB, Chronicle integration, OpenAPI 3.1, observability, testing, KSP diagnostics, binary-compatibility baselines and TypeScript proxies.
  - 🧪 Signed forwarded identity (off by default) and rehearsals are Partial.
  - 🚧 Scheduling an event in the same append as a command's events is on main, not yet released.
- 🧪 **Arc for Go** (pre-1.0). Pipelines, model-bound commands and queries, filters, scopes, severity, live queries with hub, guards and change streams, availability, the `arc-vet` analyzer, UI-language vectors, chi, echo and gin recipes, JWT, CORS and CSRF, and an OpenTelemetry recipe. Partial: rehearsals, command operations, aggregates, `arc-gen` (TypeScript proxies, OpenAPI and Screenplay export) and the Chronicle and MongoDB modules, which have no published version yet.
- ✅ **Arc for Elixir** (on Hex). Commands, queries, validation, concepts, authorization, tenancy, localization, Phoenix and Plug hosting, LiveView, React proxies, the event-model explorer, availability (without the grant-all switch or MCP filter), rehearsals and ARCE analyzers. 🧪 MongoDB support exists but isn't on Hex.
- 🧪 **Arc for Python** (install from git, not on PyPI). Commands, queries, live queries, validation, concepts, DI, tenancy, authorization, introspection, proxies, rehearsals, availability, MongoDB, Chronicle, an event-model explorer and testing. No OpenAPI, MCP, command operations, own telemetry, or live queries over Chronicle read models yet.

| Capability | C# | TypeScript | Kotlin/Java | Go | Elixir | Python |
| --- | --- | --- | --- | --- | --- | --- |
| Model-bound commands | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Command operations | ✅ | 🧪 | ✗ | 🧪 | ? | ✗ |
| Aggregate roots | ✅ | 🧪 | ✗ | 🧪 | ? | ? |
| Model-bound queries | ✅ | 🧪 | ✅ | ✅ | ✅ | ✅ |
| Observable queries | ✅ | 🧪 | ✅ | ✅ | ✅ (LiveView too) | ✅ (not over Chronicle) |
| Validation and client rules | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Authorization | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Tenancy | ✅ | 🧪 | ✅ | ✅ | ✅ | ✅ |
| Availability | ✅ | ? | ✅ | ✅ | ✅ | ✅ |
| Rehearsals | ✅ | 🧪 | 🧪 | 🧪 | ✅ | ✅ |
| MCP serving | ✅ | ✗ | ✗ | ✗ | ✗ | ✗ |
| OpenAPI | ✅ | ✅ | ✅ | 🧪 | ? | ✗ |
| TypeScript proxies | ✅ | 🧪 | ✅ | 🧪 | ✅ | ✅ |
| Event model from code | ✅ | n/a | ✗ | 🧪 | ✅ | ✅ |
| Relational storage | ✅ EF Core | 🧪 Drizzle | ✅ JPA | ✗ | ? | ? |
| Chronicle integration | ✅ | 🧪 | ✅ | 🧪 | ? | ✅ |
| Testing scenarios | ✅ | 🧪 | ✅ | ✅ | ✅ | ✅ |
| Analyzers | ✅ Roslyn | 🧪 ESLint | ✅ KSP | ✅ arc-vet | ✅ ARCE | ? |
| Package registry | NuGet, npm | npm | Maven Central | Go proxy | Hex | git only |

✗ means absent today. ? means we haven't verified it, so don't read anything into it.


## Fundamentals, Specifications and Architecture

- ✅ **[Fundamentals](https://www.cratis.io/fundamentals/) for .NET** . `ConceptAs<T>` value types that serialize as primitives across JSON, BSON, EF, OpenAPI and proxies; convention-based dependency injection; type discovery with a compile-time source generator; `Result`, `Option` and `Catch`; generated values (strategies, patterns, secrets and tokens, SHA-256, test helpers); Point, LineString and Polygon; serialization for derived types, complex-key dictionaries and `DateOnly`/`TimeOnly`; strongly typed metrics and traces through Roslyn source generators; shared OpenTelemetry defaults; library guidance.
- ✅ **Fundamentals for TypeScript.** `ConceptAs`, `Guid`, `DateOnly`, `TimeOnly`, `TimeSpan`, property-path proxies, `ValueMap`, a JSON serializer, `@field`, derived types and geospatial, plus `@cratis/eslint-config` presets.
- ✅ **Fundamentals for Go** (.NET-wire scalars and correlation context, with enum and dictionary-key compatibility corpora. 🧪 Typed concepts, naming policies and dependency injection with constructor planning are Partial, and 🚧 constructor-plan preflight docs are on main.
- ✅ **Fundamentals for Kotlin and Java**. `ConceptAs<T>`, `CorrelationId`, generated values, `Result`/`Catch`, derived types, naming policies and Jackson modules. 🧪 Its docs aren't on cratis.io yet and are being reworked.
- ✅ **[Specifications](https://www.cratis.io/specifications/)**. Given/When/Then for xUnit, xUnit v3, NUnit, NUnit 5 and TUnit, and a native runner on Microsoft.Testing.Platform with a console tree, Markdown, JSON and GitHub-summary reports and phase timings. Guides for running fast (sharding, filtering), structuring specifications and integration specifications, bundled analyzers and a 5.0 upgrade guide.
  - 🧪 Shared resources with isolated leases are experimental.
  - 🚧 .NET 11 support is on main.
- ✅ **Architecture rules.** `Cratis.Architecture.CodeAnalysis` has 26 rules: exception naming, no built-in exception types, no regions, `LoggerMessage` logging, no `IServiceProvider` injection, no `async void`, no blocking on async, no test types in production, namespace and folder alignment, no `Async` postfix, Fundamentals traces and metrics, and more.


## Frontend, identity and the building blocks for products

Arc's generated proxies are where the frontend starts, and everything in this section builds on them. There's a React component library that binds straight to commands and queries, a UI model that isn't tied to React, an edge gateway and an authorization server, and the product parts every SaaS ends up writing: licensing, audiences, support, announcements, email and payments. These repos move at different speeds, so the status marks are per item.

### Components: React UI that knows Arc

`@cratis/components` is on npm, together with its renderer adapters, conformance kit, migrator and ESLint plugin. Everything here is ✅.

- ✅ **Its own markup.** The current API replaced the PrimeReact-backed one with DOM, styling parts and public types that Components owns. React Aria handles focus, collections, dates and overlays underneath, and there's no PrimeReact peer. The previous line stays in maintenance for security-critical fixes, with no end date set.
- ✅ **A setup-only root.** The root exports only `CratisComponentsProvider` and its configuration helpers, and every component family is a subpath import, so bundles stay small. Capability profiles (Foundation, Advanced React, Spatial) group the subpaths by what they pull in. Only `Canvas` and `PivotViewer` import `pixi.js`.
- ✅ **Tokens, styles and theme as separate CSS.** Semantic `--cratis-*` variables, structure without a reset or Preflight, and a theme with dark mode and forced colours. You map your design system onto the tokens instead of fighting the CSS.
- ✅ **Localization and formatting.** A message catalogue, `LanguageSelector`, an `ArcComponentsProvider` that follows Arc's locale, and shared value formatting for displays.

You choose the skin, and the behaviour stays the same:

| Renderer | Presentation |
| --- | --- |
| Built-in | Semantic native HTML with React Aria, no adapter needed |
| `@cratis/components.mui` | MUI 9 |
| `@cratis/components.primereact` | PrimeReact 11, plus paginator and dialog |
| `@cratis/components.primereact10` | PrimeReact 10, plus paginator |
| `@cratis/components.designsystemet` | Designsystemet, the Norwegian public-sector design system |

- ✅ **Nine stable slots.** An adapter reskins button, icon button, text input, text area, checkbox, radio, switch, progress and surface. Dialogs, dropdowns, date pickers, tables, focus and keyboard behaviour stay in the core, so they work the same whichever skin is on.
- ✅ **A contract for adapter authors.** Renderer ABI manifests version the contract, each adapter release peers on exactly its own Components release, and the dev-only `@cratis/components.conformance` kit proves behaviour, parts, state, SSR and accessibility. Eight architecture decision records explain where the boundaries are and why.

### Components: forms and data from Arc

- ✅ **CommandForm and AutoCommandForm.** Bind fields to a command's generated proxy, or let the form build itself from the command's property descriptors through a type-to-field registry. There are 17 field types, from calendar, chips and colour picker to rating, slider and toggle switch.
- ✅ **CommandDialog, CommandStepper and StepperCommandDialog.** Run one command in a dialog without leaving the page, or collect it over several steps, inline or in a modal, and execute it from the last step.
- ✅ **DataTables and DataPage.** `DataTableForQuery` and `DataTableForObservableQuery` render query results, live for observable queries, and `DataTableCore` renders local arrays. DataPage turns a generated query into a list-and-detail screen: a paged table, and the selected row's actions and details beside it.
- ✅ **FilterPanel and QueryStatus.** Narrow a data view by choices, ranges and dates, and show the state of a query.
- ✅ **PivotViewer.** Explore a collection as cards, with dimensions, filters, search and details, and a guide for keeping it fast.
- ✅ **TimeMachine.** Browse version snapshots and the events behind them on a timeline. It fits event-sourced history naturally.
- ✅ **ObjectContentEditor and ObjectNavigationalBar.** Inspect JSON as a property table, edit its top-level values, and keep a breadcrumb back to the root while you drill into nested objects.

### Components: everyday controls and authoring surfaces

- ✅ **The basics.** Dialog, ConfirmationDialog and BusyIndicatorDialog, an app-wide notification queue you can use from plain modules, display elements for status, identity, progress and loading, Dropdown and Menu, and common controls such as combobox, date picker input, number input, icon, page, form element, action menubar and error boundary.
- ✅ **Canvas.** A pan-and-zoom board with a minimap, regions, notes, chat bubbles and messaging, with Toolbar and FloatingToolbar for tool palettes and per-item actions.
- ✅ **Chat.** Topic-based conversations beside the main view, with mentions, emoji and actions. `ChatSidebarForObservableQueries` binds it to two observable queries.
- ✅ **ComponentPicker.** The user points at a rendered component, and the app can attach feedback to it or propose a change. Showrunner Notes uses it.
- ✅ **Editors.** SchemaEditor for JSON Schema properties without hand-written JSON, ConfigurationEditor for component settings, IconPicker over an icon catalogue the app supplies, and MarkdownEditor.

### Components: tooling

- ✅ **`@cratis/eslint-plugin-components`.** Rules such as `no-root-barrel-import`, `no-hooks-in-view-model`, `onbeforeexecute-must-return`, `no-react-in-kernel` and `no-inert-button`, with opt-in rules against literal colours and inline CSS variables.
- ✅ **`@cratis/components.migrator`.** A codemod from the previous API to the current one for subpath imports, Button props and event callbacks, run with npx or dlx.
- ✅ **Storybook for every renderer** and a step-by-step tutorial.

### Scene: a UI model that isn't tied to React

Scene is on npm and NuGet. It belongs to the model-first layer alongside Screenplay, which we still call experimental, so everything here is 🧪 for now.

- 🧪 **A records-only UI model.** `Cratis.Scene.Model` and `@cratis/scene.model` describe screens, layouts, templates, forms, contribution points, profiles, themes and packages without any React, DOM or CSS vocabulary.
- 🧪 **One engine in C# and TypeScript.** `Cratis.Scene.Engine` and `@cratis/scene.engine` resolve packages and component names, order dependencies, evaluate layouts and size classes, aggregate contributions and check theme compatibility.
- 🧪 **A React renderer.** `@cratis/scene.react` implements the engine's renderer contract. Native and desktop renderers are designed as siblings, but none ships.
- 🧪 **UI profiles and packages.** A profile lists packages in priority order to resolve abstract component names. Packages are component libraries, styling, blueprints or icon libraries, with declared and ordered dependencies, and the host decides which bundles may run and which assets load.
- 🧪 **Behaviour in the model.** Binding resolution names where a value comes from, guarded actions pick the first command whose condition matches the selected item's state, and command responses are modelled. Command-form geometry and component anatomy are documented contracts.
- 🧪 **A Screenplay bridge.** `Cratis.Scene.Screenplay` converts `.play` text to a Scene document and back.
- 🧪 **Packages for Components, PrimeReact and Tailwind.** `@cratis/scene.components` exposes Components' Arc composites as Scene components, `@cratis/scene.primereact` maps abstract names to PrimeReact and supports live theme switching, and `@cratis/scene.tailwind` brings styling and themes. Icon libraries use `{library, key, variant}` references, and conformance specs cover every package registry.

### Scene: blueprints

- 🧪 **The default blueprint.** App-shell layouts, screen and dialog templates and slot components, with eight shell menu modes you can switch at runtime.
- 🧪 **One vocabulary for nesting.** Layouts, screen and dialog templates, regions and slots, outlets, a root template, placement and template sets.
- 🧪 **Checks before a click.** Navigation diagnostics catch destinations that name a missing slot, a renamed screen or a screen inside itself. Each template states its compatibility, author and obligations.
- 🧪 **Sample data and a preview host**, so you can see screens before a backend exists.
- 🧪 **Fifteen business blueprints** on npm: administration, approvals, bookings, catalog, contracts, crm, customer-portal, hr, inventory, invoicing, orders, project-tracker, ticketing, vendors and work-orders.
- 🧪 **`@cratis/scene.blueprint.components`.** Arc-bound templates built from Components composites: data list, command form and master-detail.
- 🧪 **Ship your own.** An authoring guide, and a fixture that proves a third-party blueprint can be built from public packages only.

### Scene: editing and design

- 🧪 **Deterministic edits, validated on the server.** Inherited content is locked, and a screen configures only what its template exposes. C# applies the same edits.
- 🧪 **`@cratis/scene.editor`.** A screen editor, a UI profile designer, a template browser and picker, an app preview and a design-system editor.
- 🧪 **One extension contract.** `@cratis/scene.extensions` defines React and mount extensions, an `ExtensionContext`, hooks and slot composition, and the same contract works in previews and in the tools that host Scene.
- 🧪 **Scene Design.** A catalogue and a set of operations (add a screen, insert, set, move, link, variations, tweaks, refuse) over screen sets and storylines. A design session is stored as Chronicle events with a reducer, and the TypeScript and C# stacks run the same fixture corpus.
- 🧪 **AI that can only write what's allowed.** `Cratis.Scene.Design.AI` lets a model read the catalogue and write checked screens, variations, tweaks and design-system proposals, or go from a sketch to a screen. When it can't do something, it refuses and offers alternatives.
- 🧪 **A design canvas.** `@cratis/scene.design.react` lays artboards along storylines, with a chat bar, history, comment pins and direct manipulation. A design-system starter expresses the default design system as Screenplay.

### AuthProxy: identity at the edge, by configuration

AuthProxy is the `cratis/authproxy` image on Docker Hub. You configure it through the `Cratis:AuthProxy` section or environment variables, and write no code. Everything here is ✅.

- ✅ **Sign-in.** OIDC with Entra ID, Google, GitHub, Apple or a custom provider behind a provider-selection page, sign-in with an e-mailed code, and OAuth 2.0 and JWT bearer for machines.
- ✅ **Bearer hardening.** Opt-in DPoP on bearer routes with a Redis replay store, and token exchange, off by default.
- ✅ **Provider token grants.** Background work can act as the user at their identity provider.
- ✅ **Authorization** by role, group, or GitHub organisation and team claim, or by roles from Identity's role authority endpoint.
- ✅ **Tenancy.** Resolve the tenant from host, subdomain, claim, route, a selection page or a fixed value, verify it remotely, and forward it as `x-cratis-tenant-id`.
- ✅ **Identity enrichment and signed forwarding.** AuthProxy calls `/.cratis/me` for admission and a readable identity cookie, and signs the identity it forwards to the app.
- ✅ **Invitations and a lobby.** Signed JWT invitations, invitation token keys, create-organisation and join-organisation flows, and a choice of invitation provider.
- ✅ **Account journeys.** Credential linking to prove an extra login, account hand-off from another app, on-behalf sessions where support acts for a user while signed in as themselves, and fresh authentication for operations that need a recent sign-in.
- ✅ **Rehearsals.** The user selects a rehearsal and availability overrides, the app confirms, and any rehearsal headers the caller sends are stripped.
- ✅ **Capability-based admission**, which answers nothing to unknown callers.
- ✅ **Routing.** Public surfaces, webhooks, denied paths, gRPC services, and one proxy in front of several hosts.
- ✅ **Operations.** Trusted proxies, backend TLS, data protection, failed sign-in handling, sign-in notifications, error pages, search indexing, well-known pages, telemetry and a management listener.
- ✅ **Hosting.** `Cratis.AuthProxy.Aspire` for Aspire, and guides for Azure App Service and Container Apps.

### Identity: an OAuth 2.1 authorization server

Identity has a released `cratis/identity` image, and its Contracts and AccessControl packages are on NuGet. The `Cratis.Identity` module package isn't published, though, and the project itself says it publishes nothing until its specifications are locked. That makes it 🧪 here: you can run it, but we're not presenting it as a finished product yet.

- 🧪 **Built on OpenIddict 7.** Identity owns policy (accounts, clients, resources and consent), and OpenIddict owns the protocol.
- 🧪 **Strict flows.** Authorization code with mandatory PKCE S256, and no implicit, password or client-credentials grants. Native loopback clients follow RFC 8252: `127.0.0.1` and `[::1]` on ephemeral ports, and `localhost` is refused.
- 🧪 **Standards.** Resource indicators (RFC 8707) for audience-bound tokens, revocation (RFC 7009), introspection (RFC 7662), server metadata (RFC 8414), OIDC discovery and JWKS, and an opt-in subset of Client ID Metadata Documents for URL-identified public clients.
- 🧪 **Refresh tokens that rotate.** Reuse detection with a single winner, a failed redemption revokes the whole grant family, and every family has an absolute lifetime.
- 🧪 **Token exchange (RFC 8693, off by default) and device authorization**, so a trusted external token becomes a short-lived token for one resource and tenant, and phones, scripts and appliances can pair.
- 🧪 **A scope catalogue** for API and MCP scopes, and one sign-in for local MCP clients.
- 🧪 **Consent and tenants.** GitHub login keyed by the numeric id, so renames don't matter. Consent every time with a tenant picker, and a live, uncached tenant directory that the product answers on every consent, redemption and refresh. It fails closed.
- 🧪 **Connected apps** you can list and revoke through Arc, and consent, device, sign-out and refusal screens you can restyle or replace without rebuilding the image.
- 🧪 **A local development profile** with a loopback issuer and persisted dev keys, refused outside Development.
- 🧪 **Security material.** Documented fail-closed outage behaviour, an independent fence log that survives restoring the grant store and Chronicle (not on NuGet), and runbooks for edge keys, fence-log restore, shared hosts and the control plane.
- 🧪 **Specifications.** DPoP, PAT format, delegation, verified callers, forwarded identity v2, MCP authorization, access tokens and revocation, and the tenant model are signed off. Federation and the compromise matrix are still drafts.

### Identity: access control

- 🧪 **Roles the product declares.** A product declares its roles, what each carries, whether it's operator-only, and what every command and query requires. Only declared roles take effect. `Cratis.Identity.AccessControl.Declaration` declares them with Arc and reports them through the outbox.
- 🧪 **The operator side.** `Cratis.Identity.AccessControl.Authoring` assigns and withdraws roles and manages groups, hosted in any Arc and Chronicle app.
- 🧪 **Built-in and machine-caller roles.** `cratis-identity:access-administrator` and `cratis-identity:access-reader`, which product roles can carry.
- 🧪 **A role authority endpoint**, `GET /.cratis/access/{product}/me`, which AuthProxy consumes.
- 🧪 **Box Office as the tenant source.** Decisions for unknown tenants are refused, and whoever creates the tenant becomes its first administrator.
- 🧪 **UI packages** `@cratis/identity.access-control` and its React package, with an `/access/` shell. We haven't verified that they're on npm.

### Ante: invitations and onboarding

Ante is the lobby people pass through when they're invited or sign up. `Cratis.Ante.Contracts` is ✅ on NuGet. The service is 🧪: its image goes to GitHub's container registry rather than Docker Hub, and there's no Helm chart, only a reference Kubernetes manifest.

- 🧪 **Three journeys in one SPA.** Join a tenant, create a tenant from an invitation, or register yourself.
- 🧪 **Invitation tokens.** RS256, with a per-deployment issuer and audience, the host's invitation id as `jti`, and seven days' expiry by default.
- 🧪 **Attested exchange by default.** Signed AuthProxy assertions and a capability bound to the recipient. The legacy exchange is still there.
- 🧪 **Contracts through the outbox.** The host appends `UserInvitedToJoinTenant` or `UserInvitedToCreateTenant`, and Ante publishes the acceptance facts.
- 🧪 **Unique organisation names**, through a read model and an append-time constraint.
- 🧪 **Legal documents** from an inbox or from files, **branding** with a logo, a CSS URL and a server-rendered loading screen, and two languages.
- 🧪 **The first-invitation path is verified in CI.**

### Showrunner: the parts every product needs

Showrunner is on NuGet, with React packages on npm and its operator images on Docker Hub. Most parts are libraries that run in your app's own Arc and Chronicle process (the Stage Manager operator and the watchdog CronJob are the exceptions, they run in Kubernetes), and the parts talk to each other through Chronicle's outbox and inbox. Everything here is ✅.

| Part | What it does |
| --- | --- |
| **Box Office** | Licensing: catalog, offerings, entitlements, seats, metering, trials, checkout |
| **GuestList** | Audiences the operator grants, fed into Arc availability |
| **Usher** | Support: issue and error reports, conversations, time-boxed support sessions |
| **Notes** | Feedback, including pointing at the component it's about |
| **Marquee** | Announcements as banners or dialogs, per audience |
| **Cue** | Guided tours with optional voice-over |
| **Playbill** | Release notes with an unread badge |
| **Herald** | Application e-mail |
| **Payments** | A payment provider contract, with Mollie |
| **Stage Manager** | A Kubernetes operator that deploys products |
| **Operations watchdog** | Health checks and alerting |

### Showrunner: Box Office

- ✅ **Catalog and offering.** Offers and pricing, and a product that declares what it sells. A declaration that can't be sold stops the product.
- ✅ **Product integration.** `AddBoxOfficeProduct` links tenant registration and provisioning.
- ✅ **Entitlements** for seats, modules and allowances per tenant namespace. Modules own namespaces and refusals are enforced. Seats are assigned and released, an operation can require one, and the pool can shrink.
- ✅ **Metering and compute admission.** A daily close, overage, and concurrency worked out from facts.
- ✅ **Trials and suspension**, including read-only tenants.
- ✅ **Checkout and a customer portal.** Customers buy at the operator's checkout, and portal links are verified.
- ✅ **Audience routing and direct connection.**
- ✅ **Entitlements as availability conditions**, so a module someone hasn't bought simply isn't available.
- ✅ **React components** for entitlements, module filtering, trials, suspension, seats, usage and plans.

### Showrunner: GuestList

- ✅ **Operator-granted audiences** for tenants, users and systems. The newest decision wins, and grants survive a link outage.
- ✅ **`GuestList.Availability`** implements the Arc availability engine's `IAudienceSource`, reactively.
- ✅ **Reporting.** A product reports the roles it declares and what its model declares.

### Showrunner: the other parts

- ✅ **Usher.** Users report issues and errors and hold conversations with support, and support sessions run on time-boxed grants.
- ✅ **Notes.** A feedback button and component picker, giving, suggesting and withdrawing feedback, and a collecting side that runs in the same kernel or over HTTP.
- ✅ **Marquee.** Authored once, shown as a banner or dialog per audience, and acknowledged on every device.
- ✅ **Cue.** A tour is a script of sections, chapters and steps on one clock, with pluggable text-to-speech voice-over. It remembers who has taken a tour.
- ✅ **Playbill.** The `playbill-capture` GitHub Action captures release notes, they're embedded at build time and served at `/.cratis/playbill/v1`.
- ✅ **Herald.** Templates per kind and language, refuses to send an e-mail with holes in it, refuses SVG, and delivers over SMTP (MailKit) in the background with retries.
- ✅ **Payments.** `IPaymentProvider`, a Mollie implementation, subscriptions and webhooks.
- ✅ **Stage Manager.** Reconciles `Performance`, `Production` and `Understudy` resources, with Pulumi components.
  - 🚧 Further resource kinds exist as schemas, without reconciliation yet.
- ✅ **Operations watchdog.** Kubernetes checks, a second look before alerting to cut noise, re-alerts and escalation, Discord and e-mail channels, and a dead-man's switch.

### Lens: switch context from the browser

Lens is a browser extension for development hosts. Its publishing workflow is documented, but we haven't verified the store listing, so it's 🧪.

- 🧪 **Context switching.** Pick a user and tenant in the popup. The choice is kept per browser profile and reloads the app's tabs.
- 🧪 **A command and query catalogue.** Lens loads `/.cratis/commands` and `/.cratis/queries` into a namespace tree, so you can execute them with parameters and read the results.
- 🧪 **Header injection,** including WebSocket handshakes, so observable queries carry the context too. SSE isn't covered.
- 🧪 **Headers the app declares** through `GET /.cratis/context`, with variables like `{user.id}`, declared once with Arc's development context.
- 🧪 **Rehearsal and availability overrides** through `x-cratis-rehearsal` and `x-cratis-availability-overrides`.
- 🧪 **Safe by default.** Arc ignores forwarded identity unless `TrustForwardedIdentityHeaders` is on.

### Prologue: from a legacy system to an event model

Prologue is on Docker Hub as extractor, interpreter and receiver images, with `Cratis.Prologue.Contracts` on NuGet. Everything here is ✅.

- ✅ **Capture metadata, never rows.** The extractor reads SQL Server CDC (enabled automatically), PostgreSQL logical replication, an HTTP reverse proxy and an OTLP proxy, and records metadata, never row values. Query strings, identifiers and allowlisted telemetry values are part of that metadata.
- ✅ **An interpreter** that proposes an event model by heuristics, optionally refined by an LLM through the providers you configure, and writes it as an extraction result and a Screenplay `.play` file.
- ✅ **A workbench in seven steps:** Systems, Discover, Capture, Explore, Events, Model and Rebuild.
- ✅ **Shadowing.** Mirror live traffic to a rebuilt slice and report whether it accepts and refuses the same things. It copies eligible command bodies and compares acceptance or refusal, not full behavioural equivalence.

### Tools around the platform

- 🧪 **Narrator.** A VS Code explorer for Chronicle: stores, namespaces, event types, read models, observers, projections, paged events and schemas, across several contexts from `~/.cratis/config.json`. It's tagged, but its manifest still carries an early placeholder version and we haven't verified the marketplace listing.
- ✅ **Grip.** Builder images, the `Cratis.Grip.Contract` package and build kits for Axon, C# and Node.
- ✅ **Prompter.** Our documentation assistant on Discord. Hybrid BM25 and pgvector retrieval with a similarity cutoff, answers with citations through `/ask`, and `/issue` to file an issue once you agree.
- 🧪 **Montage** (Docker image). From a prompt to a plan, a voice-over, timing, a package and an MP4, rendered by a deterministic Canvas2D engine, with an editor built on Arc and Chronicle.
- 🧪 **Cast** (`@cratis/create-cast` on npm). A `cast.yaml` becomes an event-sourced profile site with a printable CV, a verified badge, `/cast.json`, `/resume.json` and `/llms.txt`.


## Modelling: Screenplay, Stage, Cratis Studio and generation

This is the newest part of the platform, and we want to be straight about it. The model-first layer (Studio, Screenplay, Stage) describes itself as experimental. Stage calls itself a sandbox, not a production runtime, and Screenplay's own FAQ says that syntax the compiler accepts is no promise that it will execute. In this section ✅ means the package, image or product is released and you can use it today. It doesn't mean we think you should run your business on it yet.

### One event model flows through everything

You can draw an event model on a board in [Cratis Studio](https://cratis.studio) or write it as `.play` text, and either way it's a Screenplay model. Studio boards export, import and sync to Git as `.play` files. The Screenplay compiler checks the whole application and produces one canonical Executable Semantic Model. Stage runs that model as a sandbox against a real in-memory Chronicle kernel, with an HTTP API, Scalar, default screens and your specifications, and its renderer turns the same model into Arc commands and queries, Chronicle events, projections and reactors, and a React frontend. It also works in the other direction. Generators read an existing Arc or Vogen codebase and propose a model, and Chronicle MCP can check a running store against the model. The compiler, CLI, editors, Stage sandbox and Cratis renderer are ✅ released. The Java renderer for Axon is 🧪 experimental, and the whole chain is still early.

### Screenplay: structure, types and values

- ✅ **The `.play` language.** An indentation-based language for describing a whole event-sourced application, from domain to modules, features and slices. There are no braces, on purpose, and a published EBNF grammar covers the core language, with separate grammars for PDL and CDL.
- ✅ **`domain`, imports and folder applications.** A file declares its domain, imports compose one model from many files, and a folder of `.play` files compiles as one application, so a large model can be split per module, feature or slice without repeating shared declarations.
- ✅ **Modules, features and four slice types.** `StateChange`, `StateView`, `Automation` and `Translate` mirror the Event Modeling columns.
- ✅ **Descriptions, comments and notation.** Single-line and fenced multi-line descriptions on any element, comments that survive printing (the printer normalises source, and preserving trivia is a workspace option), and a page explaining the few symbols the language keeps and why.
- ✅ **Structured values.** Objects and lists are written as indented blocks rather than JSON, in the same form for seeds, examples and fixtures.
- ✅ **`file <path>` references.** Link a model element to hand-written code. On an implementation, the file replaces the inline body.
- ✅ **Storylines.** A named, ordered user journey across modules, features and slices, for review and for stepping through on a board.
- ✅ **Model notes.** Questions, tasks and review context anchored to elements in a sidecar file, without changing behaviour.
- ✅ **Concepts and types.** Concepts are value types with value rules (they become `ConceptAs`), and types are the composite shapes events carry.
- ✅ **Compliance markers on concepts.** Mark a concept `pii` once, and the marker carries through to the generated `ConceptAs` and to Chronicle encryption and erasure.
- ✅ **Generated values.** Server-generated identities and references declared on the concept, with strategies, patterns and a guide to choosing one. They're never caller inputs.
- ✅ **Clocks and calendars.** `today`, `now`, `date of`, time zones, query calendars, overdue filters and repeatable clock givens for specifications.
- ✅ **Internationalization.** `$strings.<key>` references with a `.strings` companion file per locale.

### Screenplay: the write side and the read side

- ✅ **Events**, including public events, generations (versions) and inline events.
- ✅ **Commands.** Properties, validation, a `produces` block, handlers, responses and named rules.
- ✅ **Event sources and streams.** Business categories and streams, commands that route their events to a stream, and concurrency scopes.
- ✅ **Constraints.** Unique values, unique event occurrences and time-interval overlap, checked before an append commits.
- ✅ **Operations.** The external effects a command asks for, with execution and compensation intent visible in the model.
- ✅ **Systems, abilities and extension contracts.** A `system` names an outside business system and an `ability` is one thing it can do. Which extension realizes the ability is decided outside the model, and an extension's `contract.play` manifest lets the compiler type-check how the model uses it.
- ✅ **Contexts.** What a handler, performer, rule or policy is given: `provide` values and caller identity.
- ✅ **Seeding.** `seed` blocks of initial events per event source, for reference, demo or test data.
- ✅ **Read models and queries.** Keys, routing and sinks on read models. Queries have parameters, performers and a row tone that colours rows by derived status.
- ✅ **PDL, embedded.** Declarative projections from events into read models: from-event, from-every, from-all, joins, keys, property mapping, arithmetic, event context, removal and variants. It's the same PDL Chronicle uses.
- ✅ **Graphs.** A `graph` declares node labels, edge types and typed properties, built by graph projections.
- ✅ **Sinks.** Logical storage names, like `sink Reporting for readmodels`, that a deployment maps to MongoDB, PostgreSQL, SQL Server or Neo4j.
- ✅ **CDL, the Change Data Capture Language.** `capture` blocks in Translate slices turn external records, or another application's public events, into local events, with typed event keys.

### Screenplay: behaviour over time, security and compliance

- ✅ **Reactions and triggers.** Follow-up behaviour on an event or a named application signal: append a fact or run a command.
- ✅ **State machines and workflows.** A lifecycle stage derived from recorded events, and durable multi-step processes that wait for events or a human approval.
- ✅ **Policies, roles and groups.** Named authorization rules. Declared roles mean a policy with a misspelt role is flagged at compile time (as warning `PLAY1227`, unless you promote it to an error), and groups give membership-based checks.
- ✅ **Personas.** The roles that interact with the application, used by screens, specifications and coverage checks.
- ✅ **Authentication, identity and onboarding.** Sign-in providers, extra caller identity details with exactly one source each, signup, invitations, required terms and email templates.
- ✅ **Environments.** Named configuration values a host must supply, like client registrations, mail servers and credentials, so one model runs in test and in production.
- ✅ **Availability.** Whether a part of the application exists at all for a tenant, user or system, kept separate from authorization.
- ✅ **Rehearsals.** A stage inside the production deployment with its own configuration, availability preset and data, selected per request by an authorized caller.
- ✅ **Processing purposes.** Record why personal data is used, and get a GDPR Article 30 processing inventory and DPIA prompts out of the model.
- ✅ **The `agents` block.** An explicit allowlist of the commands and queries an AI agent may discover and call. Being exposed never grants authorization.

### Screenplay: screens and specifications

- ✅ **Screens at three levels of abstraction**, from intent to concrete components, with a capability matrix.
- ✅ **Layouts and screen templates.** Reusable structure, with `arrangement flow|freeform` slot positioning per size class.
- ✅ **Forms, navigation and interactions.** Command input forms, navigation targets, and `on` blocks that open a dialog, run a command, refresh, or pick between guarded `when … execute` alternatives.
- ✅ **Outlets and contributions.** Templates declare outlets, and modules and features `contribute to` them without a central list.
- ✅ **Action subjects.** `for item` row actions with advisory row-menu placement.
- ✅ **UI profile, design system and theme.** Shell, root template, appearance and packages (React Aria by default, PrimeReact as an option), design modes, tokens, component composition, product vocabulary, and theme values for the tokens.
- ✅ **Sample data.** Named packs of representative rows, so screens can be designed before a backend exists.
- ✅ **Specifications.** Given/When/Then scenarios with tables, typed examples, persona callers, `then denied`, execution scope and syntax-only forms.
- ✅ **Sub-languages and inline code.** PDL and CDL are built in, and inline language tags like `java` or C# hold target-native bodies.

### Screenplay: compiler and libraries

- ✅ **The C# compiler (`Cratis.Screenplay`).** It has the final word on whole-application validation and on whether a model is ready to execute.
- ✅ **The Executable Semantic Model (ESM).** Canonical JSON, frozen per `schemaVersion` and readable from Node, Java, Python and Go. It's the contract renderers and Stage consume.
- ✅ **Admission.** "It compiles" and "it fits a supported executable model" are separate verdicts, and unsupported behaviour never counts as passing.
- ✅ **Diagnostics with stable `PLAY` codes**, with quick-fix repairs.
- ✅ **Completeness checks.** Opt-in checks for data bindings, input surfaces, field origins, query keys, event consumers, navigation, personas, privilege, enum pinning and purposes.
- ✅ **Migration.** A major version retires old forms with an error that names the replacement, and `screenplay migrate` rewrites them.
- ✅ **Printer, typed AST and visitors.** Syntax tree to canonical `.play` text, a typed AST with compatibility rules for tools, and `ScreenplaySyntaxWalker` and root visitors.
- ✅ **Model comparison and observation comparison.** A structural diff between two models, and a comparison of a compiled model against a snapshot of a running system's registrations, counts and subscriptions. The library itself does no IO.
- ✅ **Value-rule and concept check APIs** for editors.
- ✅ **Workspace transport, API description and UI contract.** A canonical JSON envelope for a workspace, the model's commands and queries exported as an HTTP API description for clients or other stacks, and a written contract for what of a screen reaches Scene and Stage.
- ✅ **Interoperability contracts** that separate syntax tools, source adapters and renderers.
- ✅ **Split packages.** Contexts, Contracts, Matching, ContractCatalog and CanonicalCorpus, the shared reference models renderers are proven against.
- 🧪 **Semantic conformance** (`Cratis.Screenplay.Conformance`). Test support for renderer and source-adapter spec projects, published as a preview only.
- 🚧 **A TypeScript compiler** that parses `.play` for editors, web and build scripts. It already powers the board and the Monaco language, but it ships bundled inside them and isn't published to npm.

### Screenplay: CLI, editors and MCP

- ✅ **The `screenplay` CLI** (`Cratis.Screenplay.Tool`). Compile files or folders with `--warnaserror`, `--print-gate` and `--scope`, run specifications with `screenplay specs` and `screenplay test`, and use `lineage`, `path`, `rename`, `report`, `restore`, `environment`, `migrate` and `mcp`.
- ✅ **Release baselines for events.** `screenplay baseline admit|check` freezes admitted event revisions, so a breaking event-contract change fails the build.
- ✅ **A Docker image** (`cratis/screenplay`) to use as a compile gate in CI.
- ✅ **The VS Code extension.** Syntax highlighting, IntelliSense, hovers, diagnostics, dependency highlighting, ghost-text structure completion, quick fixes (optional values, compliance markers, events, appearance), inline-event extraction, document migration, C# completeness checks, a preview of C# repairs for saved files, strings files, restricted mode and themes.
- ✅ **An event model board beside the text.** Look at a `.play` model as an Event Modeling board in VS Code without drawing it again.
- ✅ **A Monaco language package** (`@cratis/screenplay-language`) you can embed, with an API for registering new sub-languages with their own tokens, completions and hovers.
- ✅ **Editor diagnostics that don't overpromise.** A clean buffer isn't a compiler verdict. The editor does quick local checks, and the C# compiler stays authoritative.
- ✅ **The Screenplay MCP server** (`Cratis.Screenplay.Mcp`, or `screenplay mcp`). 50 tools for AI agents, pinned to a revision, where changes go propose, review, apply, with explicit apply and recovery calls and approval left to the client.
  - **Explore**: describe the application, find and search declarations, dependencies and their graph, references, storylines, UI profiles, and read the merged document, AST, workspace and syntax schema.
  - **Quality**: diagnostics, assertion gaps, slice readiness, specification obligations, modelling smells, lineage traces, fixtures, the Article 30 processing record, running specifications and listing the release baseline.
  - **Edit, as proposals only**: source and AST proposals, rename, move, property, a CRUD scaffold for a record, repairs, enum numbering, inline-event extraction and inlining, layout expansion and recommendation, and model notes.
  - **Review, apply and recover**: read a proposal, semantic diff, apply, discard, export and open workspaces, workspace state, recovery, repair capabilities and migration.
- 🚧 **An MCP app, views and board-rendering packages.** In the repository, not published.

### From existing code to a model

- ✅ **Screenplay.Generation.** Adapters contribute typed semantic facts with evidence and provenance, and the generator resolves them deterministically, lowers them, prints canonical `.play` and has the compiler verify the result.
- ✅ **A .NET adapter toolkit.** Roslyn compilation, symbol and type-shape APIs for adapter authors, a contract with stable source identity, fixed snapshots, strict placement, atomic admission and a disposition per fact, and a guide with a checklist for building your own source adapter.
- ✅ **Vogen adapter.** Vogen value objects become concepts, primitives and named validation rules.
- ✅ **The Arc adapter** (`Cratis.Arc.Screenplay`), owned by Arc and covered in the Arc section, recovers a model from an Arc codebase.
- 🚧 **Finer-grained facts** (artifacts, members, type uses, bindings and roles) and derivation lineage across fixed snapshots are on main only.

### Stage: run a model as a sandbox

- ✅ **`cratis run ./screenplays`.** The CLI picks a compatible Stage image and runs the model as an application on loopback.
- ✅ **The `cratis/stage` image.** A disposable session with an in-memory Chronicle kernel bundled, and authentication turned off on that kernel.
- ✅ **An API for every admitted command and query**, with OpenAPI and Scalar. Behaviour Stage doesn't support is refused at admission or answered with HTTP 501 rather than faked, and `/stage/status` and `/stage/semantic/admission` report what can run.
- ✅ **Screens.** When you haven't authored any, Stage composes default screens per slice. When you have, it renders them with the Scene blueprint shell, layouts, guarded actions and interactions, and kanban boards whose `on change` runs commands.
- ✅ **Real events.** Accepted commands produce facts in Chronicle that you can inspect in the Workbench.
- ✅ **The spec runner** (`cratis/stage-specrunner`). Compiles and runs modelled specifications and writes a report, with no server or event store.
- ✅ **An ESM feature matrix** that audits, per ESM version, what the sandbox, the renderer and the spec runner support.
- 🧪 **Published applications.** A second host mode where a model becomes an immutable, versioned unit for real users.
- 🧪 **Sandbox feedback.** A feedback button for people reviewing staged software, off by default.

### Stage: rendering to code

- ✅ **The Cratis renderer** (`Cratis.Stage.Rendering.Cratis`, or `cratis render --target cratis`). C# with Arc commands and queries, Chronicle events, projections and reactors and `ConceptAs` types, plus a React frontend and the project scaffold.
- ✅ **Render plans.** `CratisRendering.PlanFrom` produces a deterministic plan of artifacts before any file is written.
- ✅ **Pinned output.** Renderer compatibility rules and pinned scaffold package versions.
- ✅ **A customizations folder** for services, adapters, frontend behaviour and styling, so you never edit generated slices.
- ✅ **Rendering references** for authentication, availability, compliance and concept compliance, generated values, Neo4j graphs, onboarding, protected reads, provided values, reactions, rehearsals, role declarations, sinks, state machines and workflows, translations, event-source routing, ability invocations and URLs.
- ✅ **Sign-in with Entra ID** for rendered applications.
- ✅ **UI packages.** React Aria through `Cratis.Components` by default, PrimeReact as an option, and approved custom package sets.
- ✅ **Template kits** (`stage-templates/v1`). A shared template interpreter with a pack per language, loaded from an archive, a directory or memory.
- ✅ **Declarative rendering** of authored admission and declarative bodies.
- ✅ **Build your own target.** A guide to building a renderer, and a repository model that keeps renderers (model to code) and source adapters (code to model) in separate repository families.
- ✅ **Corpus conformance.** Renderers are proven against the canonical corpus.

### Stage: extensions for outside systems

- ✅ **Extension backends run out of process** and realize `system` abilities over a gRPC protocol.
- ✅ **A C# SDK** (`Cratis.Stage.Extensions`).
- 🚧 **Kotlin, TypeScript and Go SDKs.** Documented and in the repository, but not on Maven Central or npm.
- ✅ **A built-in `http` extension.** Realize an ability from a declarative `http` block, with no code.
- ✅ **Inbound traffic.** Stage owns webhook endpoints, persists and answers the request, and routes it into contract triggers.
- ✅ **Execution tiers.** Extension backends activate and shut down when idle, much like Orleans grains.
- ✅ **Extension packages.** Loading, trust and admission, host services, components, conformance and an end-to-end guide.

### Stage.Axon: a Java target

- 🧪 **An Axon Framework renderer** (`Cratis.Stage.Rendering.Axon`). Plans Java and Spring applications from the ESM, and the generated applications use `io.cratis:stage-axon-runtime`. Its README calls it experimental, and it's pre-1.0.
- 🧪 **`cratis render --target axon` and `cratis build run --target axon`**, from the CLI or through Studio's Axon builder.
- 🧪 **Native inline `java` bodies** for command handlers, reaction effects, query performers and authorization policies, as Spring beans.
- 🧪 **Uniqueness enforcement** in the append unit of work, with in-memory and JPA profiles.
- ✅ **A verification corpus** of 32 rendered applications, including the canonical corpus.
- Not rendered yet, by its own account: screens, agents, external systems, caller identity, audiences and more.

### Cratis Studio

[Cratis Studio](https://cratis.studio) is the hosted product for modelling with a team, with user documentation at [docs.cratis.studio](https://docs.cratis.studio). Questions and feedback go to the public StudioIssues tracker on GitHub.

- ✅ **The event model board.** A left-to-right timeline with one slice per column, pan, zoom, a minimap and levels of detail, plus modules and features with statuses, and four kinds of slices with statuses of their own.
- ✅ **Editors for every part.** Commands (fields, validation, who may run them, the events they produce, drawn as a flow), events (properties, public visibility, constraints, tags), read models (mapped events, whether they're kept, query contracts), automations and translations (including capturing outside data), actors and personas per row, concepts, constraints, event sources and streams, policies and roles, state machines and workflows, and given contexts and seed data.
- ✅ **Working together.** Real-time presence, live cursors and co-editing, sticky notes, comments and topics, copy, paste and duplicate with linked event copies, and history with restore for the whole board or one item.
- ✅ **Check the model.** Gap finding, walking a storyline, what each caller is offered, and tracing a value.
- ✅ **Brainstorming boards.** Loose event storming with regions, handed over to an event model when it's ready. There are context maps and UML diagrams too.
- ✅ **Import** from a Screenplay file, folder or ZIP, Event Modeling JSON or Miro.
- 🧪 **Start from an existing system with Prologue**, which observes a running system and proposes a first model.
- ✅ **Screens.** Screens on slices, a screen editor for desktop and phone, a design canvas with history for all screens, screen templates, sketches, HTML mockups and images, UI profiles and themes, and a preview with sample data as a chosen persona.
- ✅ **Specifications on the board.** Given/When/Then that you run and see pass or fail, and AI-generated specifications.
- ✅ **Play your model.** Run the model as an application in an isolated Stage session and inspect its events and read models.
- ✅ **Four implementation modes.** Screenplay only, static code through Stage, static code plus AI, and AI only, each with its trade-off in how repeatable the result is.
- ✅ **Repositories and Git sync.** The board is committed to a branch and folder, and changes in the repository are offered back for import.
- ✅ **Generate and review code.** Preview, generate, follow the run and review the pull request, with issue links to GitHub, Jira, Linear, GitLab and Azure DevOps kept in step, and a progress board that assigns a slice to a person, an agent or Studio.
- 🧪 **Publish and collect feedback.** Publish an application under its own address. Studio labels this experimental.
- ✅ **Builders.** A build-loop protocol with leases and retries, builder registration and approval, a JSON contract for build orders and outcomes, and an AI gateway that sends a builder's model calls through the organization's own providers. The packaged Cratis builder (.NET, Arc, Chronicle, React) and the Axon builder (Java) run locally or in Docker through `cratis build run`, and you can write your own as a coding agent, a deterministic generator (samples in C#, TypeScript and Bash) or both.
- ✅ **AI on the board.** A fixed roster of named agents with avatars, voices and organization-scoped skills. Talk to your board in a chat bar, generate a project or a slice from a description, model guided or by voice, use a spoken conversation mode you can interrupt, and get predictive suggestions.
- ✅ **Bring your own AI provider.** OpenAI, Anthropic, OpenAI-compatible endpoints and Azure OpenAI, with capability tiers (Fast, Balanced, Powerful, Premier), provider pools and a choice of decision engine.
- ✅ **Live modelling with your own coding agent.** Claude Code, Codex, Gemini CLI, Cursor, Copilot CLI and OpenCode join the board through `cratis build run --modeling`. They propose and wait for you to say go ahead or don't.
- ✅ **A Studio MCP server.** Sign in through Cratis Identity, with no credential to rotate. Tools read the board structure and event models, work with brainstorming boards, bridge to the Screenplay MCP server (`studio_screenplay_open`, `call`, `apply`, `close`), find, describe and execute commands, perform queries and export context.
- ✅ **Agent context export.** A slice, feature or whole model as Markdown, JSON, YAML or TOON, with specifications, Screenplay and guidance.
- ✅ **Share.** Export to a Screenplay file or folder, Mermaid or Event Modeling JSON, with a report of what the export couldn't carry. A revocable read-only snapshot link that needs no sign-in, a [viewer](https://view.cratis.studio) for any public `.play`, and drawing on Miro.
- ✅ **Organizations.** Invitations, seats, billing, maintainer and member roles, integrations (GitHub App, Jira, Linear, GitLab, Azure DevOps, Miro), signed webhooks with retries, a usage page, settings for conversation, dictation and code generation, and a 14-day trial.
- ✅ **Getting started.** Guided tours with voice-over, a sample model, keyboard shortcuts and a glossary.

### Eventmodelers build kits

These connect the third-party Eventmodelers Platform to Cratis, so that a slice moved on a board gets implemented by an agent.

- ✅ **Java and Kotlin kits.** When a slice's status changes, an autonomous agent implements it in a Cratis Java or Kotlin project. They build on Nebulit's original kit concept, and the Java kit uses the Cratis AI guidance for the Java Chronicle client.
- 🧪 **The C# kit** is earlier. A Claude agent connects to the Eventmodelers Platform in real time and implements board slices as Arc and Chronicle vertical slices.
- ✅ **Docs for each kit.** Install, a first slice from Planned to Done, connecting a board, the loop and a CLI reference.
- ✅ **A kit as a Studio builder.** A kit project can also serve as a builder for Studio.

### Synopsis

- ✅ **Behaviour documentation from executable specifications.** One searchable HTML file organized by module and feature, with each statement linked to its evidence.
- ✅ **Many inputs.** C# (Cratis.Specifications, xUnit, NUnit, TUnit, MSTest, MSpec, LightBDD), JavaScript and TypeScript (Vitest, Jest, Mocha, Jasmine, Playwright, Cypress), Gherkin (Cucumber, SpecFlow, Reqnroll) and Screenplay `.play` specifications.
- ✅ **A CLI, CI usage, use as a library, and versioned JSON output.** It's released on GitHub. The README shows a NuGet tool package, but we couldn't find it on nuget.org, so check the release page before you plan on `dotnet tool install`.
- Planned, not built yet: a pass and fail overlay from Stage, visualization in Studio, and reading the Screenplay syntax tree straight from the compiler.

## Templates, samples and workshops

### Templates

`Cratis.Templates` gives you `dotnet new` templates. All ✅.

- ✅ **`dotnet new cratis`.** An Arc and Chronicle web application with a vertical-slice sample: a registration command with a dialog, a listing query with a page, and two concepts. It comes with a Vite and React frontend, docker-compose and an EF `DbContext`, and lets you choose MongoDB, PostgreSQL, SQL Server or SQLite and yarn, pnpm, npm or no package manager.
- ✅ **`dotnet new cratis-aspire`.** The same application with an Aspire AppHost and an infrastructure project.
- ✅ **`dotnet new cratis-chronicle-console`.** A console application connected to Chronicle.
- ✅ **`dotnet new cratis-chronicle-web`.** A minimal web application connected to Chronicle.
- ✅ **A Java Cratis application** (`Cratis.Templates.Java`). Spring Boot and Gradle, with the same React frontend and slice sample.
- ✅ **A Kotlin Cratis application** (`Cratis.Templates.Kotlin`). The same, in Kotlin.
- ✅ **`dotnet new cratis-extension`.** An extension package for Stage, published as OCI, with a `contract.play` manifest, an optional backend in C#, Kotlin, Go or TypeScript and an optional frontend (React, mount or Screenplay).
- ✅ **`dotnet new cratis-extension-package`.** A frontend-only extension published to npm.
- ✅ **AI instructions in every scaffold.** New projects get the Cratis AI guidance, and `SkipAiUpdateInstructions` turns it off.

### Samples

The Samples repository has 16 samples. They're all ✅ in the sense that they're published and runnable. The model-first ones use Screenplay and Stage, so they carry the same experimental caveat as the rest of the model-first layer.

- ✅ **Chronicle Backend.** Append and read history over HTTP.
- ✅ **Chronicle TypeScript client.** Append from Node and react to it.
- ✅ **A learning path in eight steps.** First events, first projection, commands and queries, reactors, testing, event versioning, validation and authorization, and production.
- ✅ **Chronicle Processing.** A projection, a reducer and a reactor on the same stream, side by side.
- ✅ **Chronicle Projection Styles.** One order built four ways.
- ✅ **Idea Loom.** Arc and React, from a typed command and an observable query to the UI.
- ✅ **Chronicle Multi-Tenancy.**
- ✅ **Cross-Store.** Outbox, inbox and translation between stores.
- ✅ **Operations Diagnosis.** Finding problems with the CLI and the Workbench.
- ✅ **An ASP.NET Core quickstart.**
- ✅ **Coffee counter.** Open a running application's event model on a board.
- ✅ **Community kitchen.** Generate a starting model from existing source code.
- ✅ **Model-First Library.** Compile one modelled workflow and run its accepted and rejected examples with Screenplay and Stage.
- ✅ **Generated Values Shop.** Server-owned identifiers declared once, rendered, written by hand and pinned.
- ✅ **Library.** Lending and members applications under one composition.
- ✅ **Capstone.** Author registration, from the event to the React screen.

### Workshop

- ✅ **The Event Modeling Conference 2026 workshop.** Arc and Chronicle vertical slices for an employment domain (hire an employee, list employees), with React and PrimeReact, MongoDB read models and Scalar. You can run it on its own or through Aspire, with a choice of database.


## AI, agentic development and Cratis Direct

There are two very different things in this section. The Cratis AI corpus is open source and you can install it today. Cratis Direct is the control plane we run our own engineering on, and for everyone else access opens in stages.

### The Cratis AI corpus

The [Cratis AI corpus](https://www.cratis.io/ai/) is a free, MIT-licensed set of rules, skills, agents and prompts that teach an assistant how Cratis is meant to be used. It lives in one folder, `.cratis/ai/`, and each assistant gets a thin adapter that points back to it, so the guidance is installed once instead of being copied into every tool. It's released, and we still call it a preview, so it carries 🧪 below. [*AI across the Cratis stack: corpus, CLI and MCP*](/ai-across-the-cratis-stack/) goes deeper.

- 🧪 **177 skills.** A skill is a `SKILL.md` an assistant loads when the task matches. There are 28 for Arc, 16 for Chronicle, 15 for engineering practice, 14 for Screenplay, 12 for Components, 9 for whole-platform work like delivering a slice or diagnosing one, 5 for Specifications, 4 for Fundamentals, 4 for modelling, 4 migrations (Arc 22 to 23, 23 to 24 and 24 to 25, Components 3 to 4), 2 for Stage and 2 for orchestrating parallel work. Another 34 stand alone: code, security, performance and UX review, release notes, observability, AuthProxy, Choreography, Lens, the terminal workbench, documentation writing, discoverability and more. The last 28 are general .NET engineering skills: MSBuild, Orleans, profiling, trace and dump collection, benchmarking, AOT compatibility, the .NET 10 to 11 migration and refactoring guided by Code Health.
- 🧪 **64 rules** that are always on. They cover process and safety (verification discipline, criticality tiers, guards, published contracts), code quality, the languages (C#, TypeScript, Kotlin, Java, Elixir, Go and Python, plus scripting and GitHub Actions), the frameworks (Arc, EF Core, Orleans, React, Components, dialogs, reactors, concepts, vertical slices, localized text), specifications per language and writing documentation.
- 🧪 **103 [profiles](https://www.cratis.io/ai/profiles/).** A profile chooses what a repository gets. There are application profiles per stack (Arc with Chronicle, Arc only, Chronicle on .NET, C# with or without React, Elixir, Java, Kotlin, Python, TypeScript), Arc and Chronicle profiles per language and feature, engineering profiles per language, migrations, and focused profiles for the CLI, Components, documentation, Screenplay and Stage, Lens, review and Cratis Direct. Rules are scoped by language, so only the languages you list install theirs.
- 🧪 **Six [harnesses](https://www.cratis.io/ai/harnesses/).** Claude Code, Codex, Copilot, Cursor, OpenCode and Pi. Each gets the same five agents: a slice implementer, a code reviewer, a performance reviewer, a security reviewer and a browser operator.
- ✅ **A managed installer.** [`cratis ai install`](https://www.cratis.io/ai/getting-started/) with `update` (and `--dry-run`), `status`, `uninstall`, `test`, `profiles list` and `migrations`. It records your selection in `.cratis/ai.json` and every file with its hash in `.cratis/ai.manifest.json`, refuses to overwrite files you own, and leaves your project rules alone. The docs walk through a solo developer, a team repository, several harnesses at once, and updates and rollback.
- 🧪 **Guards and hooks** that run inside the assistant's own tool. They guard file writes, shell writes, secrets, store mutations and pull request bodies, scan for known bad patterns, run specs, validate `.play` files and clean up finished worktrees. A quality gate runs the checks you configure (backend build and specs, frontend lint, compile and specs, Screenplay validation), with per-project overrides.
- 🧪 **MCP servers on demand.** The corpus declares Screenplay, CodeScene and Playwright servers and starts each one only when you select a profile that needs it.
- 🧪 **Evaluations.** Compiled examples for the skills that must build in Release, cases for when a skill should and shouldn't be picked, held-out scenarios, and install conformance fixtures that `cratis ai test --install-only` runs in CI. Nothing there runs a model on its own.
- 🧪 **Native plugins.** For one developer with one tool, the corpus also installs as a plugin in Claude Code, Codex, Copilot, Cursor and Pi. The Pi package (`pi install -l npm:@cratis/pi`) reads `.cratis/ai.json`, contributes the matching skills, rules, MCP bridge and guard hooks, and steps aside when a managed install is present. [Trust and distribution](https://www.cratis.io/ai/trust-and-distribution/) explains when to pick which.
- 🧪 **[AI.Distribution](https://github.com/Cratis/AI.Distribution).** An older, installable set of 29 skills in plugin marketplace form. Its releases are unsupported evaluations.
- ✅ **`Cratis.AI`** on NuGet. The backend AI services that Cratis Direct runs on: providers (Anthropic, OpenAI and ChatGPT subscriptions, Azure OpenAI, OpenAI-compatible endpoints, Z.AI and GitHub Copilot with device sign-in), pools, tiers, concurrency, conversations, agents, worker scheduling and usage, with capacity tracked per subscription. An egress reverse proxy ships beside it as `Cratis.AI.ReverseProxy`.

### Cratis Direct

We run our own engineering on [Cratis Direct](https://cratis.direct) today. For everyone else it's coming soon: access opens in stages, and the login admits only accounts we've enabled. So nothing here gets a ✅. What follows is what the public [Cratis Direct documentation](https://docs.cratis.direct) describes, and [*Cratis Direct: an agentic development life cycle*](/cratis-direct-agentic-development-life-cycle/) walks through it with pictures.

Cratis Direct watches your GitHub repositories, turns issues and signals into work, gives that work to agents in isolated workers and hands back a reviewed pull request. People decide the rules; Cratis Direct does the coordination.

- **Signals in.** A GitHub App sends webhooks, an initial load and a reconciliation at least daily keep a local mirror of issues, and an issues repository can map to the code repositories it covers. Forgejo, on Codeberg or self-hosted, is documented. GitLab, Azure DevOps and Jira are listed as coming.
- **Capture and stories.** Capture an idea from the web, a phone share or MCP. A story turns into issues across up to 20 repositories and gets a delivery named after it.
- **Screening before an agent reads anything.** One pass looks for text that tries to steer an agent toward a vulnerability, another for spam and conduct, and a third checks the work against the product's vision. When the screen isn't sure, it blocks. The docs call it an intake check, not a guarantee.
- **Deliveries and order.** Deliveries group issues across repositories, and a stage can wait for evidence: a merged change, a published release or a package version on its registry. An order only holds work back. It never schedules anything.
- **Journeys.** Work starts only when a person admits it. An issue moves through Intake, Investigation, Plan, Implementation and Release, and a blog post through Brief, Draft, Editorial review and Publish. A ceiling says how far the work may go before it stops for a person, and a delivery journey ends in one pull request per repository it touches.
- **Gates.** Five outcomes: allow, requires human review, requires explanation, requires remediation and block. Unknown never maps to allow, and a required gate with no rules holds. Remediation runs automatically up to four times per stage and then waits for a person. By default people stay in charge of breaking changes, cross-repository impact, security and review policy. Rules can be deterministic, composite, judged by a language model, decided by a decision engine or delegated to an external tool. Governance is versioned: changes go through the Journey Designer, and running journeys keep the version they started with.
- **Dispatch and workers.** The dispatcher respects priority, delivery grouping, per-account concurrency and plan limits. Each unit of work runs in an isolated, non-root worker in Docker or Kubernetes, gets credentials only when the work needs them, and streams its console back so a person can steer. When an agent has a question, it shows up on the Today page.
- **Harnesses and providers.** Workers run Claude Code, Pi or Copilot CLI against Anthropic, OpenAI, Azure OpenAI or an OpenAI-compatible endpoint such as Ollama.
- **Operate, publish and steer.** Alerts and incidents, watchdogs, Chronicle failures and failed builds, production monitoring with a public status page, auto-heal through an operations gate and bug fixes verified by a probe. On the other side, content journeys, weekly digests, vision and roadmap, decision records and organization memory.

The pieces you can already install are public, and they need an enabled account to be useful:

- **The Agent Runner.** `direct-runner` from Homebrew or the [Cratis Direct releases](https://github.com/Cratis/DirectPublic), for macOS and Linux on x64 and arm64. It runs workers in Docker on your own machine with outbound HTTPS only, has a local page on `127.0.0.1:7190`, enrolls with one-use codes, and a runner a member enrolled runs only that member's work. It advertises its harnesses, local models such as Ollama and LM Studio, and the labels of its credentials, never the keys.
- **The MCP server.** 122 documented `direct_*` tools: reading work, filing and commenting on issues, claiming work for a local session (claim, heartbeat, release), stories, deliveries, brainstorming boards, vision and roadmap, availability, decision records, capture, content, organization memory, runner enrollment, and starting, extending and inspecting journeys and gates. There are prompts and resources too. Scopes are approved at sign-in, and every mutating tool records the harness and session for attribution.
- **[Cratis Direct for Claude](https://github.com/Cratis/direct-claude-plugin).** A connector for the Claude apps and a Claude Code plugin with a `cratis-direct` skill. Claude never approves a request or publishes on your behalf.
- **`direct-deploy-check`.** A GitHub Action that fails a deploy job while an environment is frozen.
- **In the corpus and the CLI.** A `cratis/direct` profile, a rule and a skill for starting work, and `cratis direct` in the CLI.

## The cratis CLI, MCP servers and platform tooling

The [Cratis CLI](https://www.cratis.io/cli/) is one native binary. Install it with `brew install cratis/cratis/cratis` or from its GitHub releases. Its documentation has 69 pages, with scenarios such as fixing a stuck observer, replaying a projection and verifying that events were appended. [*The Cratis CLI: diagnose, workbench and llm-context*](/the-cratis-cli/) shows it in use.

- ✅ **`cratis chronicle`**, 54 commands over applications, auth, release checks, constraints, [`diagnose`](https://www.cratis.io/cli/chronicle/diagnose/), event store subscriptions, event stores, event types, events, [failed partitions](https://www.cratis.io/cli/chronicle/failed-partitions/), identities, [jobs](https://www.cratis.io/cli/chronicle/jobs/), [namespaces](https://www.cratis.io/cli/chronicle/namespaces/), observers, projections, read models, recommendations, streams and users, plus the terminal workbench.
- ✅ **`cratis arc`** lists an application's commands and queries.
- ✅ **`cratis ai`** installs, updates, checks, tests and removes the AI corpus, as above.
- ✅ **`cratis direct`** with `setup`, `status`, `logout` and `mcp`.
- ✅ **[`cratis screenplay`](https://www.cratis.io/cli/reference/screenplay/)** validates, generates, exports, diffs, renames and conforms models, checks and admits baselines, scaffolds records, opens a guide and serves the [Screenplay MCP server](https://www.cratis.io/screenplay/mcp/).
- ✅ **[`cratis view`](https://www.cratis.io/cli/reference/view/)** shows the event model you've already written in code, and **[`cratis new`](https://www.cratis.io/cli/new/)** creates an application from the templates without the .NET SDK. **`cratis specs`** and **`cratis affected`** (find, select, run and replay what a change touches) round out the daily loop.
- 🧪 **`cratis render`**, **`cratis build`**, **`cratis run`** and **`cratis stop`** drive the experimental Stage renderer and its builders, and **`cratis prologue`** starts, interprets and extracts from a running system.
- ✅ **Contexts and environments.** `cratis context` creates, lists, switches, shows, renames and deletes contexts. `cratis env` and `cratis config` manage environments, passphrases, secret providers and settings. [`--debug`](https://www.cratis.io/cli/reference/global-options/) on any command shows which store and namespace it resolved and where each value came from.
- ✅ **For assistants.** [`cratis llm-context`](https://www.cratis.io/cli/reference/llm-context/) prints the command catalog as JSON, with every command's effect (`read-only`, `local`, `mutating` or `destructive`) and whether it needs confirmation, and `cratis init` writes that catalog into the context files of the tools you use. `cratis llm use` stores model-provider settings that tools such as Prologue read; `cratis prologue interpret` does call a model, in-process, using those settings.
- ✅ **The rest.** `cratis extension` (new, restore, update, vendor, verify), shell completions, `version` with self-update, `release-notes` and `get-started`.

The MCP servers, side by side:

- ✅ **Chronicle MCP**, read-only by default. Its mutation profile can stop, resume and delete jobs only through an expiring local allowlist, and refuses development credentials by default. It ships as GitHub releases rather than on a package registry.
- ✅ **Arc MCP**, your own commands and queries as tools, covered in the Arc section.
- ✅ **Screenplay MCP**, in the .NET tool and in the CLI as `cratis screenplay mcp`, where files are written only by an explicit apply or recovery call.
- **The Cratis Direct MCP server**, above, for enabled accounts.
- 🧪 **CodeScene and Playwright**, started by the AI corpus when a profile asks for them.

## Documentation, distribution and infrastructure

- ✅ **[cratis.io](https://www.cratis.io).** Around 2,500 pages. Each product keeps its documentation in its own repository and the site pulls it in at build time, so the docs change in the same pull request as the code. Chronicle and Arc pages get language tabs from snippet folders in the client repositories, and search runs on Pagefind. Beyond the product docs there's a [capability map](https://www.cratis.io/cratis-stack/), a [compatibility matrix](https://www.cratis.io/compatibility/), a [production readiness checklist](https://www.cratis.io/production-readiness/), a [roadmap](https://www.cratis.io/roadmap/), a page on [agentic development](https://www.cratis.io/agentic-development/), spec-driven development, governance, security, comparisons of event sourcing options on .NET and the JVM, an FAQ and a glossary.
- ✅ **Docs for assistants.** [`llms.txt`](https://www.cratis.io/llms.txt) with a platform summary, an `llms.txt` and `llms-full.txt` per product, bundles per product family, and a short and a full export of everything. The Cratis Direct documentation has its own set.
- ✅ **Shared Docker images.** `cratis/mongodb` is a single-node replica set, so change streams work on your laptop. `cratis/base` and `cratis/base-mongodb` are the base images, with .NET 11 variants, for amd64 and arm64 on Docker Hub.
- ✅ **[A release action](https://github.com/Cratis/release-action).** It computes a semantic version from the label on a merged pull request, can batch releases into a release window, and closes the issues named in the release notes.
- ✅ **[A Homebrew tap](https://github.com/Cratis/homebrew-cratis)** with `cratis` and `direct-runner`.
- **Reusable workflows** for the Cratis organization: affected tests, release intent and release-note checks, pull request policy, discoverability and AI corpus impact. They're public to read, and they're built for our own repositories.


## What we are not yet

Going through everything for this post meant finding the gaps too. Here they are in one place, because you'd find them anyway, and we'd rather you hear it from us.

- **Not everything is open.** Cratis Direct runs our own engineering, and for everyone else access opens in stages. A few things exist only as source in private repositories, and we left them out of this post on purpose. Until we release something, it isn't part of what we have.
- **The model-first layer is experimental.** Screenplay compiles and checks a model, but accepted syntax isn't a promise that it runs. Stage calls itself a sandbox, not a production runtime. The Axon renderer is an early experiment that doesn't render screens, agents, external systems, caller identity or audiences yet. The Stage extension SDKs for Kotlin, TypeScript and Go are documented but not on their registries, and Screenplay's TypeScript compiler isn't on npm.
- **The clients aren't equal.** .NET leads, and the others have real gaps in keyed appends, decision reads and model-bound projections. Go is still before 1.0, and Python's newest work is on main rather than in a release. Each client has a page that says exactly what's missing, linked in the clients section.
- **Not everything is on the usual registry.** Arc for Python installs from git. MongoDB support for Arc on Elixir isn't on Hex. Arc for Go's Chronicle and MongoDB integrations have no published versions. The RxJava package for Arc is documented but not on Maven Central. Chronicle MCP ships as GitHub releases. Arc's TypeScript package for Chronicle is marked experimental, and only Arc for .NET serves MCP.
- **Operations gaps.** There's no Helm chart, only a Kubernetes reference manifest. Retention and legal hold are planned, not built. Webhooks are signed with Ed25519, and HMAC signing isn't there yet. Hosted federation is documented while its design is still open, and ordered observation lanes aren't shipped. You can save a projection from the Workbench or the kernel's API, but not from MCP or the CLI. Pivot in the Workbench is experimental. Typed Polygon reads in Arc's MongoDB support are documented as failing today.
- **The AI side is young.** The corpus is a preview. AI.Distribution's releases are unsupported. The Pi plugin serves one harness and doesn't delegate to sub-agents. The Cratis Direct runner can advertise Codex and OpenCode, but no provider uses them yet.
- **Our docs drift.** Some READMEs trail their releases. The CLI docs mention `cratis direct` subcommands the CLI doesn't have, some older links point to Cratis Direct pages on cratis.io that don't exist because those docs live at docs.cratis.direct, and Fundamentals for Kotlin isn't on cratis.io yet. The CLI carries its own copy of the Screenplay MCP server, so it can trail the newest Screenplay release.

## What comes next

This post is the step back we owed you, and it shouldn't take another one like it to know what Cratis covers. Next year we'll get better at sharing what we have as it lands: when something ships, you'll hear about it, with the same honest marks as here. We'll also keep closing the gaps above, and when one closes, we'll say so.

If something in this list is the thing standing between you and Cratis, tell us. Come and talk to us on [Discord](https://discord.com/invite/kt4AMpV8WV), or open an issue on [GitHub](https://github.com/Cratis). That's also where to tell us we got something wrong here.

We've been building this for a long time, mostly heads down, and writing it all out was a bit humbling. Not because of how much there is, but because of how little of it we'd shown. The platform is open source, and it gets better every time someone tries it and tells us where it hurt. So pick the part that matters to you, try it, break it, and tell us. We'd love to hear from you.

