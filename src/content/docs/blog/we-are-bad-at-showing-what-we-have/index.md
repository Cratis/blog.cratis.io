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
- 🚧 means it's in development or documented ahead of wider availability, not released for general use.

Where a page on [cratis.io](https://www.cratis.io) covers an item, the item links there.

## Four ways in

You don't have to adopt all of Cratis. Where you start depends on what you're trying to do.

- **Cratis Studio and the modelling tools.** Sit down together, draw how the business works and evolve the event model as you learn more. You can model a system built on another stack, too. The path from that model to running code is in preview.
- **The open-source stack.** Build the application with Chronicle, Arc, Components, Specifications and the infrastructure around them. If you want Arc without Chronicle, that's fine. The other way around works too. If you just need durable jobs, workflows or state machines on Orleans, you can use [Cratis Choreography](https://www.cratis.io/choreography/) on its own, too.
- **Cratis Direct.** Decide which work agents can take on, what they need to verify and when they have to stop and ask a person. We run our own engineering on Cratis Direct. It's in preview, with access opening in stages, and you don't need Chronicle or Studio to use it.
- **Operations and product infrastructure.** Inspect what's happening in a running system with the Workbench and the CLI. Give people a way to sign in, invite others and get started. Showrunner covers things like licensing, seats and entitlements.

These are different ways into Cratis, not four things you have to buy or deploy together. They're also at different stages of maturity. That's what the status marks are for.

Now, about that payment rehearsal.

## How it all fits together

### A rehearsal runs through every layer

A rehearsal is a stage inside your production deployment where an authorized person can try things with real, live production data, without changing production. What makes it work is that every layer knows about it, and all of the links below are ✅ shipped:

- **The kernel** keeps the rehearsal's events and read models apart, copies production in as it happens, applies copy-on-write and tombstones, and can merge back with conflict checks.
- **Every Chronicle client** (.NET, TypeScript, Kotlin and Java, Elixir and Go) can work with rehearsals and branches. Python has it on main.
- **Arc** resolves tenant and rehearsal to a Chronicle namespace (`acme~staging`), so your commands need no changes. It gives each rehearsal its own configuration, like a partner sandbox URL, runs reactors in the rehearsal their events came from, and overlays MongoDB and EF Core queries so a read sees production plus the rehearsal's changes. The MongoDB and EF Core overlays apply filters and pagination to the combined view, with rehearsal removals accounted for. EF Core only overlays LINQ: raw SQL reads the tables you name, which can still be production. `AddPerRehearsal` can swap a service, not just its settings. Live queries watch production, stage changes and removals.
- **Availability** lets a rehearsal grant audiences and suspend parts, like `Payments/Settlement`, so nothing reaches a real payment provider by accident.
- **AuthProxy** strips the rehearsal and branch headers from every incoming request and writes the confirmed ones itself under signed identity, so a caller can't talk their way into a rehearsal.
- **Arc React** exposes `useRehearsal()`, live queries reconnect when you switch, and commands carry the rehearsal they expect. **Lens** switches a page into a rehearsal and shows clearly that you're in one.
- **The Workbench** shows rehearsals and branches, their fork points, leases and lifecycle, and lets you browse their events and read models.
- Every selection, refusal and override is **audited**.

### One request, from rehearsal to branch and back

Say you want to try a different settlement decision for one order, against the data you have today.

- ✅ **Arc and AuthProxy** check that you can select `Staging`. AuthProxy strips caller-supplied selection headers and forwards the confirmed selection under signed identity.
- ✅ **Arc** routes the command to the rehearsal and can give it the partner's sandbox URL. MongoDB and EF Core LINQ queries see production with the rehearsal's changes overlaid. Raw SQL still reads the tables it names.
- ✅ **Chronicle** lets you fork a branch from `Staging` and try the decision against that fork point. When you merge the branch back to `Staging`, Chronicle checks for intervening events on the affected sources.
- ✅ **Chronicle** can then merge `Staging` into production if you've allowed rehearsal merges. The same conflict check applies there. A successful merge leaves the rehearsal empty.

### The tab you left open can't save into production by accident

- 🧪 Pick the partner rehearsal in Lens. If there's an AuthProxy, Lens asks through the signed-in page rather than inventing identity or rehearsal headers.
- ✅ Arc reports the selected context through `/.cratis/me`. If the switch leaves a tab holding a draft from the rehearsal, the generated command still sends the context it started with, and Arc refuses the save in production.
- ✅ Chronicle keeps rehearsal writes apart. Arc integration settings are separate from that data boundary: an unset partner URL still uses production configuration. Point the rehearsal at the partner's sandbox explicitly.

### Personal data, from attribute to read model

Mark a property `[PII]` (or `@Pii`, `@pii()`, `pii`) and the kernel encrypts it per subject. Erasing the subject's key shreds the values everywhere while the log keeps its shape. Arc keeps `[PII]` values out of causation, chooses whose key encrypts, and releases values on queries through read-model interceptors. Event sinks refuse to publish PII-carrying events, subscriptions carry the subject across stores, and branches and rehearsals share the namespace's keys, so a person is the same person everywhere. All ✅.

### Sharing an event without sending the same data everywhere

Say Support needs the customer's details, but a partner on another network only needs to know that an order shipped.

- ✅ **Chronicle subscriptions** can forward the customer event to Support's inbox in the same namespace. Where key forwarding is permitted, Support gets the subject's key too.
- ✅ **Chronicle erasure** covers every store in that namespace, including the inbox copy, and reports if any store failed. Repeat it in other namespaces that hold the person's data; it doesn't reach exports, backups or stale read models you've already stored.
- ✅ **Chronicle federation** lets the partner pull the public shipment event if its link has a grant. Keep protected properties out of that event: federation doesn't forward events that carry them.
- ✅ **Store grants** are audit-only by default. Leave enforcement off on workloads that use event store subscriptions for now. If you're enabling it elsewhere, drain in-flight imports first.

### Projections you change without a deploy

Write a projection in PDL in the Workbench, preview it against stored events, save it, and the kernel decides from the actual history whether a replay is needed and rebuilds in a shadow container. When the prototype is right, the kernel generates the client code for C#, TypeScript, Kotlin or Elixir. The same PDL grammar is Screenplay's projection grammar. All ✅.

### From an unused fact to a useful read model

Say you already record when an order is held, but nobody can see which holds are still open.

- ✅ **Chronicle MCP** can show you the event catalog and audit which event types no projection, reducer or reactor consumes.
- ✅ **Chronicle MCP or the Workbench** lets you try a projection against stored events without saving it. Check that releasing a hold takes it off the list before making the change.
- ✅ **Chronicle MCP** can scaffold the read-model code for you to review. If you want to save a definition in the running store, use the Workbench or the kernel's Save API. The CLI and Chronicle MCP can't save it for you.
- ✅ **The Workbench or CLI** can show you a rebuild recommendation and let you approve it. For example, use manual definition evolution if you want that decision to stay with a person.

### One declaration, many surfaces

An Arc command or query you write once becomes an HTTP endpoint, a generated TypeScript proxy with React hooks, a validated form, an OpenAPI operation and, if you opt in, an MCP tool that keeps the same validation, authorization, tenancy and availability. Availability declared once is refused over HTTP, hidden in React and removed from MCP tool lists. All ✅ on .NET; the other Arc ports implement the same HTTP contract and proxies with the coverage shown in their table.

### The fact you know now and the decision you don't

Say you're building trials. The date a trial ends, whether it should renew and whether a customer can use it now aren't the same decision.

- ✅ **Schedule a fact you already know.** Commit `TrialStarted` and its scheduled `TrialEnded` in one Chronicle transaction, so you don't leave a trial with no end after a crash.
- ✅ **Run a decision when it's due.** If renewal depends on the customer's state then, schedule `TrialRenewalDue` rather than `TrialRenewed`. A reactor can record a durable trigger when that event arrives; the handler checks the rules and runs the command.
- ✅ **Guard a decision you make now.** If a customer wants to redeem a trial credit today, fold the relevant history with a Chronicle decision read and pass its guard when you append. A matching intervening event makes the append fail rather than spending against a stale balance.

### Create a project and see it show up

- ✅ Components can generate the fields for `CreateProject` from the Arc proxy. The draft gets client-side checks, and Arc checks authorization and validation on the server before saving and returning the new id.
- 🧪 In a Scene screen, the form's success continuation takes that id and opens the project screen. Scene checks the response and destination types; it doesn't run the command again.
- ✅ An Arc live query feeds the project list, so it can show the new row without a reload. The form and the list don't have to tell each other to refresh.

### A useful bug report doesn't have to grant access

- ✅ Pick the broken control and send a Note about that component, or open an Usher issue for the failing slice. Usher shows the reporter the recent Arc correlation ids that will go with the issue. Neither report alone gives support a session.
- ✅ If support needs to reproduce it, grant access for that one issue and a fixed time. AuthProxy checks the grant with Usher before starting an on-behalf session; the reporter can revoke it.
- ✅ Arc authorizes as the reporter and records who actually acted. Chronicle causation keeps the two people distinct on resulting events.

### Two borrowers, one copy

- ✅ **Screenplay** says that borrowing depends on a protected read of the available copies.
- ✅ **Stage’s supported .NET renderer** turns that declaration into an Arc command with read protection; the generated command passes the decision’s guard to Chronicle.
- ✅ **Chronicle** rejects the stale append when both readers saw the last copy but one already took it.
- ✅ **The React screen** keeps the person's form, refreshes availability and offers to submit again after a conflict. If the rule itself refuses the loan, show the rule's message instead. The [walkthrough](https://www.cratis.io/decisions-that-hold-walkthrough/) makes the commands race in hand-written application code and checks that the loser writes nothing.

### Agents see the same system

Chronicle MCP (read-only by default) lets an agent inspect observers, failed partitions, jobs and read models, run ad-hoc projections, step a projection and check a store against Screenplay models. Arc MCP exposes your own commands and queries, gated and audited. The CLI's `diagnose` and the Workbench work from the same kernel contracts. All ✅.

### Buying a module isn't permission to use it

- ✅ Say a tenant buys Reporting. Box Office supplies the licensing fact, and GuestList supplies the operator's audience grant for the rollout. They're separate decisions: an operator can withdraw the rollout grant without taking away what the tenant bought.
- ✅ Arc evaluates the declared availability gate, then enforces caller authorization. The HTTP endpoint checks on the server, and Arc's MCP surface filters exposed tools and checks calls instead of relying on a hidden button.
- ✅ React can follow the live availability result. When the grant changes, the Reports entry can disappear or come back without signing out. That UI isn't what makes either endpoint safe.

### Showing an agent a tool doesn’t give it permission

Say you let an agent prepare a refund for a support representative.

- ✅ **Discovery.** The Screenplay `agents` block lists only the operations you want the agent to see.
- ✅ **Provider access.** Cratis AI can check that the person who started the work may use the shared provider, regardless of which agent is acting.
- ✅ **Application authorization.** The command still checks who may issue a refund. Being on the agent’s tool list changes none of that.
- ✅ **Attribution.** When you run the code under `IAgentExecution`, Chronicle records the acting agent and causation on the facts it produces.

### Who can approve a refund, and where?

- ✅ The product declares that approval requires a role. The assignments of roles to people, groups and systems live in the identity and access-control authority, which GuestList reports declared roles to; AuthProxy uses that authority instead of trusting a role supplied by the caller.
- 🚧 Operators using Cratis Direct can assign the role and grant a tenant an audience that opens the refund feature. A user can have the role while the feature is still closed to them.
- 🚧 To try a change in rehearsal, open selection for that environment and let the user in under the product's policy. An audience granted inside the rehearsal only changes what the user sees after entering it.

### One event model, from board to running code

Draw an event model in [Cratis Studio](https://cratis.studio) or write it as Screenplay `.play` text, run it in the Stage sandbox to see commands, events and read models behave, and render reviewable Arc and Chronicle source from it. It also works the other way: Screenplay can be generated from existing code, and the Chronicle MCP server can check a store against Screenplay models. This whole chain is 🧪: the modelling layer calls itself experimental and Stage is a sandbox, not hosting. The Arc and Chronicle it renders into are ✅.

### An order waits for approval

Say a large order needs someone to sign off before you release it.

- ✅ **Chronicle** records that the order was placed. The [Choreography adapter](https://www.cratis.io/choreography/workflows/chronicle-journal-and-triggers/) starts a workflow from that event.
- ✅ **Cratis Choreography** waits at the approval. A restart doesn't lose the wait, and a new workflow definition doesn't change the run already waiting.
- ✅ **Arc** runs your release command through its command pipeline once the workflow gets approval. The command can still refuse it if the rules don't allow it.
- ✅ **Chronicle** holds the workflow's next transition as another event when you use the Chronicle journal. The order's events and the run's history are both there to inspect.
- ✅ **Studio and Screenplay** let you draw the same approval and describe the supplier confirmation as an ability. 🧪 In the Stage sandbox, Choreography can suspend that ability until the supplier replies. If a once-only confirmation's outcome is uncertain, it stops for reconciliation instead of sending another one; safe and idempotent calls can be retried. The sandbox's default in-memory ledger refuses once-only effects unless you override it explicitly.

### Rebuild one legacy route before taking on the rest

- 🧪 Run a legacy approval while Prologue captures the command and its writes. Compare that with the routes and decisions found in code. A route you never exercised isn't evidence of what happened at runtime.
- 🧪 Review the suggested events in Screenplay. Accept the approval slice for rebuild, shadow it against live traffic and compare the decisions before cutting over. Leave capture on to see when the old system starts using a shape or column the model didn't cover.
- ✅ Move that slice's writes to Arc commands and Chronicle events without changing the query and generated React contract your users already depend on.

### A sandbox isn't a deployment

- 🧪 Open a model in Stage to try the approval flow in a sandbox. To run it for users, publish a Studio model as a Stage application. Showrunner rolls out the package and can go back to the last ready release if the new one never becomes ready.
- ✅ Stage Manager can mount that package in its runtime. A `Performance` runs the app; a `Production` can provision Chronicle and its backing database, and an `Understudy` can schedule database and key backups.
- ✅ The watchdog checks the running resources and can report findings to Cratis Direct. Publishing the package doesn't make those checks or backups happen by itself.

### Three ways to check an existing system

Say you’re replacing the renewal flow in an old membership app. You have three different questions, not one proof that the rewrite works.

- 🧪 **Observe what happens.** Prologue can watch writes as members renew and propose a model from the evidence it saw. That doesn’t show you what happens in cases you didn’t capture.
- ✅ **Read what’s in code.** A source adapter can recover supported declarations. `cratis screenplay conform` compares the recovered model with your authored one in memory, without running the app.
- ✅ **Check what actually ran.** Against a running Chronicle namespace, `cratis screenplay conform-namespace` checks registered types, recorded facts and reaction subscriptions. An incomplete scan isn’t a clean result.

### Four checks before you call a change done

Say you change what happens when a member tries to renew an overdue loan.

- ✅ **Check the proposal.** Run the refusal specification against the proposed Screenplay revision before applying it.
- 🧪 **Try it running.** Start a disposable Stage session with `cratis run`, or pass `--verify` with `--verify-command` and `--verify-query` to check a command and a query in the same invocation; the sandbox is torn down afterwards. Extensions, authentication and onboarding are refused.
- 🧪 **Check generated output.** `cratis render --check` tells you whether the files are out of step. ✅ **Check the event contract separately.** The checked-in event baseline tells you whether the model changed a stored contract.
- 🧪 **Verify the build.** The builder lets the kit’s checks decide whether the build succeeded, not the agent saying it’s done.

### When you don’t know whether the payment went through

- ✅ **Screenplay** can model a wait for payment and give it a deadline. A specification can supply the outside system’s answer without charging anyone.
- ✅ **Stage** renders supported command actions and event waits into Choreography performers and reactors, with workflow history in Chronicle. It doesn’t render the outside call into the generated workflow yet.
- ✅ **In the Stage sandbox**, Choreography can journal the call and leave an uncertain once-only attempt for a person to reconcile instead of trying it twice. Safe and idempotent calls can retry, and the default in-memory ledger refuses once-only effects unless you override it. Chronicle history is not the same as recovering active sandbox runs, waits or approvals after a restart.

### Hand a model to a builder in a clean repository

- ✅ Give the session portable Screenplay guidance without installing the corpus into the repository.
- ✅ A build kit supplies the stack conventions. The builder takes a build order and reports progress and an outcome through the Grip contract.
- ✅ If the model changes later, Studio can mark the slice out of date or ask the builder to run again, depending on the project's policy.

### The agentic loop

The Cratis AI corpus installs the same skills and rules into six coding harnesses, guards and hooks keep agents inside the rules, the `cratis` CLI and the Chronicle MCP server let an agent diagnose a running system, and Cratis Direct (🧪, access opens in stages) runs governed work through stories, journeys and gates. Every piece reads the same event-sourced facts.

### From a bad probe to a fix you can see

Suppose a product’s production health endpoint keeps failing. These links are all 🧪: Cratis Direct opens access in stages.

- 🧪 **One alert.** Repeated failures from the same probe produce one alert and one investigation.
- 🧪 **A governed fix.** The diagnosis becomes an issue. It goes through the product’s gates, a person reviews and accepts the pull request, and the Release gate waits for the merge and release.
- 🧪 **Proof from the original probe.** The alert closes when the same probe verifies the fix in production.
- 🧪 **Tell people what shipped.** The product’s weekly digest can include the release, with a person reviewing it before publication.

### From a failed partition to a repair

- ✅ Chronicle records that an observer partition failed.
- 🚧 Cratis Direct traces the event store to its product, diagnoses the failure and registers or proposes a code issue according to policy. The same policy governs whether to retry or wait.
- 🚧 If the retry needs approval, the person who can decide sees it in Today. A retry isn't itself a code fix.

### A change has to ship upstream first

- 🚧 A proposal conflicts with the product vision. Cratis Direct sends it to the vision guardian rather than treating it as ready.
- 🚧 Once the work is admitted, put the framework fix and the consuming app change in one delivery. Have the app wait for the package to be downloadable, not just for the upstream pull request to merge.
- 🚧 If the framework uses a release train, Cratis Direct can batch accepted changes into a single candidate pull request. The downstream wait still ends on registry evidence.

### What one run can teach the next

- 🚧 A Cratis Direct runner starts a job with the approved memory that applies to that work.
- 🚧 After the run, a lesson comes back as a proposal with where it came from. A person decides whether it becomes part of the memory a later, related run sees. The agent can't approve its own proposal.

## Chronicle: the event store kernel

[Chronicle](https://www.cratis.io/chronicle/) is released, and main is effectively the same. The kernel is a Microsoft Orleans silo on .NET, shipped as a chiseled, self-contained container image for linux-x64 and linux-arm64. Everything in this section is ✅ unless it says otherwise.

### Events and the store model

- **Event stores and namespaces.** An event store is the boundary your application connects to. Namespaces segregate data inside it, typically one per tenant, with their own databases. `EnsureNamespace` returns once projections and captures are subscribed in a new namespace. The docs say it outright: a namespace name is not authorization. `EnsureNamespace` waits for healthy projections and started captures to subscribe, not to catch up. A first append can create the namespace instead, but then the watchdog reconciles subscriptions afterwards. A write can bind to the namespace's lifetime, so deleting it and creating another with the same name won't redirect that write. There are coordinated procedures for removing and recovering a namespace.
- **Storage connection resolution.** A platform can resolve server, database, schema and identity per event store, namespace and purpose, instead of one connection string.
- **Event sequences.** The event log, an outbox for public events, one inbox per subscribed source, and a kernel-owned system sequence. Sequence names that collide with provider storage names are refused. The system event store is administrator-only. An offset belongs to one sequence and follows append order, even when an event says it occurred earlier. Even an administrator can't register application projections or reactors on the system store.
- **JSON schemas enforced.** The kernel validates every appended payload against the event type's registered schema.
- **Four routing values.** Event source type, event source id, stream type and stream id place an event and can narrow a concurrency scope. Event source definitions declare a source's streams and default concurrency dimensions once. The definition's name is recorded in `EventContext.EventSource`, so a reader can tell which definition the write used.
- **Correlation, identity, causation and subjects** recorded with every event, so a change traces back to the operation and the person, and PII is keyed to the subject it's about.
- **Geospatial values** (Point, LineString, Polygon) in events and read models, and **cross-cutting properties** like a tenant id that the .NET client adds without every event type declaring them.
- **Public and private events.** Visibility keeps internal events out of the outbox, and an event type that names another store is that service's public contract.

### Appending, reading and correcting

- **Append and AppendMany.** One event, or an all-or-nothing batch across event sources, with a clear succeeded or rejected result. The .NET unit of work stages events and commits them as one batch, and the docs are explicit that it isn't a distributed transaction.
- **Server-owned types protected.** Clients can't append the kernel's own event types, whichever path they try.
- **Keyed, idempotent appends** on their own RPCs, and **receipts** for mutation operations. Retry the same key and content and nothing new is written. After erasure it still won't write the event again; a conflicting reuse is reported rather than overwriting it. Keyed appends aren't supported inside a unit of work or on an append that carries an effect receipt. A .NET unit of work can opt into receipts, but not combine one with scheduled events.
- **Tags.** Static and per-append tags, named tags like `import-batch=4711` you can query and histogram, tag enrichers that fill tags in on every append path, and the well-known `audience` tag that subscription filters match.
- **Reading.** By event source, by sequence number or by metadata, keyset-paged from a sequence number, filtered, with a filtered tail to capture a boundary. The .NET client reports local append outcomes.
- **Copying history** from one event source to another.
- **Scheduled appends.** Store a durable intent that's appended when it's due. Keyed, replaceable and cancellable, and refused for unregistered types, bad schemas and PII. You can commit events and a schedule in one transaction, including by enrolling the schedule in a .NET unit of work. Schedule the fact if you already know it. If you need to decide what to do when the time comes, schedule a due event that kicks off the work instead. Cancellation and delivery race; only one wins. Delivery retries don't append a second copy, and the event carries the scheduler's identity and causation. The pending payload isn't protected, so encrypted fields are refused too.
- **Revision, compensation and redaction.** Correct content in place and keep the original, append an offsetting event linked to the original, or replace a payload with a redaction marker that keeps the slot and the audit trail. A revision also asks affected replayable observers to replay; it doesn't rebuild non-replayable observers. The kernel checks that the compensation type is declared for the original type, and the Workbench offers the matching types. Redacting by event source looks only at that source in the selected sequence. It doesn't find every mention of a person, and retained tags and audit metadata can still identify them.

### Concurrency, DCB, constraints and closing streams

- **Concurrency scopes.** An expected position plus filters over the routing values. The append is rejected if matching events arrived after the decision. To reject the write when *any* matching event exists, explicitly expect no match. Leaving the expected position unset turns off that check.
- **[Dynamic consistency boundary](https://www.cratis.io/chronicle/dynamic-consistency-boundary/).** The scope is the DCB append condition, guards are derived from definitions, and decision reads capture the boundary before reading.
- **Decision reads.** Fold one key's history and guard only the appends that carry the guard. They complement constraints, which can't count or sum. Decision reads check whether a model can be guarded before reading it. The read refuses an unsafe shape like a join, a mismatched registered definition or a fold that missed matching events.
- **[Constraints](https://www.cratis.io/chronicle/constraints/) checked inside the append.** Unique values and unique event types, declared fluently or with attributes, settled by the store in every provider. A unique value is reserved to one source within a namespace and sequence, and several event types can share the rule. A unique event type instead allows one append of that type per source in that scope, until a release event resets the rule if you've declared one.
- **Constraint index repair.** A durable `ReindexConstraints` job rebuilds claims and closures from history, and governed appends are refused until it's repaired.
- **Closing streams.** Close with an event (`[ClosesStream]`) or a call (`CompleteStream`), reopen when needed. The limits are documented: closing isn't erasure, and the event and the index update aren't crash-atomic. A manual close can check the scope's expected tail and reports `AlreadyCompleted` if a manual closure already covers it. A tombstone doesn't close a stream, and a manual closure needs operator repair to undo.

### Event types and generations

- **Generations.** One event type id, consecutive generation numbers, a schema per generation, and all generations stored on append.
- **Upcasters and downcasters**, or declarative migrations: split, combine, renamed-from, defaults and value maps, with nested paths. Optional properties need no migration, and incomplete chains are rejected.
- **Backfill** missing generations without overwriting anything.
- **Pinned delivery.** Reactors, reducers and typed projections can receive exactly the generation they subscribe to, on live, catch-up, replay and retry. This is opt-in. And storing every generation doesn't make the conversion lossless: if several old values map to one new value, the downcast picks the first declared match.
- **Adding PII to an existing generation** is allowed without a new generation. It isn't retroactive.
- **[Schema annotation cleanup](https://www.cratis.io/chronicle/operations/schema-annotation-cleanup/).** Inspect annotations the store already has and normalize only the ones you choose.

### Storage

- **[MongoDB, PostgreSQL, SQL Server or SQLite](https://www.cratis.io/chronicle/hosting/configuration/storage/).** MongoDB is the default and needs a replica set. SQL Server works with Azure SQL and Entra managed identity, no database passwords. SQLite is single-node. An in-memory provider is there for tests and samples.
- **Single-writer lease.** One active node per kernel storage by default, with standby for start-before-stop rollouts.
- **Platform-managed databases**, connection details from a file, and SQL schema modes that either migrate or verify.
- **Key stores** for compliance: default storage, HashiCorp Vault or Azure Key Vault, with a dual-write migration from the default.
- **Sinks.** Read models in MongoDB or SQL, graph projections in Neo4j, and an event-sequence sink that publishes a projection's output as an event.
- **Honest about look-alikes.** MongoDB-API look-alikes like Azure DocumentDB aren't supported, because they lack change streams and index collation, and the docs include a procedure to check compatibility yourself. Startup probes for change streams and collation. `--migrate-only` provisions indexes and `--verify-schema` checks them, without starting the kernel.

### Clustering and scale

- **Clustering on Orleans.** Grains for event sequences, observers and jobs. Choose `Localhost` (one active node, the default), `MongoDB` or `Sql` clustering, and unsupported combinations fail at startup.
- **Role-based placement.** Give nodes event-sequence or observer roles. The docs are upfront that a placement director only knows its own silo's roles.
- **Mutual TLS between nodes**, defunct-silo cleanup, an advertised IP, and no sticky routing needed for clients behind a load balancer.
- **A rolling-deploy runbook** with compatibility checks, backups and node-by-node replacement, and the releases that need a full stop are listed.
- **Startup and idle behaviour.** A bounded wait for busy silos, idle observers released, dormant ones woken, observers fanned out to scaled-out client instances, and a cap on concurrent registrations.
- A known limit, documented: after losing a node, observers can lag until the watchdog catches up.
- 🧪 **Distributed grain directory.** Opt in to Orleans' strongly consistent directory to prevent duplicate activations. Changing the setting takes a full cluster stop and restart, not a rolling deploy.

### Security

- **Authentication on by default**, with a built-in OAuth authority or your own, and clients bootstrapped from configuration.
- **Event-store grants**, audit-only by default, with a single authorization decision point and administrators kept separate from users. Don't enforce grants yet on workloads that use event store subscriptions. For other workloads, drain in-flight imports before turning enforcement on; older imports may not have a recorded caller.
- **Password policy and sign-in throttling** per address and per user name.
- **TLS by default**, HTTP/2 and HTTP/1.1 on one port, never silently downgraded in production, and h2c behind a proxy.
- **An encryption certificate** that protects Data Protection keys, webhook credentials and OAuth signing, and a separate health port with its own TLS setting.
- **Federation** between event stores across networks. It's pull-only, with TLS 1.3, client certificates, public-key pinning, per-link grants limited to public event types, rate limits and an audit trail as system events, and it never forwards events with protected properties. 🧪 Hosted federation, with the kernel as certificate authority and one-time enrolment, is documented while its design is still open. Each link resumes from its last recorded source position. The inbox deduplicates redelivery and refuses events that originated in the receiving store, and one failing link doesn't hold up the rest. In that preview, the wrapping key stays outside the database. Peers rewrap their private keys when they renew, but the authority still needs the previous wrapping key until you replace it.
- **An SSRF guard.** Captures can't reach local destinations outside development unless you approve them.

### Compliance and personal data

- **[PII declared in every client](https://www.cratis.io/chronicle/compliance/)** that has compliance: `[PII]` in C#, `@Pii` in Kotlin and Java, `@pii()` in TypeScript, `pii` in Elixir, also at concept level.
- **Per-subject envelope encryption.** A fresh AES-256-GCM data key per value, wrapped with RSA-OAEP-SHA256.
- **[Erasure by crypto-shredding](https://www.cratis.io/chronicle/compliance/erasing-a-subject/).** Erasing a subject fences it, deletes every key revision, releases unique claims and evicts caches on every silo. Erased values come back empty, and the log keeps its shape. One call covers every event store in that namespace, not other namespaces or exported copies. Stop appends and forwarding for that subject first; if a key write was already in flight, repeat the erasure once it stops. Keep personal data out of named tags, append keys and stored causation values; subject-key erasure doesn't delete those.
- **Key lifecycle and an erasure fence**, plus a table of what each key store actually guarantees on erasure. Issuing a new key after erasure needs explicit authorization. .NET, TypeScript and Elixir expose that operation; Kotlin and Java don't.
- **A regulatory responsibilities map** across GDPR, HIPAA, SEC/PCAOB, PCI DSS and data transfers, saying what's built in, optional, planned or yours.
- **PII across subscriptions.** The subject is preserved, and the key is copied to the target when that's permitted. If the person isn't the event source, pass the subject explicitly. Kotlin and Java default to the source id even with an event-side `@Subject`; .NET, TypeScript and Elixir can take the subject from the event.
- **[`[Encrypted]`](https://www.cratis.io/chronicle/security/encrypted-values/)** for secrets that aren't personal data.
- **[Releasing PII from read models](https://www.cratis.io/chronicle/compliance/read-models/)** when you need values in the clear. In .NET, that includes cached or watched instances and queries against the backing store. It works for encrypted values that aren't PII too.

### Observers, failures and jobs

- **Failed partitions instead of a stopped world.** Each event-source partition fails on its own while the rest continue, with exponential backoff, a retry limit and quarantine for partitions or whole observers. The docs explain retrying versus replaying.
- **[Replay](https://www.cratis.io/chronicle/reactors/)** with replay handlers and once-only handlers, batched delivery on every path, and one durable partition owner. Automatic replay on a reactor or webhook definition change is off by default. That switch is separate from definition evolution for projections and reducers.
- **[Jobs](https://www.cratis.io/chronicle/jobs/).** List, inspect, stop, resume and remove long-running kernel work, with progress counts and throttling, and a memory budget that queues large work.
- **An observer supervisor** with idle and dormant release, catch-up when clients come back, and stalled-observer detection. All observers share one gRPC stream per connection. If two client versions register different definitions for the same observer, the last one wins. When it leaves, the previous connected registration can take over, but that doesn't clear quarantine or undo retirement. Removing unseen client reactors or reducers is a separate, opt-in cleanup. A returning client registers from scratch and can repeat old side effects.
- **Per-observer tuning.** Retry overrides, subscriber timeouts, bounded calls, page bounds and abandoned deliveries. Scaled-out reactors and reducers keep a partition on one client instance by default; random fan-out is optional. If an instance disconnects, its partitions move to the remaining instances. When live delivery hits its limits, the observer moves to catch-up without skipping ahead. Catch-up has its own concurrency limit per namespace.
- **Quarantine you can end**, including when a position is ahead of the log, and failure kinds that say what went wrong. If you restored the log but not the cursor, clearing quarantine resumes just after the restored tail. Replay to rebuild the sink if it still contains changes from events that are no longer there.
- **Operations from the Workbench and the CLI.** Replay, replay a partition, retry, fast-forward, clear quarantine and remove.
- **Sampled progress.** The kernel's own measurement of where an observer is and how far it is from the tail, and the docs explain that the distance counts sequence slots, not work left.
- 🚧 **Ordered lanes** over a sequencing key are designed but not switched on. Don't plan on them yet.
- **One observer model.** Projections, reducers, reactors and webhooks all use the kernel's position tracking, catch-up and failed-partition machinery.

### Getting events in and out

- **Bulk import sessions.** Stream events in, staged in chunks, validated against constraints as a whole import, and committed by a resumable job. Invalid events are rejected or skipped, nothing is locked, and observers see the events once. Whole-import validation isn't a whole-import transaction: committed chunks stay committed, and a racing write can still cause a rejection. You can resend a staged chunk unchanged, but not replace its content under the same index. Several producers can feed one session. Watch its progress, abandon staging, or resume staging by session id after a crash. Observers receive imports through catch-up, not replay, so `OnceOnly` won't stop a reactor from sending an email for an imported event.
- **Event seeding.** Global or per-namespace seeds at connect, tracked so they don't repeat. Global seeds also apply to namespaces created later. .NET can declare the complete set of discovered seeds for a program; TypeScript registers new entries without replacing that set.
- **[Event store subscriptions](https://www.cratis.io/chronicle/subscriptions/).** Outbox to inbox forwarding owned by the kernel, so it survives a client disconnecting, with tag and audience filters. In .NET, naming the publishing store on a shared contract can register the forwarding and route the consumer to its inbox. Or register the subscription explicitly and select that inbox yourself. The publisher still has to write to its outbox.
- **[Webhooks](https://www.cratis.io/chronicle/webhooks/).** A versioned envelope ordered per partition, masked header values, Ed25519 Standard Webhooks signatures with key rotation, probes and circuit-breaker metrics. Use OAuth client credentials, managed identity or a bearer token. A bad configuration can quarantine the observer; after you fix it a probe can resume delivery, or you can clear quarantine yourself.
- **Occurrences and effect receipts.** Durable triggers delivered at least once under fenced leases, startup and shutdown occurrences deduplicated across instances, and receipts that recover the first committed outcome. Timers and idempotent side effects without building your own infrastructure. Triggers have payload schemas and can queue work for a namespace or for the whole application. Payloads are stored in plaintext outside the log, and schemas with protected fields are refused. Watch leases and attempts as they change. Later work can run while a retry waits, and an operator can requeue just the quarantined occurrence after fixing it. A retry can recover the original response, including no change or a business refusal. Chronicle can commit its events and their receipt together, not a call to somebody else's API.
- **Captures and external services.** The Capture Declaration Language turns API changes and incoming public events into local events, with named HTTP, gRPC and database connections per event store. The engine polls HTTP APIs for changes or translates incoming events using top-level append rules. A database connection isn't a polling source. Webhook or topic sources, maps, nested or child scopes, and expression conditions won't run.

### Hosting, operations and observability

- **Docker images.** Production, development with embedded MongoDB, a slim development image and a Workbench image, for amd64 and arm64.
- **A Kubernetes reference manifest** with a StatefulSet, probes, a disruption budget, spread, a locked-down security context and a NetworkPolicy. There is no Helm chart.
- **Aspire, Azure** (Container Apps or AKS, with managed identity to Azure SQL or PostgreSQL), **Docker Compose**, configuration files, environment variables, feature toggles and container resource guidance. Turn off the API and the Workbench goes with it. Use an external authority and the kernel no longer needs the internal authority's encryption certificate to start.
- **[OpenTelemetry](https://www.cratis.io/chronicle/hosting/configuration/open-telemetry/).** Metrics, traces and logs over OTLP, with event-source ids raw, hashed or omitted. Instruments cover MongoDB and SQL, live queries, startup, observer failures and state, jobs, append latency, subscriber calls, suspected skipped events, spills to catch-up and alert incidents. Metric names come in legacy, convention or both, with a migration map, and there are Aspire Dashboard, Prometheus and Grafana examples. You can chart constraint-index lag and connected clients too. .NET client span names can move to the shared conventions independently of kernel metrics.
- **Client tracing.** The .NET client traces appends, unit-of-work commits and observer handling. The kernel hashes event source ids in traces by default and strips grain-instance ids. The .NET client sends source ids unchanged unless you configure it separately. Neither setting redacts logs.
- **Alerting on observer failures** with OpenTelemetry rules or scheduled CLI checks, and **playbooks** for stopped observers, preserving versus rebuilding, the diagnostics endpoint and troubleshooting. You can also query recorded incidents and their counts and check how fresh the results are. That doesn't depend on an alert reaching you.
- **Recipes.** Rebuild a read model, enforce uniqueness, evolve an event type, recover processing, plus upgrading guidance and a guide to building a client in a new language.
- **Testing packages and analyzers** for the .NET client (more on those in the clients section).
- **[Health checks](https://www.cratis.io/chronicle/hosting/configuration/health-endpoint/).** `/health/live` tells you the listener is up, `/health/ready` whether the node can serve traffic. With standby enabled, a node waiting for the writer lease reports standby. A ready node can still have observers catching up. Readiness can also report which grain calls are piling up and who's waiting for them. It reads the node's own counters, so it still answers when the grains are saturated.

## Projections, read models, reducers and reactors

The thing people miss most about Chronicle's [projections](https://www.cratis.io/chronicle/projections/) is that they're data held by the kernel, not code compiled into your server. C#, TypeScript, Kotlin, Java and Elixir, PDL text, the Workbench editor and Screenplay all produce the same projection definition. All ✅ unless marked.

### Ways to write a projection

- **Declarative.** A fluent builder with `From`, `Join`, `Children`, `RemovedWith` and the rest. The workhorse.
- **Model-bound.** Attributes on the read model itself, with convention-based mapping by name and attributes for the exceptions. The JVM client supports it partially; some attributes have no Kotlin or Java equivalent yet.
- **Projection Declaration Language (PDL).** An indentation-based text language, compiled by the Screenplay compiler into the same definition the clients send. A projection can exist without any client code at all.
- **Explicit registration** without assembly discovery, a guide to choosing between projection, reducer and passive read, and an architecture page for the kernel pipeline. In .NET you can explicitly register a plain reducer from a domain assembly that doesn't reference Chronicle.

### Every operation

- From one or several events, with properties set from the event, literals, `$eventSourceId`, the event context (like when it occurred) and `$causedBy`.
- Text templates, auto-map on by default (or off per block), joins with other event sources, recursive children identified by a key, and nested objects you can clear.
- Removal by event, removal through a join across every instance, `every` mappings like `LastUpdated`, and reacting to all events. `every` runs on the events the projection already handles, including child events unless you say `exclude children`. `all` subscribes to every event type in the sequence.
- Counters and arithmetic (`increment`, `decrement`, `count`, `add`, `subtract`), set-once, dictionary removal and sorted children.
- Dictionaries keyed by content, context or identity, composite keys, a constant key for global totals, and custom key and parent expressions.
- Initial values, and **variants** that give each lifecycle stage its own read model. Enter a new variant and the previous variant's read model goes away, without a separate cleanup handler.
- Projecting from an inbox or another sequence, pinned event generations, passive projections computed on read, and `NotRewindable()`.
- Event-type filtering and descriptive tags. Definition tags are labels, not delivery filters. Filtering by event tag, source type or stream type is for reducers and reactors.
- **Graph projections** onto nodes and edges, with counters and detach, and **typed graph views** anchored at a node, with nested views, edge properties, `GraphScenario` tests and analyzers. Give edges an identifying property to keep several relationships of the same type between two nodes. You can map nodes and edges per item and write a graph in PDL with `node` and `edge` blocks.
- Description and `file` directives in PDL that tie a declaration to a file in your repository.
- No synchronous projections. The docs say so, and tell you how to wait for your own append, read passively or use a decision read instead.

### Changing projections in a running system

- **Edit and save in the Workbench.** A PDL editor with live validation. Saving compiles against the registered read models and the latest event schemas, and registers a server-owned projection. Save is refused when there are errors, when the read model is defined by code, or when another projection already targets it.
- **Inferred read models.** Save a projection without a read model, name one, and the kernel infers its schema from the events. Read-model types can be created and edited in the Workbench too, and types defined by code are locked.
- **Preview before you save.** Run a draft against stored events and see the instances, without registering anything. You can preview a draft read model with the draft projection. The editor saves through the kernel's `IProjections.Save` API.
- **Graph preview in memory.** The first 1,000 relevant events run through the real graph engine, no graph database and no save, with nodes, edges and a view. Start with the Organization example, pick a starting label, depth and optional root filter, and see which events couldn't apply without stopping the rest of the preview.
- **From prototype to code.** The kernel generates declarative or model-bound client code for C#, TypeScript, Kotlin (declarative only) and Elixir from a declaration.
- **Ad-hoc querying.** Send a declaration and get JSON read models over a bounded set of events, without registering it.
- **Definitions compared at connect.** Changes are pushed to every silo without a kernel restart. The kernel looks at the actual history and decides between doing nothing and a full replay, and versions or tags alone never trigger one. You can opt out of rewriting an identical stored definition without skipping validation or definition history.
- **A policy for it.** `definitionEvolution` replays automatically by default, or turns rebuilds into recommendations a human approves from the Workbench or the CLI. Global projections get a recommendation even on `Automatic`. The [policy](https://www.cratis.io/chronicle/projections/registration-lifecycle/) holds back the rebuild, not the new definition for incoming events. `PartialOnly` runs safe partial replays and recommends full ones; `Manual` recommends both. You can perform or ignore a recommendation from the CLI.
- **Shadow rebuilds.** A replay builds into a shadow container and is promoted when done, with older versions kept as configured and indexes recreated. The old collection or table becomes a revert container. Cleanup runs at the next replay and counts replays per store, namespace and model, not days. It doesn't roll anything back for you.
- **Safe with older clients.** An older client's registrations never retire or replay anything, you roll back by redeploying the previous code with a higher software version, since an older image's registration is ignored, and client-owned and server-owned projections can't retire each other. Only a complete set from the owner can retire a missing projection. Saving one in the Workbench doesn't retire its neighbours, and retirement leaves the stored data alone.
- **Global projections** share one read model across namespaces. MongoDB retries clashing updates for simple property mappings; joins, children, removals and graphs don't get that protection.
- **Check registration before relying on a view.** One bad definition doesn't roll back the others. In .NET, `IEventStore.Registration` reports failures even if retries continue in the background, and successful registration still doesn't mean the observer has caught up.

### Sinks

- **MongoDB** by default, **SQL** on SQLite, PostgreSQL or SQL Server, and **Neo4j** for graphs, plus your own graph sink. A custom graph sink applies each changeset atomically and creates indexes and constraints from the definition. Replay marks what it rewrites and sweeps only the untouched elements owned by that projection. Neo4j defaults to a database per event store and namespace; you can use one shared database in development. The in-memory graph sink is both a reference implementation and a way to test without Neo4j. MongoDB convention packs affect your driver queries, not how Chronicle's read-model APIs serialize the model.
- **Projections that publish events.** Point a projection or reducer at an event type and the folded state is published to the outbox or a named sequence, with deterministic publication identity. Guardrails reject PII-carrying targets, private types in the outbox and duplicate publishers, and a replay appends new publications instead of rewriting public history. Preview, code generation and Workbench authoring for event targets aren't there yet. The last event that observer published for the key is its next starting state, so state and publication commit together. Subject, correlation, identity and causation carry through, with a link back to the producing step. An identical retry reuses the publication; a retry with different content fails. No change publishes nothing, and removal fails rather than retracting a published fact.
- **Redelivery after a crash.** By default, a read model keyed by event source ID can skip events it has already folded. That watermark doesn't cover keys that collapse several sources onto one instance, like a global total.

### Read models

- Keyed and collection reads, materialized pagination, observing a collection or a page, and watching changes. Observing gives you a replacement snapshot. Watching gives you the changed key, the state and a removed flag, so you can update just one row.
- **Read-model reactors** for added, modified and removed instances.
- **Snapshots per instance.** See how an instance got its value, one correlation at a time. Projection snapshots rebuild state after each correlation group. Reducer models don't return that history.
- **Decision reads and per-stream read models**, like one account's monthly stream guarding a withdrawal. A monthly balance needs the stream ID as well as the account. Reading it doesn't guard a withdrawal; a stream-scoped decision read does.
- **Consistency choices:** passive, materialized, or wait for the observer. A passive read folds one source's events on demand. Materialize joins and models routed by event content when they need events from other sources. In .NET, check the append and then [check `WaitForCompletion()` too](https://www.cratis.io/chronicle/read-models/consistency/). The write can succeed while the observer fails or the wait times out.
- **Read protection** in .NET hosts, refusing raw reads in a decision unless you open an allowance. In ASP.NET Core, ask the request's unit-of-work owner to commit early through `IUnitOfWorkCompletionFeature` if you need to return a conflict. The outcome names the model and key and, when known, the conflicting event.
- **Releasing PII** for the resolved subject, defined semantics for missing versus empty child collections, querying the backing store directly, and explorer and lookup contracts. In .NET, a nullable child collection distinguishes missing (`null`) from stored empty (`[]`). A supported non-nullable collection reads as empty either way.

### [Reducers](https://www.cratis.io/chronicle/reducers/)

- Folds with state-dependent logic, self-reducing read models with static `Reduce` methods, batch reducers and passive reducers. Chronicle fingerprints reducer code so a code change can trigger a rebuild with the same subscriptions. For newly handled types it can replay just their events if they come last for each source. Interleaved history and projection backfills need a full rebuild. A passive reducer folds events when you read; an inactive one stops observing but still reads stored state, which may be stale or missing.
- Sequence and inbox selection, subscriptions to external stores, filters by tag, source type or stream type, and documented handler selection and failure behaviour. In .NET, the parameter types pick the handler, not its name. A batch is one source's matching events in the current page. Returning `null` deletes existing state; return `current` to ignore an event.

### [Reactors](https://www.cratis.io/chronicle/reactors/)

- Side effects outside the append path, with a stable identity that survives renames.
- `OnceOnly` (with an honest note that recovery and catch-up can still invoke the handler), replay handlers, replay begin and end notifications, and start at tail.
- **[Delivery identity](https://www.cratis.io/chronicle/reactors/delivery-identity/)** as a key for idempotent side effects. The id identifies the repeat; it doesn't make a call to another service atomic. Give it to a receiver that deduplicates requests. Kotlin and Java don't supply the id, so build one from the store, namespace, sequence, reactor and event position.
- Return events from a reactor, protected by derived keys.
- Batches with per-partition failure or delay, fluent registration, and runtime registration of JSON events without a class. Register a typed delegate or a catch-all, or name a type and generation at runtime and handle its JSON.
- Sequence and inbox selection, external store subscriptions and filters.


## Branching and rehearsals

This has shipped, and it's the feature we most want people to know about. Everything here is ✅.

- **Rehearsals.** A named stage inside your production deployment, with its own data. It sees production live, and nothing it does changes production. Names are case-insensitive, start with a letter, run to 32 characters, and `Production` and `Main` are reserved. There's no lease. A first append can register a rehearsal with merging off, and the rehearsal sees production's global seeds without running them again.
- **Branches.** A runtime copy of production or of a rehearsal, with a kind (like `Simulation`) and an identifier your application chooses. It records the tail of the log as its fork point. A branch of a branch isn't allowed.
- **Leases.** A branch must have a lease and a grace period, so an abandoned branch can't live forever. It moves through Active, Expiring, Expired (read-only, but renewable, mergeable or discardable), Purged, Merged and Discarded. Appending renews the lease, and a sweep runs every minute. You choose both durations. The last fifth of the lease is the warning; appends renew at most once per tenth of the lease. If several transitions happened between checks, Chronicle records them in order.
- **The lifecycle is events.** `BranchStarted`, `BranchRenewed`, `BranchExpiring`, `BranchExpired`, `BranchMerged`, `BranchDiscarded`, `BranchPurged` and `RehearsalRegistered` land in the namespace's system sequence, and a catalog per namespace keeps the ended ones too.
- **Working in a branch.** `Branches.ForRehearsal(name)` or `branch.GetEventStore()`. Every event sequence is branched. The outbox and inboxes stay in production.
- **Fork-point reads.** A branch reads as its origin up to the fork, then its own events. Origin events after the fork never show up.
- **Concurrency and uniqueness across the whole path.** The origin's events count for concurrency, and a value taken in production can't be taken again in a branch.
- **Safe by default.** Projections and reducers run in a branch. Reactors don't, unless they opt in for that branch name. In a rehearsal they run on the rehearsal's own events only. Webhooks and store subscriptions never run there.
- **Copy-on-write read models.** A read looks in the branch, then the origin. The first change copies the instance, removal writes a tombstone, and a branch keeps its fork-time view by copying an instance before the origin changes it.
- **Rehearsals see production live.** Production events are copied into the rehearsal's log in a stored order with watermarks, and production changes are applied to the instances the rehearsal copied, including when production's observer is behind or ahead. A rehearsal gets its own event-store database; a branch uses separate tables or collections in its origin's database. Read models sit beside production's. After a rehearsal's first write, it stores a copy of every new production event.
- **Merge.** Append everything, or chosen sequence numbers, back to the origin. The whole merge is rejected if the origin got events for the same event source after what the branch saw. It's idempotent and resumable, and merged events record where they came from. A rehearsal merges only if it was registered with merge allowed. A live rehearsal can still lose a merge: seeing a later production event isn't the same as having based the write on it. Copied production events never merge back. A successful merge clears the branch or rehearsal's events, observers and read models, even if you merged only selected events. A rehearsal starts empty next time.
- **Discard and purge.** Discarding, or running out the grace period, deletes everything the branch stored. For a rehearsal, you can [dry-run the discard](https://www.cratis.io/chronicle/rehearsals/) to see the database and containers it would touch. Actual discard is only available for branches today.
- **Replay inside a branch**, into its own container. Replaying in production also replays in every open rehearsal and branch. The frozen view and in-branch replay apply to event-log models. An inbox view reads the origin as it is now and can't be rebuilt inside the branch.
- **Redaction and revision propagate** from production into the rehearsals and branches that saw the event. A correction made in a rehearsal or branch stays there; you can't edit through to the origin. Propagating a production correction doesn't replay reactors.
- **Personal data stays consistent.** A rehearsal or branch uses its namespace's encryption keys, so a subject is the same person everywhere. Only production can erase a subject or allow a new key. Erasure reaches the rehearsal's and branch's own events as well as their copies and rebuilt views.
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
- ✅ **[Saved event queries](https://www.cratis.io/chronicle/workbench/saved-queries/).** Keep an investigation you want to run again instead of rebuilding its event filters each time.

## Chronicle clients in six languages

Chronicle's [clients](https://www.cratis.io/chronicle-clients/) all talk to the same kernel over the same gRPC contracts, so a projection declared in Kotlin is the same server-side definition as one declared in C#. They aren't equally mature, though, and we'd rather show you where each one stands than let you find out.

- ✅ **.NET** (`Cratis.Chronicle` on NuGet), with packages for ASP.NET Core, Aspire, testing, xUnit integration, the embedded Workbench and code analysis.
- ✅ **TypeScript** (`@cratis/chronicle` on npm).
- ✅ **Kotlin and Java** (`io.cratis:chronicle` on Maven Central), with a Spring Boot starter and a testing artifact. Kotlin gets suspending calls and Java gets blocking facades and bridges. You can tune keep-alives and call deadlines for the proxy between the client and the kernel.
- ✅ **Elixir** (`cratis_chronicle` on Hex). Watch doesn't replay changes missed across a reconnect. Read current state again if you need to catch up.
- 🧪 **Go** (`github.com/cratis/chronicle.go`). The client can recover a normal session and register again, but a watch ends on interruption. Watch readiness isn't a snapshot, and classified models can't be watched. Register seeders explicitly and pass the unit-of-work owner yourself. A short-lived tool without observers can skip the long-lived session.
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
- ✅ **Testing.** In-process scenarios, assertions and in-memory artifacts, plus xUnit fixtures that run the kernel in a container, in process, out of process or on Orleans, a `ChronicleWebApplicationFactory` and an event-append collection. TypeScript has in-process event, read-model and reactor scenarios, and the JVM has in-memory scenarios. Elixir's `InMemoryKernel` doesn't cover stream closure or projection queries.
- ✅ **The embedded Workbench**, hosted inside your own app.
- ✅ **81 Roslyn diagnostics with 6 code fixes**, covering event-type hygiene, reactor and reducer signatures and purity, declarative projections and constraints, model-bound mapping, PII and encryption misuse, event-type migrations, batch observers, graph views, scenario misuse and DCB concurrency scopes.
- ✅ **Kotlin Spring Boot starter.** Auto-configuration, properties, artifact activation through beans, namespace resolvers (fixed, header, subdomain, authentication), and identity, causation and unit-of-work filters.
- ✅ **[Concurrency defaults differ](https://www.cratis.io/chronicle/clients/where-the-clients-differ/).** A plain .NET append normally checks the tail it just read, not your earlier decision or the first write into an empty scope. TypeScript, Kotlin, Java and Elixir don't check by default.
- ✅ **Check results and handle transport failures.** A kernel constraint or concurrency rejection comes back in the result; a broken connection can still fail the call. A .NET batch has one result, while the JVM and TypeScript clients return one per event.
- ✅ **Short-lived .NET clients.** `ForShortLivedProcess` lets a tool or job connect, read or append and exit without the persistent keep-alive or watchdog. Use it when you're not hosting reactors or reducers.
- 🧪 **[.NET serverless mode](https://www.cratis.io/chronicle/clients/dotnet/serverless-mode/)** is for reads and appends from functions that scale to zero. For event delivery to a function today, use a webhook; serverless reactors and reducers can't receive events over HTTP yet.
- ✅ **Seeding differs by client.** A failed .NET seeder leaves the last discovered global declaration in place. TypeScript warns and keeps going; the JVM client doesn't send seed tags and lets a seeder exception propagate.
- ✅ **Examples by language.** Switch between C#, Kotlin, Java, TypeScript and Elixir on the Chronicle docs. When a client can't do that particular job, the tab says so.
- ✅ **.NET registration checks.** Generate a read-only discovery report before registering, including event type identity drift. Use the explicit registration outcome for readiness; a connection alone doesn't mean registration succeeded.
- ✅ **Another event store from .NET.** Explicitly connect to a foreign event store when you need it, rather than changing the application's own store.

## Cratis Choreography: work that outlives a request

✅ [Cratis Choreography](https://www.cratis.io/choreography/) is the Orleans runtime behind Chronicle's jobs. You can use the core runtime in your own application without using Chronicle.

- ✅ **[Workflows](https://www.cratis.io/choreography/workflows/).** A workflow is a durable graph: it can make a decision, wait for an approval, signal or deadline, or run branches and join them when all or enough have completed. A run keeps the definition it started with, even if you change it tomorrow.
- ✅ **Workflow journals and triggers.** Keep the journal in Orleans grain storage or in Chronicle events. Start a run from an event, a clock or a state change; signal a waiting run to continue. A workflow action can run an Arc command.
- ✅ **When a retry isn't safe.** Workflow actions have stable idempotency keys. A node can suspend until an answer comes back by key, with a concurrency limit per capability. If the engine can't tell whether an action happened, it stops the run for reconciliation instead of repeating the action blindly. 🧪 Stage uses this path for Screenplay abilities in the sandbox.
- ✅ **[State machines](https://www.cratis.io/choreography/state-machines/).** Guard transitions and run entry and exit actions in order. Store the state directly or record transitions as Chronicle events and read the state back as a read model. The machine recovers its current state on activation. An action can be used in a state machine and in a workflow.
- ✅ **[Operation history](https://www.cratis.io/choreography/operations/).** Track what a person did as one operation, with its own id and the positions of all the events it produced. Query that history by scope or actor.
- ✅ **Undo and redo.** You define the inverse command and when it's allowed. Undo and redo are new operations linked to the original, not a revision or a replay of its events. If the latest operation can't be undone, the engine doesn't silently skip it. The TypeScript client has an HTTP transport and React controls; the host owns the routes, identity and authorization.
- ✅ **[Your own jobs](https://www.cratis.io/choreography/jobs/).** Plan steps and stages up front, watch progress, and run steps in parallel within a limit. A step interrupted by a restart can run again, so make it safe to repeat. These are jobs you define in your application, not the jobs you administer in the Chronicle Workbench.
- ✅ **Admission and drain.** Check policy before a job starts, resumes or moves to its next stage, record outside callbacks while it runs, and drain ongoing work when its permission changes.
- ✅ **Worker grains.** Use an in-memory worker for background work you can afford to lose. Durable jobs default to placement on eligible silos with more CPU, memory and activation headroom.
- ✅ **[Hosting](https://www.cratis.io/choreography/hosting/) and storage.** Co-host the silo, scope work by tenant, and choose in-memory, MongoDB or EF Core storage for jobs. Register the job runtime in one call, or use its workers, serializers, typed grain keys and job logging scopes on their own.
- ✅ **Live collaboration rooms.** Share ephemeral presence, cursors and selections in your own board or editor without storing them as business events.
- ✅ **Test the recovery path.** Start with an isolated grain, then exercise restart and drain on real storage when that's what your application depends on.
- ✅ **[Startup patches](https://www.cratis.io/choreography/patching/).** Patches are discovered by convention and recorded per store after they succeed. During a rolling deploy the newest host applies them. A failure stops startup and leaves the patch to be retried.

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
- ✅ **Command operations.** Side effects are returned as operations, executed in order and compensated in reverse when that's possible. An operation can be backed by a Screenplay system ability, and there is a guide for moving a service write into an operation. Failure doesn't always mean nothing committed: Arc doesn't reverse committed work or guess how to compensate when the commit was mixed or is unknown.
- ✅ **Transactional commands.** Chronicle events and transactional appends commit as one batch, and other writes coordinate through operations. Nested event-only commands can join the outer commit; multiple commands returned by a reactor each have their own transaction.
- ✅ **Validation severity.** Information, Warning and Error results, with warnings confirmed by the caller through a header. Results the threshold allows are removed, not sent back as advice on success. The HTTP cap and any stricter command policy still apply; authorization isn't a warning you can waive.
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
- ✅ **Controller-based queries.** Keep the MVC GET route, binding and injected services, and return a paged `QueryResult`.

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
- ✅ **Verified callers, Kubernetes workload callers and capability hosting.** Signed browser callers, projected service-account tokens on a capability port, and dedicated ports that require verified callers and record capability causation in Chronicle. `IVerifiedCallerAccessor` gives your code the verified request facts, including workload callers that don't represent a tenant.
- ✅ **Endpoint groups.** Serve internal commands and queries on their own local ports, with route prefixes and proxies per group.
- ✅ **`/.cratis/me` and identity details.** App-specific details for the frontend, replacing the old identity cookie, and `IIdentityProvider` to read or change them.
- ✅ **Development principals, users and tenants.** Simulate users and roles with local headers on a loopback-only dev host, and feed `/.cratis/users` and `/.cratis/tenants` to dev tooling.
- ✅ **Tenant resolution.** Fixed, header, query, claim or your own strategy, with storage deciding where data goes. AuthProxy can check that the tenant exists; register `ITenantMembership` in Arc to check that this caller may actually use it.
- ✅ **Personal access tokens.** A resource-local PAT module with a trusted store, recovery authority, policy and a refusal suite every adapter must pass. **PAT audit with Chronicle** records audit events and an owner listing, and is explicitly audit-only. Chronicle records issuance and revocation with the resource, tenant and person, not the secret. That's an audit trail, not the authority to accept or revoke a token.
- ✅ **Secure defaults.** Forwarded-header trust and discovery access are locked down by default, and there's an upgrade guide for older applications. Introspection endpoints have a production access policy.
- ✅ **Connection resolution contract.** A language-neutral REST contract for resolving per-tenant storage connections for Arc and Chronicle, with an Azure package.

### Availability

- ✅ **An availability engine.** Refuse commands and queries for parts of the app that aren't available to a tenant, user or system, and tell the client why.
- ✅ **Audiences** from tenant, user and system grants, **gate expressions** (for, when, with) with three-valued results and reasons, and **context values** at application, module, feature and slice level, resolved once per request.
- ✅ **Suspending parts.** Suspend and resume a module, feature, slice or part for a tenant, user or system, without declaring anything first.
- ✅ **Typed declarations and a manifest.** Availability is readable as data through `IAvailabilityManifest`, and a shared manifest JSON format with test vectors lets the other language ports evaluate the same thing. Read the declared audiences, conditions and gates from the model, and use `Alternatives()` to see the different ways a gate can open.
- ✅ **Overrides** in layers, which is what rehearsals use.
- ✅ **One declaration, three surfaces.** Unavailable parts are refused over HTTP, hidden in React, and disappear from MCP tool lists.
- ✅ **Grant every declared audience locally.** The switch is off by default and allowed only in development, local and test environments. Arc refuses it in production.

### Rehearsals

- ✅ **Declare, select, configure and audit rehearsals.** Covered in detail in the rehearsals section above: who may select them, granted audiences, suspended parts, per-rehearsal configuration, MongoDB and EF Core overlays, and an audit of every selection and override. Outside development, switching is off by default. Arc has to allow it, the caller has to pass the rehearsal's access rules or your switching policy, and an AuthProxy deployment has a separate operator lock. Configuration not overridden still comes from production, so set the partner's sandbox address explicitly. Tenant and rehearsal switches, refused rechecks and overrides leave a trail in structured logs and OpenTelemetry even without Chronicle.
- ✅ **Find out which stages you can use.** `/.cratis/rehearsals` lists access, a refused selection says why, and AuthProxy can ask Arc to revalidate a selection without recording another switch.
- ✅ **Start a simulation in code.** Inject `IBranches` to start a branch from the request's current stage and enter its read-model overlay when you query. The browser's rehearsal control and request headers can't select a branch.
- ✅ **An old tab can't silently save in a different rehearsal.** `/.cratis/me` reports your current context and switching permissions. Generated commands send the context they loaded in, and Arc refuses a mismatch before running the handler.

### MCP

- ✅ **[Arc MCP](https://www.cratis.io/arc/backend/csharp/mcp/).** Your existing commands and queries become Model Context Protocol tools that keep validation, authorization and tenancy. There's a quick start with a personal access token.
- ✅ **Opt-in exposure.** Choose what becomes a tool, with read and write scopes and a startup tool catalog. `ExposeQuery<T>` can select a read-model query by code; an exposed tool needs an explicit name and description.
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
- ✅ **Event tags, completing streams, stream decisions and concurrency scopes** straight from command metadata. Take tag values from command properties or results, and close a named stream after commit for one entity or for all of them. A stream decision ties the append to the revision it read, including a stream that was still empty.
- ✅ **Occurrence commands with receipts.** A redelivery reuses the recorded outcome. When scheduled work falls due or startup work runs, the receipt commits with the events. An email sent outside that commit still needs its own duplicate check.
- ✅ **Causation recording** that keeps `[PII]` and `[NotAudited]` values out. In background work without an HTTP request, use `ISystemExecution.As(principal)` to record who caused the events.
- ✅ **Compliance subjects and PII release.** Choose whose key encrypts the events, and release values on supported queries.
- ✅ **Read protection, on by default.** Command reads are guarded so a decision on stale state is refused. Off, Measure and On modes, a Measure report for adoption, certified validators and protected key accessors. Use `[Unprotected("why")]` only when a stale read is fine; the reason goes to telemetry, and calls to other services aren't guarded. Operations can lower the compiled mode without rebuilding, and validators that opt into explicit decision tokens need an untrimmed JIT runtime.
- ✅ **Read models injected by key** from Chronicle, EF Core or MongoDB, with failures surfaced as validation, authorization or configuration errors. A command key, a caller claim or the command's own stream can pick the state passed to `Handle`, which you can test by calling it with that state.
- ✅ **Aggregate roots**, for deciding from one entity's history. Apply events against that history and return validation or concurrency failures through the command result.
- ✅ **Reactors that return commands**, so follow-up work is validated and authorized through Arc. Run them as an explicit system actor and handle an expected refusal without failing the observer partition. Independently of replay policy, choose whether the reaction's clock uses the event time or delivery time.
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

- ✅ **[Arc for TypeScript](https://www.cratis.io/arc/backend/typescript/getting-started/)** (on npm). `@command()` commands with `@field`, or `defineCommand` with Zod; the validate route, `provide()`, execution scopes; validators, severity and shared rules; authorization, JWT bearer, EasyAuth, signed forwarded identity v1, v2 and v3, on-behalf forwarding and `/.cratis/me`; introspection and OpenAPI 3.1; Express, Fastify, Hono and a standalone Node host. It doesn't claim identical behaviour to .NET everywhere. Availability gates run before authorization, with a generated availability tree for the client and specs against the shared manifest vectors. The standalone Node host serves static files and falls back to the SPA.
  - 🧪 Marked Bounded: artifact discovery, command operations, read models by key, model-bound queries, observable queries, tenancy and rehearsals, the proxy generator, the ESLint plugin, MongoDB and Drizzle (with PostgreSQL NOTIFY observation), testing scenarios, telemetry and `@cratis/platform`. The Chronicle package is published but described as experimental. TypeScript read models can answer GET or `QUERY`, render and intercept results, and stream RxJS updates with guards and deltas through a shared hub or a dedicated connection. The Chronicle integration routes returned events, batches nested commands in a single store, and supports event source definitions, compliance and `@onceOnly()` reactors. Pipeline scenarios cover commands, queries and live results; seed a Chronicle scenario to check only the events the command added. `@cratis/platform` brings Arc and Chronicle together for Node.
- ✅ **[Arc for Kotlin and Java](https://www.cratis.io/arc/backend/kotlin/)** (on Maven Central). Model-bound commands and queries through KSP and a Gradle plugin, a Spring Boot starter, coroutines and Java async, multi-returns, live queries, `QUERY`, Spring Data `Pageable`, validation, authorization, tenancy, availability, Spring Data JPA and MongoDB, Chronicle integration, OpenAPI 3.1, observability, testing, KSP diagnostics, binary-compatibility baselines and TypeScript proxies. The JVM port also has authentication handlers, Microsoft identity and development users and tenants. KSP carries concept and annotation rules into the clients; Chronicle commands can check concurrency per event source, use tenant read models and run in scenarios backed by an in-memory event log.
  - 🧪 Signed forwarded identity (off by default) and rehearsals are Partial.
  - 🚧 Scheduling an event in the same append as a command's events is on main, not yet released.
- 🧪 **Arc for Go.** Pipelines, model-bound commands and queries, filters, scopes, severity, live queries with hub, guards and change streams, availability, the `arc-vet` analyzer, UI-language vectors, chi, echo and gin recipes, JWT, CORS and CSRF, and an OpenTelemetry recipe. Partial: rehearsals, command operations, aggregates, `arc-gen` (TypeScript proxies, OpenAPI and Screenplay export) and the Chronicle and MongoDB modules, which have no published version yet. Go has command context and response value handlers, and its opt-in aggregate query health feed is restricted to administrative roles. `arctest` runs commands and queries and collects live results with time, size and result-count limits.
- ✅ **Arc for Elixir** (on Hex). Commands, queries, validation, concepts, authorization, tenancy, localization, Phoenix and Plug hosting, LiveView, React proxies, the event-model explorer, availability (without the grant-all switch or MCP filter), rehearsals and ARCE analyzers. Return Chronicle events and schedule another event in the same append; follow the command through Telemetry and Logger by correlation id, or run a command or query scenario without a web server. The integration's repository tests use an in-memory kernel; its docs don't claim live-kernel verification there. 🧪 MongoDB support exists but isn't on Hex.
- 🧪 **Arc for Python** (install from git, not on PyPI). Commands, queries, live queries, validation, concepts, DI, tenancy, authorization, introspection, proxies, rehearsals, availability, MongoDB, Chronicle, an event-model explorer and testing. No OpenAPI, MCP, command operations, own telemetry, or live queries over Chronicle read models yet. Run on ASGI or mount at the root of an existing Starlette app, with lifecycle callbacks. The Chronicle integration can append a fact and schedule its expiry together, work in a branch or rehearsal and test commands against an in-memory store. Signed identity from AuthProxy needs an ASGI host that exposes the client certificate; it's not the full .NET verified-caller surface.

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

- **Storage and credentials aren't at parity.** MongoDB is available on .NET, the JVM and Python; the TypeScript adapter is bounded, and the Go and Elixir modules aren't published to their usual registries. The Neo4j adapter is .NET-only. The resource-local personal access token adapter is on .NET. Signed browser identity in Python isn't the same thing, and the Go and Elixir ports don't have that adapter.

### Arc in the browser

You don't need React to use the generated proxies. Arc's client takes care of talking to the app; Components is a separate layer for when you want the controls too.

- ✅ **`@cratis/arc` without React.** Run commands and queries, validate drafts with TypeScript `ruleFor()` rules and custom messages, read identity, send messages and localize the UI.
- ✅ **A `CommandResult` you can act on.** See success, authorization, validation failures, exceptions and the returned value, with a correlation id to follow the call.
- ✅ **[`<Arc>` for React](https://www.cratis.io/arc/frontend/react/).** It sets up the clients, identity and live-query transport. Configure the origin, API path or microservice where the UI talks to Arc. Nested providers have their own caches, but don't isolate authentication.
- ✅ **Identity in the browser.** Refresh the in-memory `/.cratis/me` result after sign-in, clear it after sign-out, and reconnect live queries when credentials change. `useIdentity()` exposes typed details; `RequireRole` separates loading from refusal. The server still decides.
- ✅ **Availability that changes while you're looking.** `AvailabilityProvider` follows a live query; `RequireAvailable` can hide or bring back a menu item or screen without a reload.
- ✅ **Commands as drafts.** A generated command's `.use()` gives you the draft, a setter and a way to clear the fields. Change tracking compares against a baseline; a successful save accepts what you sent, not what you typed while it was saving.
- ✅ **One Save button for several editors.** A command scope executes the changed commands registered with it and keeps their results separate. It isn't a transaction and doesn't recursively save nested scopes.
- ✅ **[Arc's own `CommandForm`](https://www.cratis.io/arc/frontend/react/command-form/).** Text, number, range, checkbox, radio, select and text area edit the command you'll submit. Put fields in columns or your own layout, or use `asCommandFormField` to bind a control you already have. Descendants can read the same command, validation and saving state.
- ✅ **Earlier feedback and loaded values.** Opt into debounced `autoServerValidate` for server-only checks while someone edits; submission still validates. Populate the form from a single-object query, or load one field's choices from another. The form doesn't supply loading or error UI for the population query.
- ✅ **Queries that wait for what they need.** Use `when()` to wait for a selection and `useSuspense()` to leave loading and errors to the parent boundaries. `useWithPaging()` asks the server for the page and sort order; `QueryScope` lets a section share a loading indicator.
- ✅ **Fewer live connections.** Matching consumers can share one subscription, different subscriptions can share a hub connection, and a quick return can reuse a cached subscription. `useChangeStream()` reports added, replaced and removed rows from snapshots. It's not an audit log and doesn't need an event store.
- ✅ **Live-query diagnostics in the browser.** Inspect cached queries, connections and subscription owners with `getSnapshot()` or `snapshots$`, and compare them with the server's health feed.
- ✅ **Messages between components.** A list can tell a details panel which row you picked through typed, scoped messages. The React subscription goes away with the component.
- ✅ **Dialogs you can await.** Open a dialog, wait for the decision and read the value it returns. You supply the renderer.
- ✅ **[Application context](https://www.cratis.io/arc/frontend/react/application-context/).** A feedback button in the header can read the focused slice, current screen and open dialogs without being part of any of them.
- ✅ **View models if you want them.** `@cratis/arc.react.mvvm` puts behaviour in React-free classes with observable state and TSyringe constructor injection. Read identity, send messages, open dialogs and use navigation notifications or local storage without calling a hook.
- ✅ **Client localization.** Start from the server's language, switch without reloading and reconnect the affected live queries. Use `renderWithLocale` to test it.
- ✅ **Small React primitives.** The Storybook covers sections, grids, dividers and badges in light and dark themes.
- ✅ **Vite and linting.** `@cratis/arc.vite` has metadata and localization plugins, and the Vite guide shows how to proxy HTTP and live WebSockets locally. `@cratis/eslint-plugin-arc` can skip generated proxies and flag hooks in view models, untranslated text and untyped identity details.
- ✅ **[A tutorial](https://www.cratis.io/arc/tutorial/) and [a guide to vertical slices](https://www.cratis.io/arc/vertical-slices/)**, plus worked scenarios, a glossary and troubleshooting.

## Fundamentals, Specifications and Architecture

- ✅ **[Fundamentals](https://www.cratis.io/fundamentals/) for .NET** . `ConceptAs<T>` value types that serialize as primitives across JSON, BSON, EF, OpenAPI and proxies; convention-based dependency injection; type discovery with a compile-time source generator; `Result`, `Option` and `Catch`; generated values (strategies, patterns, secrets and tokens, SHA-256, test helpers); Point, LineString and Polygon; serialization for derived types, complex-key dictionaries and `DateOnly`/`TimeOnly`; strongly typed metrics and traces through Roslyn source generators; shared OpenTelemetry defaults; library guidance. Convention-based DI finds `Foo` for `IFoo`, and a value generator can read the context it's generating for.
- ✅ **Fundamentals for TypeScript.** `ConceptAs`, `Guid`, `DateOnly`, `TimeOnly`, `TimeSpan`, property-path proxies, `ValueMap`, a JSON serializer, `@field`, derived types and geospatial, plus `@cratis/eslint-config` presets. `ValueMap` lets two separately created keys with the same value find the same entry.
- ✅ **Fundamentals for Go.** Correlation context and UUIDs, dates, times and durations in the .NET wire format. The enum and dictionary-key corpora check compatibility, not extra runtime types. 🧪 Typed concepts, naming policies and dependency injection with constructor planning are Partial, and 🚧 constructor-plan preflight docs are on main.
- ✅ **Fundamentals for Kotlin and Java**. `ConceptAs<T>`, `CorrelationId`, generated values, `Result`/`Catch`, derived types, naming policies and Jackson modules. 🧪 Its docs aren't on cratis.io yet and are being reworked.
- ✅ **[Specifications](https://www.cratis.io/specifications/)**. Given/When/Then for xUnit, NUnit and TUnit, and a native runner on Microsoft.Testing.Platform with a console tree, Markdown, JSON and GitHub-summary reports and phase timings. Guides for running fast (sharding, filtering), structuring specifications and integration specifications, bundled analyzers and an upgrade guide.
  - 🧪 Shared resources with isolated leases are experimental.
  - 🚧 Support for a newer .NET target is on main.
- ✅ **Architecture rules.** `Cratis.Architecture.CodeAnalysis` has 26 rules: exception naming, no built-in exception types, no regions, `LoggerMessage` logging, no `IServiceProvider` injection, no `async void`, no blocking on async, no test types in production, namespace and folder alignment, no `Async` postfix, Fundamentals traces and metrics, and more. The rules also catch oversized files, constructors with too many dependencies, concrete-type injection, unused interfaces, unhandled async calls and the wrong logger category.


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
- ✅ **DataTables and DataPage.** `DataTableForQuery` and `DataTableForObservableQuery` render query results, live for observable queries, and `DataTableCore` renders local arrays. DataPage turns a generated query into a list-and-detail screen: a paged table, and the selected row's actions and details beside it. The same `Column` describes typed cells, sorting, filters and selection in all three.
- ✅ **FilterPanel and QueryStatus.** Narrow a data view by choices, ranges and dates, and show the state of a query.
- ✅ **PivotViewer.** Explore a collection as cards, with dimensions, filters, search and details, and a guide for keeping it fast.
- ✅ **TimeMachine.** Browse version snapshots and the events behind them on a timeline. It fits event-sourced history naturally.
- ✅ **ObjectContentEditor and ObjectNavigationalBar.** Inspect JSON as a property table, edit its top-level values, and keep a breadcrumb back to the root while you drill into nested objects.
- ✅ **Generated fields inside your own form.** Use `AutoCommandFields` in an existing form or dialog, skip the fields you want to write yourself and replace controls through the field registry.

### Components: everyday controls and authoring surfaces

- ✅ **The basics.** Dialog, ConfirmationDialog and BusyIndicatorDialog, an app-wide notification queue you can use from plain modules, display elements for status, identity, progress and loading, Dropdown and Menu, and common controls such as combobox, date picker input, number input, icon, page, form element, action menubar and error boundary.
- ✅ **Canvas.** A pan-and-zoom board with a minimap, regions, notes, chat bubbles and messaging, with Toolbar and FloatingToolbar for tool palettes and per-item actions. Put React content and Pixi graphics on the same board. Canvas handles the viewport and measurements; your app owns storage and collaboration.
- ✅ **Chat.** Topic-based conversations beside the main view, with mentions, emoji and actions. `ChatSidebarForObservableQueries` binds it to two observable queries. Pass arrays and callbacks yourself, or use the live adapter for topics and messages with separate loading, error and access-denied states.
- ✅ **ComponentPicker.** The user points at a rendered component, and the app can attach feedback to it or propose a change. Showrunner Notes uses it. The picker reads a component's identity and editable properties, so you can preview a new label on the button before suggesting it.
- ✅ **Editors.** SchemaEditor for JSON Schema properties without hand-written JSON, ConfigurationEditor for component settings, IconPicker over an icon catalogue the app supplies, and MarkdownEditor.

### Components: tooling

- ✅ **`@cratis/eslint-plugin-components`.** Rules such as `no-root-barrel-import`, `no-hooks-in-view-model`, `onbeforeexecute-must-return`, `no-react-in-kernel` and `no-inert-button`, with opt-in rules against literal colours and inline CSS variables.
- ✅ **`@cratis/components.migrator`.** A codemod from the previous API to the current one for subpath imports, Button props and event callbacks, run with npx or dlx.
- ✅ **Storybook for every renderer** and a step-by-step tutorial. Arc React also has [reusable layouts for your own Storybook stories](https://www.cratis.io/arc/frontend/react/stories/), with a shared stylesheet and a choice of light or dark theme.

### Scene: a UI model that isn't tied to React

Scene is on npm and NuGet. It belongs to the model-first layer alongside Screenplay, which we still call experimental, so everything here is 🧪 for now.

- 🧪 **A records-only UI model.** `Cratis.Scene.Model` and `@cratis/scene.model` describe screens, layouts, templates, forms, contribution points, profiles, themes and packages without any React, DOM or CSS vocabulary.
- 🧪 **One engine in C# and TypeScript.** `Cratis.Scene.Engine` and `@cratis/scene.engine` resolve packages and component names, order dependencies, evaluate layouts and size classes, aggregate contributions and check theme compatibility.
- 🧪 **A React renderer.** `@cratis/scene.react` implements the engine's renderer contract. Native and desktop renderers are designed as siblings, but none ships.
- 🧪 **UI profiles and packages.** A profile lists packages in priority order to resolve abstract component names. Packages are component libraries, styling, blueprints or icon libraries, with declared and ordered dependencies, and the host decides which bundles may run and which assets load.
- 🧪 **Behaviour in the model.** Binding resolution names where a value comes from, guarded actions pick the first command whose condition matches the selected item's state, and command responses are modelled. Command-form geometry and component anatomy are documented contracts. Bind to surrounding data, a query result, a component output or a literal under the same scoping and stale-result rules in C# and TypeScript. A success continuation can pass the id Arc returned to the next screen, checked against both contracts and available only inside that continuation.
- 🧪 **A Screenplay bridge.** `Cratis.Scene.Screenplay` converts `.play` text to a Scene document and back.
- 🧪 **Packages for Components, PrimeReact and Tailwind.** `@cratis/scene.components` exposes Components' Arc composites as Scene components, `@cratis/scene.primereact` maps abstract names to PrimeReact and supports live theme switching, and `@cratis/scene.tailwind` brings styling and themes. Icon libraries use `{library, key, variant}` references, and conformance specs cover every package registry. A profile can choose the Components table and dialog without changing the screen. Scene owns those names; the Components web renderer contract still governs their presentation.
- 🧪 **Queries in a screen.** The host lists its queries, Scene checks the binding and a registry resolves each name to a generated Arc proxy. A query-input form can take text arguments and show a single optional result without running a command.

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
- 🧪 **`@cratis/scene.editor`.** A screen editor, a UI profile designer, a template browser and picker, an app preview and a design-system editor. Edit the reusable template itself, or try a screen on other templates and see what doesn't fit before applying one.
- 🧪 **One extension contract.** `@cratis/scene.extensions` defines React and mount extensions, an `ExtensionContext`, hooks and slot composition, and the same contract works in previews and in the tools that host Scene. Packages can describe editable properties without loading the component and supply their own design-time extensions.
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
- ✅ **Invitations and a lobby.** Signed JWT invitations, invitation token keys, create-organisation and join-organisation flows, and a choice of invitation provider. The invitation stays with the user through their choice of sign-in provider and back to the app.
- ✅ **Account journeys.** Credential linking to prove an extra login, account hand-off from another app, on-behalf sessions where support acts for a user while signed in as themselves, and fresh authentication for operations that need a recent sign-in.
- ✅ **Rehearsals.** The user selects a rehearsal and availability overrides, the app confirms, and any rehearsal headers the caller sends are stripped.
- ✅ **Capability-based admission**, which answers nothing to unknown callers.
- ✅ **Routing.** Public surfaces, webhooks, denied paths, gRPC services, and one proxy in front of several hosts. Each host can have its own backend, sign-in settings and routes.
- ✅ **Operations.** Trusted proxies, backend TLS, data protection, failed sign-in handling, sign-in notifications, error pages, search indexing, well-known pages, telemetry and a management listener.
- ✅ **Hosting.** `Cratis.AuthProxy.Aspire` for Aspire, and guides for Azure App Service and Container Apps.
- ✅ **[Self-hosted identity profiles](https://www.cratis.io/self-hosted-identity-profiles/).** Run without calls to Cratis cloud. The minimal profile uses AuthProxy with your configured sign-in provider. With your own OpenID Connect provider, bearer routes can also take access tokens from your authorization server. Disconnected doesn't mean everything runs in one process.
- 🚧 **Still planned.** A full realm you run yourself, and local personal access tokens for the minimal profile. Don't count those as part of the disconnected setup you can use today.

### Identity: an OAuth 2.1 authorization server

Identity has a released `cratis/identity` image, and its Contracts and AccessControl packages are on NuGet. The `Cratis.Identity` module package isn't published, though, and the project itself says it publishes nothing until its specifications are locked. That makes it 🧪 here: you can run it, but we're not presenting it as a finished product yet.

- 🧪 **Built on OpenIddict 7.** Identity owns policy (accounts, clients, resources and consent), and OpenIddict owns the protocol.
- 🧪 **Strict flows.** Authorization code with mandatory PKCE S256, and no implicit, password or client-credentials grants. Native loopback clients follow RFC 8252: IPv4 and IPv6 loopback addresses on ephemeral ports, and `localhost` is refused.
- 🧪 **Standards.** Resource indicators (RFC 8707) for audience-bound tokens, revocation (RFC 7009), introspection (RFC 7662), server metadata (RFC 8414), OIDC discovery and JWKS, and an opt-in subset of Client ID Metadata Documents for URL-identified public clients.
- 🧪 **Refresh tokens that rotate.** Reuse detection with a single winner, a failed redemption revokes the whole grant family, and every family has an absolute lifetime.
- 🧪 **Token exchange (RFC 8693, off by default) and device authorization**, so a trusted external token becomes a short-lived token for one resource and tenant, and phones, scripts and appliances can pair.
- 🧪 **A scope catalogue** for API and MCP scopes, and one sign-in for local MCP clients.
- 🧪 **Consent and tenants.** GitHub login keyed by the numeric id, so renames don't matter. Consent every time with a tenant picker, and a live, uncached tenant directory that the product answers on every consent, redemption and refresh. It fails closed.
- 🧪 **Connected apps** you can list and revoke through Arc, and consent, device, sign-out and refusal screens you can restyle or replace without rebuilding the image.
- 🧪 **A local development profile** with a loopback issuer and persisted dev keys, refused outside Development.
- 🧪 **Security material.** Documented fail-closed outage behaviour, an independent fence log that survives restoring the grant store and Chronicle (not on NuGet), and runbooks for edge keys, fence-log restore, shared hosts and the control plane. If Chronicle is down, Identity still acknowledges revocation but refuses online refresh.
- 🧪 **Specifications.** DPoP, PAT format, delegation, verified callers, forwarded identity v2, MCP authorization, access tokens and revocation, and the tenant model are signed off. Federation and the compromise matrix are still drafts.
- 🚧 **Account erasure.** The request, events, coordinator and subject-key destruction stage exist, but the full workflow isn't enabled in production.

### Identity: access control

- 🧪 **Roles the product declares.** A product declares its roles, what each carries, whether it's operator-only, and what every command and query requires. Only declared roles take effect. `Cratis.Identity.AccessControl.Declaration` declares them with Arc and reports them through the outbox. A tenant member gets their own assignments and their groups' assignments, including the roles those roles carry.
- 🧪 **The operator side.** `Cratis.Identity.AccessControl.Authoring` assigns and withdraws roles and manages groups, hosted in any Arc and Chronicle app. You can't use a group you belong to to give yourself a role you don't have, or remove the tenant's last access administrator.
- 🧪 **Built-in and machine-caller roles.** `cratis-identity:access-administrator` and `cratis-identity:access-reader`, which product roles can carry. Grant a role to every machine caller or to a named client; that client gets both sets.
- 🧪 **A role authority endpoint**, `GET /.cratis/access/{product}/me`, which AuthProxy consumes.
- 🧪 **Box Office as the tenant source.** Decisions for unknown tenants are refused, and whoever creates the tenant becomes its first administrator.
- 🧪 **UI packages** `@cratis/identity.access-control` and its React package, with an `/access/` shell. We haven't verified that they're on npm. Embed Members, Groups, Roles, Systems, History and Undeclared pages. Undeclared shows assignments waiting for the product to declare the role.

### Ante: invitations and onboarding

Ante is the lobby people pass through when they're invited or sign up. `Cratis.Ante.Contracts` is ✅ on NuGet. The service is 🧪: its image goes to GitHub's container registry rather than Docker Hub, and there's no Helm chart, only a reference Kubernetes manifest.

- 🧪 **Three journeys in one SPA.** Join a tenant, create a tenant from an invitation, or register yourself.
- 🧪 **Invitation tokens.** RS256, with a per-deployment issuer and audience, the host's invitation id as `jti`, and seven days' expiry by default.
- 🧪 **Attested exchange by default.** Signed AuthProxy assertions and a capability bound to the recipient. The legacy exchange is still there.
- 🧪 **Contracts through the outbox.** The host appends `UserInvitedToJoinTenant` or `UserInvitedToCreateTenant`, and Ante publishes the acceptance facts. Once a revocation reaches Ante, it can stop a join or create acceptance even after the initial check, before the append commits.
- 🧪 **Unique organisation names**, through a read model and an append-time constraint. Join invitations can also check with the host whether the person already belongs to the organisation. That's a preflight check; the host still enforces membership uniqueness.
- 🧪 **Legal documents** from an inbox or from files, **branding** with a logo, a CSS URL and a server-rendered loading screen, and two languages. Ante can acknowledge a new set from the host and ask again if the version changes during sign-up.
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
- ✅ **Entitlements** for seats, modules and allowances per tenant namespace. Modules own namespaces and refusals are enforced. Seats are assigned and released, an operation can require one, and the pool can shrink. The check covers commands, queries and reactors, not just menu items. If seat capacity shrinks, the oldest assignments stay licensed first; others keep their assignment and can see where they stand.
- ✅ **Metering and compute admission.** A daily close, overage, and concurrency worked out from facts. Before starting a run, check concurrent work, the operator's allowance and the tenant's budget to decide whether to admit, park or block it.
- ✅ **Trials and suspension**, including read-only tenants. When a trial ends without replacement seats, or the tenant is suspended, people can still read their data but ordinary writes are refused.
- ✅ **Checkout and a customer portal.** Customers buy at the operator's checkout, and portal links are verified.
- ✅ **Audience routing and direct connection.** Chronicle audience tags route outbox events to the intended product or operator, so products can share an operator store. The one-time Cratis Direct connection page is off by default; an authorised administrator can use an enrolment code to link the product to the operator's Chronicle.
- ✅ **Entitlements as availability conditions**, so a module someone hasn't bought simply isn't available. Gates can check the module level, subscription standing or seat count against the same licensing facts.
- ✅ **React components** for entitlements, module filtering, trials, suspension, seats, usage and plans.

### Showrunner: GuestList

- ✅ **Operator-granted audiences** for tenants, users and systems. The newest decision wins, and grants survive a link outage. Grant an audience to a named client or only inside a rehearsal. Withdrawing a tenant grant doesn't undo the grant a person holds separately.
- ✅ **`GuestList.Availability`** implements the Arc availability engine's `IAudienceSource`, reactively.
- ✅ **Reporting.** A product reports the roles it declares and what its model declares. The operator sees declared gates, audiences, systems and rehearsals, and which decisions reached the product, as facts arrive rather than by polling.

### Showrunner: the other parts

- ✅ **Usher.** Users report issues and errors and hold conversations with support, and support sessions run on time-boxed grants. The reporter sees the current slice and recent Arc correlation ids before sending the report. They can grant access for one issue and revoke it, and see when the AuthProxy on-behalf session ran. Chronicle records support and the reporter in causation.
- ✅ **Notes.** A feedback button and component picker, giving, suggesting and withdrawing feedback, and a collecting side that runs in the same kernel or over HTTP. A note can refer to a module, slice, screen or component. The sender gets a live list with the status of each note.
- ✅ **Marquee.** Authored once, shown as a banner or dialog per audience, and acknowledged on every device.
- ✅ **Cue.** A tour is a script of sections, chapters and steps on one clock, with pluggable text-to-speech voice-over. It remembers who has taken a tour.
- ✅ **Playbill.** The `playbill-capture` GitHub Action captures release notes, they're embedded at build time and served at `/.cratis/playbill/v1`. With Arc and Chronicle, the app remembers which releases each person has seen, across devices.
- ✅ **Herald.** Templates per kind and language, refuses to send an e-mail with holes in it, refuses SVG, and delivers over SMTP (MailKit) in the background with retries. It checks the event log for mail still waiting and can write `.eml` files to a local folder in development instead of sending them.
- ✅ **Payments.** `IPaymentProvider`, a Mollie implementation, subscriptions and webhooks. The webhook identifies the payment; the adapter reads it back from Mollie before passing the update to your code.
- ✅ **Stage Manager.** Reconciles `Performance`, `Production` and `Understudy` resources, with Pulumi components. A `Performance` runs one application with an optional lifetime, AuthProxy and, when needed, its own onboarding. A published Stage package can mount in the generic runtime image without an image build per app. A `Production` runs Chronicle with its database and optional graph and sinks; an `Understudy` schedules database and key backups to object storage with manifests and retention.
  - 🚧 Further resource kinds exist as schemas, without reconciliation yet.
- ✅ **Operations watchdog.** Kubernetes checks, a second look before alerting to cut noise, re-alerts and escalation, Discord and e-mail channels, and a dead-man's switch. It can send alerts to Cratis Direct or enrol there as a watchdog.
- ✅ **[Understudy](https://www.cratis.io/showrunner/stagemanager/understudy/).** Schedule Chronicle database backups, optionally including encryption keys, to object storage. Each run gets a manifest and the operator applies retention.
- 🧪 **[Hosting a published Stage app](https://www.cratis.io/showrunner/stagemanager/published-stage-applications/).** Stage Manager rolls out the package and can roll back to a previous release if the new one never becomes ready. It can expire the public route without deleting the application's data and track total and daily CPU and memory use when cluster metrics are available.

### Lens: switch context from the browser

Lens is a browser extension for development hosts. Its publishing workflow is documented, but we haven't verified the store listing, so it's 🧪.

- 🧪 **Context switching.** Pick a user and tenant in the popup. The choice is kept per browser profile and reloads the app's tabs.
- 🧪 **A command and query catalogue.** Lens loads `/.cratis/commands` and `/.cratis/queries` into a namespace tree, so you can execute them with parameters and read the results.
- 🧪 **Header injection,** including WebSocket handshakes, so observable queries carry the context too. SSE isn't covered.
- 🧪 **Headers the app declares** through `GET /.cratis/context`, with variables like `{user.id}`, declared once with Arc's development context.
- 🧪 **Rehearsal and availability overrides** through `x-cratis-rehearsal` and `x-cratis-availability-overrides`. Lens checks `/.cratis/switching` and uses the signed-in page to switch behind AuthProxy; it sends those headers itself only when talking straight to Arc. It reads `/.cratis/me` to tell which choices are fixed or selectable and whether you can narrow or widen what's available.
- 🧪 **Safe by default.** Arc ignores forwarded identity unless `TrustForwardedIdentityHeaders` is on.

### Prologue: from a legacy system to an event model

Prologue is on Docker Hub as extractor, interpreter and receiver images, with `Cratis.Prologue.Contracts` on NuGet. Everything here is ✅.

- ✅ **Capture metadata, never rows.** The extractor reads SQL Server CDC (enabled automatically), PostgreSQL logical replication, an HTTP reverse proxy and an OTLP proxy, and records metadata, never row values. Query strings, identifiers and allowlisted telemetry values are part of that metadata. Write captures to JSON files or send them to the Receiver. It stores them in MongoDB and hosts the Chronicle-backed Workbench.
- ✅ **An interpreter** that proposes an event model by heuristics, optionally refined by an LLM through the providers you configure, and writes it as an extraction result and a Screenplay `.play` file. 🧪 With several services configured, the CLI correlates the evidence per service and writes a module for each. You can try the result in Stage.
- ✅ **A workbench in seven steps:** Systems, Discover, Capture, Explore, Events, Model and Rebuild. Export open suggestions as drafts in the `.play` file. Only accepted slices that replace captured commands go on the rebuild board, to build, shadow and cut over one at a time. Later captures flag command shapes and columns the accepted model doesn't know yet.
- ✅ **Shadowing.** Mirror live traffic to a rebuilt slice and report whether it accepts and refuses the same things. It copies eligible command bodies and compares acceptance or refusal, not full behavioural equivalence.
- ✅ **Code beside the traffic you ran.** With AI configured, Discover maps a connected repo or local folder and points to the lines behind the decisions. Capture puts each HTTP command beside its correlated database transactions and spans. Label a scenario, then compare the routes you ran with the ones found in code.
- ✅ **Review before you rebuild.** A matrix shows which commands wrote which tables and columns. Filter out noise or split successful and refused runs. Accept, rename or reject suggested events, including ones found only in code or from background writes, with the evidence alongside the Screenplay.

### Tools around the platform

- 🧪 **Narrator.** A VS Code explorer for Chronicle: stores, namespaces, event types, read models, observers, projections, paged events and schemas, across several contexts from `~/.cratis/config.json`. It's tagged, but its manifest still carries an early placeholder version and we haven't verified the marketplace listing.
- ✅ **Grip.** Builder images, the `Cratis.Grip.Contract` package and build kits for Axon, C# and Node. Run a supplied builder or implement the contract to turn slices of your event model into code. A builder can take a portable build order and return progress and a schema-checked outcome. It doesn't have to run on the same machine or stack as the caller.
- ✅ **Prompter.** Our documentation assistant on Discord. Hybrid BM25 and pgvector retrieval with a similarity cutoff, answers with citations through `/ask`, and `/issue` to file an issue once you agree. It can ask what you meant, point you at a related issue or offer **Ask a human**. A suggestion isn't consent to file anything.
- 🧪 **Montage** (Docker image). From a prompt to a plan, a voice-over, timing, a package and an MP4, rendered by a deterministic Canvas2D engine, with an editor built on Arc and Chronicle. The browser preview, scrubber and export use the same scene description, including transitions, captions and words timed to the narration. Inspect and redo intermediate assets such as the plan, voice-over or timing without regenerating the whole video.
- 🧪 **Cast** (`@cratis/create-cast` on npm). A `cast.yaml` becomes an event-sourced profile site with a printable CV, a verified badge, `/cast.json`, `/resume.json` and `/llms.txt`. The directory at `cast.cratis.io` collects those profiles so you can find people's career histories and public GitHub work. The public directory is searchable and verifies the badge itself, from the reviewed registry for Core and Partners or from merged public pull requests for Contributors.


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
- ✅ **Generated values.** Server-generated identities and references declared on the concept, with strategies, patterns and a guide to choosing one. They're never caller inputs. They’re generated after authorization and validation. In a specification you can fix the generated value and check it in both the event and the reply.
- ✅ **Clocks and calendars.** `today`, `now`, `date of`, time zones, query calendars, overdue filters and repeatable clock givens for specifications.
- ✅ **Internationalization.** `$strings.<key>` references with a `.strings` companion file per locale.

### Screenplay: the write side and the read side

- ✅ **Events**, including public events, generations (versions) and inline events. Rename an event with `screenplay rename` and it updates references across files, keeps the model identity and pins the type name already in Chronicle.
- ✅ **Commands.** Properties, validation, a `produces` block, handlers, responses and named rules. A command can declare the projection or reducer it reads, down to one payment in one invoice’s transaction stream.
- ✅ **Event sources and streams.** Business categories and streams, commands that route their events to a stream, and concurrency scopes.
- ✅ **Constraints.** Unique values, unique event occurrences and time-interval overlap, checked before an append commits.
- ✅ **Operations.** The external effects a command asks for, with execution and compensation intent visible in the model.
- ✅ **Systems, abilities and extension contracts.** A `system` names an outside business system and an `ability` is one thing it can do. Which extension realizes the ability is decided outside the model, and an extension's `contract.play` manifest lets the compiler type-check how the model uses it.
- ✅ **Contexts.** What a handler, performer, rule or policy is given: `provide` values and caller identity.
- ✅ **Seeding.** `seed` blocks of initial events per event source, for reference, demo or test data.
- ✅ **Read models and queries.** Keys, routing and sinks on read models. Queries have parameters, performers and a row tone that colours rows by derived status. A query can answer once or stay live. Collection filters can be required, optional or fixed so the caller can’t switch them off. A lookup can take several typed key parts, and can take a part from the signed-in caller instead of asking for it.
- ✅ **PDL, embedded.** Declarative projections from events into read models: from-event, from-every, from-all, joins, keys, property mapping, arithmetic, event context, removal and variants. It's the same PDL Chronicle uses.
- ✅ **Graphs.** A `graph` declares node labels, edge types and typed properties, built by graph projections. A query can return ordinary rows, or `collect` nested rows like a person with the groups they belong to.
- ✅ **Sinks.** Logical storage names, like `sink Reporting for readmodels`, that a deployment maps to MongoDB, PostgreSQL, SQL Server or Neo4j.
- ✅ **CDL, the Change Data Capture Language.** `capture` blocks in Translate slices turn external records, or another application's public events, into local events, with typed event keys.
- ✅ **Outbound translation.** Turn private facts into a public event with a projection or reducer. Stage can render the supported cases as Chronicle reactors that publish to the outbox.

### Screenplay: behaviour over time, security and compliance

- ✅ **Reactions and triggers.** Follow-up behaviour on an event or a named application signal: append a fact or run a command. One reaction can have several triggers, including an interval or time of day. It can also declare the trusted caller identity for a command it returns. Write a branch for a refused command, or opt in to atomic production batches so a late refusal doesn’t leave half a batch behind.
- ✅ **State machines and workflows.** A lifecycle stage derived from recorded events, and durable multi-step processes that wait for events or a human approval. Set timeouts and retries, give a wait or approval a deadline, and say where to go on failure, refusal or expiry.
- ✅ **Policies, roles and groups.** Named authorization rules. Declared roles mean a policy with a misspelt role is flagged at compile time (as warning `PLAY1227`, unless you promote it to an error), and groups give membership-based checks. A policy can decide from recorded state. `authorize` admits or refuses the call; `narrow` limits which rows a list returns. A command or query has to pass its own gate and every enclosing feature and module gate.
- ✅ **Personas.** The roles that interact with the application, used by screens, specifications and coverage checks.
- ✅ **Authentication, identity and onboarding.** Sign-in providers, extra caller identity details with exactly one source each, signup, invitations, required terms and email templates.
- ✅ **Environments.** Named configuration values a host must supply, like client registrations, mail servers and credentials, so one model runs in test and in production.
- ✅ **Availability.** Whether a part of the application exists at all for a tenant, user or system, kept separate from authorization.
- ✅ **Rehearsals.** A stage inside the production deployment with its own configuration, availability preset and data, selected per request by an authorized caller. Promotion is a separate opt-in for the generated application. The model alone can’t let a rehearsal merge events into production.
- ✅ **Processing purposes.** Record why personal data is used, and get a GDPR Article 30 processing inventory and DPIA prompts out of the model.
- ✅ **The `agents` block.** An explicit allowlist of the commands and queries an AI agent may discover and call. Being exposed never grants authorization. A model diff separates operations entering or leaving the allowlist from scope and description changes. If either model doesn’t compile, the answer is unknown.

### Screenplay: screens and specifications

- ✅ **Screens at three levels of abstraction**, from intent to concrete components, with a capability matrix.
- ✅ **Layouts and screen templates.** Reusable structure, with `arrangement flow|freeform` slot positioning per size class.
- ✅ **Forms, navigation and interactions.** Command input forms, navigation targets, and `on` blocks that open a dialog, run a command, refresh, or pick between guarded `when … execute` alternatives. Success and failure can take different paths. On success, the next action can open the record using the identifier the command just returned.
- ✅ **Outlets and contributions.** Templates declare outlets, and modules and features `contribute to` them without a central list.
- ✅ **Action subjects.** `for item` row actions with advisory row-menu placement.
- ✅ **UI profile, design system and theme.** Shell, root template, appearance and packages (React Aria by default, PrimeReact as an option), design modes, tokens, component composition, product vocabulary, and theme values for the tokens.
- ✅ **Sample data.** Named packs of representative rows, so screens can be designed before a backend exists.
- ✅ **Specifications.** Given/When/Then scenarios with tables, typed examples, persona callers, `then denied`, execution scope and syntax-only forms. Check which stream an event went to, which tags it carried and which commands a reaction invoked. `cratis specs` can run just one by address or ID, in memory without Stage. The report distinguishes failures from unsupported behaviour and withholds values marked `pii` or `secret`, even in verbose output.
- ✅ **Sub-languages and inline code.** PDL and CDL are built in, and inline language tags like `java` or C# hold target-native bodies.
- ✅ **Redelivery specifications.** Give a reaction the same recorded fact again and check `then no events`, without appending a second copy of that fact.
- ✅ **Script an outside system’s answer.** Give a reaction a payment outcome and check what it asked the service to do, without calling the service. Stage still refuses those reaction calls in a live sandbox.

### Screenplay: compiler and libraries

- ✅ **The C# compiler (`Cratis.Screenplay`).** It has the final word on whole-application validation and on whether a model is ready to execute.
- ✅ **The Executable Semantic Model (ESM).** Canonical JSON, frozen per `schemaVersion` and readable from Node, Java, Python and Go. It's the contract renderers and Stage consume.
- ✅ **Admission.** "It compiles" and "it fits a supported executable model" are separate verdicts, and unsupported behaviour never counts as passing.
- ✅ **Diagnostics with stable `PLAY` codes**, with quick-fix repairs.
- ✅ **Completeness checks.** Opt-in checks for data bindings, input surfaces, field origins, query keys, event consumers, navigation, personas, privilege, enum pinning and purposes. Put the validation gate in `screenplay.json`. The model check reports a State Change command that nothing issues even if you don’t opt in to other checks; ordinary compilation doesn’t run that check.
- ✅ **Migration.** A major version retires old forms with an error that names the replacement, and `screenplay migrate` rewrites them.
- ✅ **Printer, typed AST and visitors.** Syntax tree to canonical `.play` text, a typed AST with compatibility rules for tools, and `ScreenplaySyntaxWalker` and root visitors.
- ✅ **Model comparison and observation comparison.** A structural diff between two models, and a comparison of a compiled model against a snapshot of a running system's registrations, counts and subscriptions. The library itself does no IO.
- ✅ **Value-rule and concept check APIs** for editors. A .NET host can reuse the reference date comparisons too: calendar dates as dates, timestamps as UTC instants.
- ✅ **Workspace transport, API description and UI contract.** A canonical JSON envelope for a workspace, the model's commands and queries exported as an HTTP API description for clients or other stacks, and a written contract for what of a screen reaches Scene and Stage. The envelope keeps the exact source bytes, model identities and revisions.
- ✅ **Interoperability contracts** that separate syntax tools, source adapters and renderers.
- ✅ **Split packages.** Contexts, Contracts, Matching, ContractCatalog and CanonicalCorpus, the shared reference models renderers are proven against.
- 🧪 **Semantic conformance** (`Cratis.Screenplay.Conformance`). Test support for renderer and source-adapter spec projects, published as a preview only. Compare the original and recovered model by meaning, and check what was lost against an explicit list rather than silently letting differences through.
- 🚧 **A TypeScript compiler** that parses `.play` for editors, web and build scripts. It already powers the board and the Monaco language, but it ships bundled inside them and isn't published to npm.

### Screenplay: CLI, editors and MCP

- ✅ **The `screenplay` CLI** (`Cratis.Screenplay.Tool`). Compile files or folders with `--warnaserror`, `--print-gate` and `--scope`, run specifications with `screenplay specs` and `screenplay test`, and use `lineage`, `path`, `rename`, `report`, `restore`, `environment`, `migrate` and `mcp`. `--open-questions fail` can hold the build on unanswered questions in scope. Notes and tasks don’t block it. Export the processing record as Markdown, CSV or JSON, or list the environment keys the model needs and which ones must be secrets.
- ✅ **Release baselines for events.** `screenplay baseline admit|check` freezes admitted event revisions, so a breaking event-contract change fails the build.
- ✅ **A Docker image** (`cratis/screenplay`) to use as a compile gate in CI.
- ✅ **The VS Code extension.** Syntax highlighting, IntelliSense, hovers, diagnostics, dependency highlighting, ghost-text structure completion, quick fixes (optional values, compliance markers, events, appearance), inline-event extraction, document migration, C# completeness checks, a preview of C# repairs for saved files, strings files, restricted mode and themes.
- ✅ **An event model board beside the text.** Look at a `.play` model as an Event Modeling board in VS Code without drawing it again. Switch to Map to follow dependencies between features or modules and jump to the source line behind a link.
- ✅ **A Monaco language package** (`@cratis/screenplay-language`) you can embed, with an API for registering new sub-languages with their own tokens, completions and hovers.
- ✅ **Editor diagnostics that don't overpromise.** A clean buffer isn't a compiler verdict. The editor does quick local checks, and the C# compiler stays authoritative.
- ✅ **The Screenplay MCP server** (`Cratis.Screenplay.Mcp`, or `screenplay mcp`). 50 tools for AI agents, pinned to a revision, where changes go propose, review, apply, with explicit apply and recovery calls and approval left to the client.
  - **Explore**: describe the application, find and search declarations, dependencies and their graph, references, storylines, UI profiles, and read the merged document, AST, workspace and syntax schema.
  - **Quality**: diagnostics, assertion gaps, slice readiness, specification obligations, modelling smells, lineage traces, fixtures, the Article 30 processing record, running specifications and listing the release baseline.
  - **Edit, as proposals only**: source and AST proposals, rename, move, property, a CRUD scaffold for a record, repairs, enum numbering, inline-event extraction and inlining, layout expansion and recommendation, and model notes.
  - **Review, apply and recover**: read a proposal, semantic diff, apply, discard, export and open workspaces, workspace state, recovery, repair capabilities and migration. You can run specifications against a proposal before writing it and compare the models at the source revision you reviewed.
- 🚧 **An MCP app, views and board-rendering packages.** In the repository, not published. In a host that supports MCP Apps, the board can preview a sketch or a proposal and show what it adds or removes without writing a file.
- ✅ **The installed language contract.** `screenplay contract` exports keywords, diagnostics and examples of what the installed compiler binds, admits or refuses as JSON. It doesn’t need a model or a server.
- ✅ **[Local MCP in a desktop app](https://www.cratis.io/cli/reference/screenplay-desktop-mcp/).** `cratis screenplay desktop install` packages a local model for Claude Desktop or a ChatGPT Desktop setup that supports local plugins and stdio MCP. You still approve and enable it in the app; you don’t need Docker or a .NET SDK to run the server.

### From existing code to a model

- ✅ **Screenplay.Generation.** Adapters contribute typed semantic facts with evidence and provenance, and the generator resolves them deterministically, lowers them, prints canonical `.play` and has the compiler verify the result.
- ✅ **A .NET adapter toolkit.** Roslyn compilation, symbol and type-shape APIs for adapter authors, a contract with stable source identity, fixed snapshots, strict placement, atomic admission and a disposition per fact, and a guide with a checklist for building your own source adapter. Adapters can probe for what they recognize and extract exact method signatures, calls and assignments. The generator can work from the same saved adapter snapshot again.
- ✅ **Vogen adapter.** Vogen value objects become concepts, primitives and named validation rules.
- ✅ **The Arc adapter** (`Cratis.Arc.Screenplay`), owned by Arc and covered in the Arc section, recovers a model from an Arc codebase.
- 🚧 **Finer-grained facts** (artifacts, members, type uses, bindings and roles) and derivation lineage across fixed snapshots are on main only. This includes deriving query inputs when the source proves their order, checking which method observations qualify and tracing diagnostics back to the method they came from.
- ✅ **Compare hand-written code with your model.** `cratis screenplay conform` recovers a model in memory and compares it with the one you authored, without generating a file or starting a server.
- ✅ **Check what a running namespace actually did.** `cratis screenplay conform-namespace` compares the model with Chronicle registrations, observed events and reaction subscriptions. In CI, `--fail-on-drift` distinguishes known drift from an inconclusive scan.

### Stage: run a model as a sandbox

- ✅ **`cratis run ./screenplays`.** The CLI picks a compatible Stage image and runs the model as an application on loopback.
- ✅ **The `cratis/stage` image.** A disposable session with an in-memory Chronicle kernel bundled, and authentication turned off on that kernel.
- ✅ **An API for every admitted command and query**, with OpenAPI and Scalar. Behaviour Stage doesn't support is refused at admission or answered with HTTP 501 rather than faked, and `/stage/status` and `/stage/semantic/admission` report what can run. The default semantic engine checks validation, requirements, authorization, conditional production and constraints before accepting a command.
- ✅ **Screens.** When you haven't authored any, Stage composes default screens per slice. When you have, it renders them with the Scene blueprint shell, layouts, guarded actions and interactions, and kanban boards whose `on change` runs commands.
- ✅ **Real events.** Accepted commands produce facts in Chronicle that you can inspect in the Workbench. Chronicle journals workflow runs, but the sandbox tracks active runs, waits and approvals in memory. Don’t count on resuming one in a new session.
- ✅ **The spec runner** (`cratis/stage-specrunner`). Compiles and runs modelled specifications and writes a report, with no server or event store.
- ✅ **An ESM feature matrix** that audits, per ESM version, what the sandbox, the renderer and the spec runner support. For example, the sandbox answers graph queries, including nested results, from Neo4j or its fold of committed facts. The renderer still refuses those queries.
- 🧪 **Published applications.** A second host mode where a model becomes an immutable, versioned unit for real users. The package declares its sign-in and storage needs and can use a separate Chronicle kernel. Workbench, model-loading and spec-running endpoints aren’t served.
- 🧪 **Sandbox feedback.** A feedback button for people reviewing staged software, off by default. A note can point to a screen, slice or component and carry the session and, when supplied, the original model reference.
- 🧪 **Try real sign-in and onboarding locally.** With authentication in the model, `cratis run` starts AuthProxy alongside Stage. Add onboarding and you get an Ante lobby and, without a mail server, invitations saved as `.eml` files instead of sent.
- 🧪 **Try the app with modelled users and data.** Opt in to development identities, not real sign-in, and use `--sample-data` to put supported rows from a sample pack behind the live queries.
- 🧪 **One disposable verification run.** `cratis run --verify` compiles, checks target admission, starts Stage, runs the specs, can try a command and query, and tries to confirm cleanup. You get one report.

### Stage: rendering to code

- ✅ **The Cratis renderer** (`Cratis.Stage.Rendering.Cratis`, or `cratis render --target cratis`). C# with Arc commands and queries, Chronicle events, projections and reactors and `ConceptAs` types, plus a React frontend and the project scaffold.
- ✅ **Render plans.** `CratisRendering.PlanFrom` produces a deterministic plan of artifacts before any file is written. Compile the supplied model files together, then plan just the modules you asked for. A scoped render leaves generated files outside that selection alone.
- ✅ **Pinned output.** Renderer compatibility rules and pinned scaffold package versions.
- ✅ **A customizations folder** for services, adapters, frontend behaviour and styling, so you never edit generated slices.
- ✅ **Rendering references** for authentication, availability, compliance and concept compliance, generated values, Neo4j graphs, onboarding, protected reads, provided values, reactions, rehearsals, role declarations, sinks, state machines and workflows, translations, event-source routing, ability invocations and URLs. For a supported `command reads protected`, Stage generates the Arc command that asks Chronicle to refuse the append if the decision read has gone stale. Supported workflows become Choreography definitions, with command performers and reactors for event waits. Chronicle journals their runs.
- ✅ **Sign-in with Entra ID** for rendered applications.
- ✅ **UI packages.** React Aria through `Cratis.Components` by default, PrimeReact as an option, and approved custom package sets.
- ✅ **Template kits** (`stage-templates/v1`). A shared template interpreter with a pack per language, loaded from an archive, a directory or memory.
- ✅ **Declarative rendering** of authored admission and declarative bodies.
- ✅ **Build your own target.** A guide to building a renderer, and a repository model that keeps renderers (model to code) and source adapters (code to model) in separate repository families.
- ✅ **Corpus conformance.** Renderers are proven against the canonical corpus.
- 🧪 **Check generated files without writing them.** `cratis render --check` checks for drift in generated output. Run the event baseline check separately to fail CI on a changed event contract. A render receipt is about files written, not a Git commit or push.
- 🧪 **Regeneration with file ownership.** A later render normally refuses edits to files it would replace and won’t overwrite an unmanaged file. A journal lets the next write finish or roll back an interrupted render.

### Stage: extensions for outside systems

- ✅ **Extension backends run out of process** and realize `system` abilities over a gRPC protocol.
- ✅ **A C# SDK** (`Cratis.Stage.Extensions`).
- 🚧 **Kotlin, TypeScript and Go SDKs.** Documented and in the repository, but not on Maven Central or npm.
- ✅ **A built-in `http` extension.** Realize an ability from a declarative `http` block, with no code.
- ✅ **Inbound traffic.** Stage owns webhook endpoints, persists and answers the request, and routes it into contract triggers.
- ✅ **Execution tiers.** Extension backends activate and shut down when idle, much like Orleans grains. A packaged backend can share a runtime host if the deployment allows it, or run in its own process or container. A frontend-only package needs no process.
- ✅ **Extension packages.** Loading, trust and admission, host services, components, conformance and an end-to-end guide. A package can bring just a screen component. A backend can ask Stage for settings, raise a trigger, answer later and tie logs and metrics to a call. `screenplay.lock` pins digests, the CLI can copy the locked packages for offline use, and Stage still checks that the deployment allows them before they run.
- ✅ **Remembering outside calls.** In the sandbox, Choreography records workflow and state machine ability calls. If the call may have reached the service, it retries an idempotent one with the same key, but leaves an uncertain once-only payment for a person to reconcile. The default in-memory ledger refuses once-only effects unless explicitly overridden. Those calls aren’t rendered into generated lifecycles yet.
- 🧪 **Abilities that take time.** The Stage sandbox runs a Screenplay ability invocation through a durable Choreography workflow. A callback can complete a suspended invocation; a once-only effect whose outcome isn't known needs reconciliation instead of another attempt.

### Stage.Axon: a Java target

- 🧪 **An Axon Framework renderer** (`Cratis.Stage.Rendering.Axon`). Plans Java and Spring applications from the ESM, and the generated applications use `io.cratis:stage-axon-runtime`. Its README calls it experimental. Strict mode refuses unsupported semantics. If the renderer can’t reproduce a gate such as a state-backed policy or query row narrowing, it denies access rather than opening it.
- 🧪 **`cratis render --target axon` and `cratis build run --target axon`**, from the CLI or through Studio's Axon builder.
- 🧪 **Native inline `java` bodies** for command handlers, reaction effects, query performers and authorization policies, as Spring beans.
- 🧪 **Uniqueness enforcement** in the append unit of work, with in-memory and JPA profiles.
- ✅ **A verification corpus** of 32 rendered applications, including the canonical corpus.
- Not rendered yet, by its own account: screens, agents, external systems, caller identity, audiences and more.

### Cratis Studio

[Cratis Studio](https://cratis.studio) is the hosted product for modelling with a team, with user documentation at [docs.cratis.studio](https://docs.cratis.studio). Questions and feedback go to the public StudioIssues tracker on GitHub.

- ✅ **The event model board.** A left-to-right timeline with one slice per column, pan, zoom, a minimap and levels of detail, plus modules and features with statuses, and four kinds of slices with statuses of their own.
- ✅ **Editors for every part.** Commands (fields, validation, who may run them, the events they produce, drawn as a flow), events (properties, public visibility, constraints, tags), read models (mapped events, whether they're kept, query contracts), automations and translations (including capturing outside data), actors and personas per row, concepts, constraints, event sources and streams, policies and roles, state machines and workflows, and given contexts and seed data.
- ✅ **Working together.** Real-time presence, live cursors and co-editing, sticky notes, comments and topics, copy, paste and duplicate with linked event copies, and history with restore for the whole board or one item. See changes since you last visited and preview what a restore would affect before you commit to it.
- ✅ **Check the model.** Gap finding, walking a storyline, what each caller is offered, and tracing a value. To see what a caller can do, set their roles and screen inputs against a point in the storyline, rather than just looking at the role list.
- ✅ **Brainstorming boards.** Loose event storming with regions, handed over to an event model when it's ready. There are context maps and UML diagrams too. Chat from a persona's point of view while brainstorming, or mention a connected agent in a discussion topic to hand it work.
- ✅ **Import** from a Screenplay file, folder or ZIP, Event Modeling JSON or Miro.
- 🧪 **Start from an existing system with Prologue**, which observes a running system and proposes a first model. Resume an interrupted capture import, then open the model on the board or download it as Screenplay.
- ✅ **Screens.** Screens on slices, a screen editor for desktop and phone, a design canvas with history for all screens, screen templates, sketches, HTML mockups and images, UI profiles and themes, and a preview with sample data as a chosen persona.
- ✅ **Specifications on the board.** Given/When/Then that you run and see pass or fail, and AI-generated specifications. Reuse a named history or read-model state as a Given, pin generated values, and say when a command should produce no events.
- ✅ **Play your model.** Run the model as an application in an isolated Stage session and inspect its events and read models. Seed data is separate from a spec's Given: it's the starting events the app can load for a Play session.
- ✅ **Four implementation modes.** Screenplay only, static code through Stage, static code plus AI, and AI only, each with its trade-off in how repeatable the result is.
- ✅ **Repositories and Git sync.** The board is committed to a branch and folder, and changes in the repository are offered back for import. Resolve conflicts before importing and round-trip the model's assets, not just the diagram.
- ✅ **Generate and review code.** Preview, generate, follow the run and review the pull request, with issue links to GitHub, Jira, Linear, GitLab and Azure DevOps kept in step, and a progress board that assigns a slice to a person, an agent or Studio. Preview the files the deterministic part would write and any blockers, not what an AI run might write. If you enable two-way issue status sync, it applies to linked GitHub, Jira and Linear issues, not every tracker you can link.
- 🧪 **Publish and collect feedback.** Publish an application under its own address. Studio labels this experimental. Give a publication an end date, extend it, stop it or republish with its data intact. Feedback can point to the screen and slice and lead to a checked model change; eligible changes can roll out automatically. 🚧 The saved access list doesn't yet restrict who can sign in or send invitations.
- ✅ **Builders.** A build-loop protocol with leases and retries, builder registration and approval, a JSON contract for build orders and outcomes, and an AI gateway that sends a builder's model calls through the organization's own providers. The packaged Cratis builder (.NET, Arc, Chronicle, React) and the Axon builder (Java) run locally or in Docker through `cratis build run`, and you can write your own as a coding agent, a deterministic generator (samples in C#, TypeScript and Bash) or both. Choose whether a changed, renamed or removed slice is marked out of date or rebuilt automatically, and whether work goes into one pull request per slice or is grouped.
- ✅ **AI on the board.** A fixed roster of named agents with avatars, voices and organization-scoped skills. Talk to your board in a chat bar, generate a project or a slice from a description, model guided or by voice, use a spoken conversation mode you can interrupt, and get predictive suggestions. Voice routes what you ask for, asks when it isn't sure and sends larger changes back for confirmation outside voice.
- ✅ **Bring your own AI provider.** OpenAI, Anthropic, OpenAI-compatible endpoints and Azure OpenAI, with capability tiers (Fast, Balanced, Powerful, Premier), provider pools and a choice of decision engine.
- ✅ **Live modelling with your own coding agent.** Claude Code, Codex, Gemini CLI, Cursor, Copilot CLI and OpenCode join the board through `cratis build run --modeling`. They propose and wait for you to say go ahead or don't.
- ✅ **A Studio MCP server.** Sign in through Cratis Identity, with no credential to rotate. Tools read the board structure and event models, work with brainstorming boards, bridge to the Screenplay MCP server (`studio_screenplay_open`, `call`, `apply`, `close`), find, describe and execute commands, perform queries and export context.
- ✅ **Agent context export.** A slice, feature or whole model as Markdown, JSON, YAML or TOON, with specifications, Screenplay and guidance.
- ✅ **Share.** Export to a Screenplay file or folder, Mermaid or Event Modeling JSON, with a report of what the export couldn't carry. A revocable read-only snapshot link that needs no sign-in, a [viewer](https://view.cratis.studio) for any public `.play`, and drawing on Miro.
- ✅ **Organizations.** Invitations, seats, billing, maintainer and member roles, integrations (GitHub App, Jira, Linear, GitLab, Azure DevOps, Miro), signed webhooks with retries, a usage page, settings for conversation, dictation and code generation, and a 14-day trial. Usage breaks down measured CPU, memory and elapsed time by kind of work, project and period. Not measured doesn't mean zero.
- ✅ **Getting started.** Guided tours with voice-over, a sample model, keyboard shortcuts and a glossary. Report a problem in the public issue tracker or ask for help in Studio.
- ✅ **Bring the board to your terminal.** `cratis studio fetch` gives the agent you already use the commands, events, read models, specs and Screenplay of a slice, feature, event model or domain.
- ✅ **What a local builder gives the agent.** An order, checked Screenplay guidance, the kit’s instructions and tools for the model, without installing the corpus in your project. The kit limits writes and commands, and the bridge keeps Studio credentials out of the agent’s context.
- ✅ **Project settings.** Protect a project from rename or deletion, inherit or override reviewers at each level, and work with GitHub or a local-only repository. AI is off by default per application, even if the organization has configured agents.
- ✅ **Design behaviour over time.** Draw states and transitions, then draw workflows that call commands, take branches and wait for events or approvals. 🧪 Check what the resulting model can run in Stage before assuming everything you've drawn is executable there.

### Eventmodelers build kits

These connect the third-party Eventmodelers Platform to Cratis, so that a slice moved on a board gets implemented by an agent.

- ✅ **Java and Kotlin kits.** When a slice's status changes, an autonomous agent implements it in a Cratis Java or Kotlin project. They build on Nebulit's original kit concept, and the Java kit uses the Cratis AI guidance for the Java Chronicle client.
- 🧪 **The C# kit** is earlier. A Claude agent connects to the Eventmodelers Platform in real time and implements board slices as Arc and Chronicle vertical slices.
- ✅ **Docs for each kit.** Install, a first slice from Planned to Done, connecting a board, the loop and a CLI reference.
- ✅ **A kit as a Studio builder.** A kit project can also serve as a builder for Studio.

### Synopsis

- ✅ **Behaviour documentation from executable specifications.** One searchable HTML file organized by module and feature, with each statement linked to its evidence. Synopsis reads source without compiling or running the suite. Gherkin outlines get one scenario per example row, and suite and folder names fill in where you haven’t written the story out.
- ✅ **Many inputs.** C# (Cratis.Specifications, xUnit, NUnit, TUnit, MSTest, MSpec, LightBDD), JavaScript and TypeScript (Vitest, Jest, Mocha, Jasmine, Playwright, Cypress), Gherkin (Cucumber, SpecFlow, Reqnroll) and Screenplay `.play` specifications.
- ✅ **A CLI, CI usage, use as a library, and versioned JSON output.** It's released on GitHub. The README shows a NuGet tool package, but we couldn't find it on nuget.org, so check the release page before you plan on `dotnet tool install`. Run it after your executable specs in CI. Synopsis reads the source without running it, and `synopsis.json` can teach it which folders to ignore and where a reader should go to see the original spec.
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

There are three different things in this section. The Cratis AI corpus teaches assistants how we work. The Cratis AI backend gives your application services to run agents. Cratis Direct is the control plane we run our own engineering on, and for everyone else access opens in stages.

### The Cratis AI corpus

The [Cratis AI corpus](https://www.cratis.io/ai/) is a free, MIT-licensed set of rules, skills, agents and prompts that teach an assistant how Cratis is meant to be used. It lives in one folder, `.cratis/ai/`, and each assistant gets a thin adapter that points back to it, so the guidance is installed once instead of being copied into every tool. It's released, and we still call it a preview, so it carries 🧪 below. [*AI across the Cratis stack: corpus, CLI and MCP*](/ai-across-the-cratis-stack/) goes deeper.

- 🧪 **177 skills.** A skill is a `SKILL.md` an assistant loads when the task matches. There are 28 for Arc, 16 for Chronicle, 15 for engineering practice, 14 for Screenplay, 12 for Components, 9 for whole-platform work like delivering a slice or diagnosing one, 5 for Specifications, 4 for Fundamentals, 4 for modelling, 4 migrations (three for Arc and one for Components), 2 for Stage and 2 for orchestrating parallel work. Another 34 stand alone: code, security, performance and UX review, release notes, observability, AuthProxy, Choreography, Lens, the terminal workbench, documentation writing, discoverability and more. The last 28 are general .NET engineering skills: MSBuild, Orleans, profiling, trace and dump collection, benchmarking, AOT compatibility, .NET migration and refactoring guided by Code Health.
- 🧪 **64 rules**, selected by profile and language and applied by scope. They cover process and safety (verification discipline, criticality tiers, guards, published contracts), code quality, the languages (C#, TypeScript, Kotlin, Java, Elixir, Go and Python, plus scripting and GitHub Actions), the frameworks (Arc, EF Core, Orleans, React, Components, dialogs, reactors, concepts, vertical slices, localized text), specifications per language and writing documentation. The general rule is read in every session, other rules follow the relevant paths and profiles, and some specialist rules need an explicit profile selection.
- 🧪 **103 [profiles](https://www.cratis.io/ai/profiles/).** A profile chooses what a repository gets. There are application profiles per stack (Arc with Chronicle, Arc only, Chronicle on .NET, C# with or without React, Elixir, Java, Kotlin, Python, TypeScript), Arc and Chronicle profiles per language and feature, engineering profiles per language, migrations, and focused profiles for the CLI, Components, documentation, Screenplay and Stage, Lens, review and Cratis Direct. Rules are scoped by language, so only the languages you list install theirs. Application guidance helps you build on Cratis; engineering guidance is for changes to Cratis itself. Add migration guidance temporarily and remove it when you’re done.
- 🧪 **Six [harnesses](https://www.cratis.io/ai/harnesses/).** Claude Code, Codex, Copilot, Cursor, OpenCode and Pi. Each gets the same five agents: a slice implementer, a code reviewer, a performance reviewer, a security reviewer and a browser operator.
- ✅ **A managed installer.** [`cratis ai install`](https://www.cratis.io/ai/getting-started/) with `update` (and `--dry-run`), `status`, `uninstall`, `test`, `profiles list` and `migrations`. It records your selection in `.cratis/ai.json` and every file with its hash in `.cratis/ai.manifest.json`, refuses to overwrite files you own, and leaves your project rules alone. The docs walk through a solo developer, a team repository, several harnesses at once, and updates and rollback. It flags edits to managed files and stops an update or uninstall rather than silently throwing them away. Use `--source` to try an install from a local checkout.
- 🧪 **Guards and hooks** that run inside the assistant's own tool. They guard file writes, shell writes, secrets, store mutations and pull request bodies, scan for known bad patterns, run specs, validate `.play` files and clean up finished worktrees. A quality gate runs the checks you configure (backend build and specs, frontend lint, compile and specs, Screenplay validation), with per-project overrides. Review the release notes separately from the pull request body. The corpus build checks the adapters and also compiles and runs an example with the bundled Screenplay guidance.
- 🧪 **MCP servers on demand.** The corpus declares Screenplay, CodeScene and Playwright servers and starts each one only when you select a profile that needs it.
- 🧪 **Evaluations.** Compiled examples for the skills that must build in Release, cases for when a skill should and shouldn't be picked, held-out scenarios, and install conformance fixtures that `cratis ai test --install-only` runs in CI. Nothing there runs a model on its own. Real harness sessions are opt-in and can spend model quota. A passing installation check alone doesn’t prove the assistant loaded the instructions.
- 🧪 **Native plugins.** For one developer with one tool, the corpus also installs as a plugin in Claude Code, Codex, Copilot, Cursor and Pi. The Pi package (`pi install -l npm:@cratis/pi`) reads `.cratis/ai.json`, contributes the matching skills, rules, MCP bridge and guard hooks, and steps aside when a managed install is present. [Trust and distribution](https://www.cratis.io/ai/trust-and-distribution/) explains when to pick which. The marketplace plugins expose the whole skill set instead of applying a profile.
- 🧪 **[AI.Distribution](https://github.com/Cratis/AI.Distribution).** An older, installable set of 29 skills in plugin marketplace form. Its releases are unsupported evaluations.
- 🧪 **How skills hand off.** For “let a member borrow a book,” one skill finds who acts and what fact records the loan, another cuts the story into slices, and a third takes one slice from command to screen.

### Cratis AI in your own application

- ✅ **[`Cratis.AI`](https://www.cratis.io/ai/)** on NuGet. The backend AI services that Cratis Direct and Cratis Studio run on, with Arc commands and Chronicle events behind agent configuration and execution. It has providers (Anthropic, OpenAI and ChatGPT subscriptions, Azure OpenAI, OpenAI-compatible endpoints, Z.AI and GitHub Copilot with device sign-in), pools, tiers, concurrency, conversations, agents, worker scheduling and usage, with capacity tracked per subscription. Configure the harnesses each provider supports. An egress reverse proxy ships beside it as `Cratis.AI.ReverseProxy`. The `@cratis/ai` package gives TypeScript callers the generated command and query proxies.
- ✅ **Portable Screenplay session guidance.** Give an agent the model guidance and checks for that session without installing the full corpus or assuming a particular stack.
- ✅ **Bring your own policies.** `AddCratisAI` lets your application supply an agent catalog, administrators, alerts and usage attribution. Management denies every caller until you supply an authority.
- ✅ **Put the agent on the audit trail.** `IAgentExecution` records who acted and why in Chronicle’s identity and causation context. It doesn’t authorize the action.
- ✅ **An agent’s job is separate from its assignment.** Move it to a different provider or pool without redefining the job.
- ✅ **Access follows the person who started the work.** A shared provider can be limited to certain team members, even when an agent makes the call on their behalf.
- ✅ **One prompt or a conversation.** Send a prompt with an image, or get an `IChatClient` for multi-turn streaming and tool calls. A pool skips models that can’t read the image instead of dropping it.
- ✅ **Provider pools with limits.** Prefer accounts with room left and move recent failures to the back. Once a streamed answer starts, a failure goes back to the caller instead of switching providers. Claude Code stops trying other providers once it’s attempted a tool call, too.
- ✅ **Ask for a decision, not a chat.** Give `IDecisions` the choices you actually have. It returns a probability for each, the winner and its margin over the runner-up. You decide how close is too close.
- ✅ **One decision engine per deployment.** Run the Cratis Decision Engine yourself or choose the hosted Jev engine, and check the active engine’s health.
- ✅ **Usage and metrics are different.** Track reported cost, tokens, CPU and memory and see trends by agent and purpose. Decision timings and provider readings go to OpenTelemetry, not the event log.
- ✅ **Keep the client you already use.** The reverse proxy speaks OpenAI and Anthropic protocols and routes by model or by allowed endpoint. Endpoints can change without restarting it.
- ✅ **Workers you can run yourself.** Separate Docker images for Claude Code, Pi and Copilot. On Kubernetes you can choose node placement and job priority and stream the console; the runtime doesn’t archive it for you.

### Cratis Direct

We run our own engineering on [Cratis Direct](https://cratis.direct) today. For everyone else it's coming soon: access opens in stages, and the login admits only accounts we've enabled. We mark previews and work in development below. The unmarked items describe the service and tools for enabled accounts, not general availability. What follows is what the public [Cratis Direct documentation](https://docs.cratis.direct) describes, and [*Cratis Direct: an agentic development life cycle*](/cratis-direct-agentic-development-life-cycle/) walks through it with pictures.

Cratis Direct watches your GitHub repositories, turns issues and signals into work, gives that work to agents in isolated workers and hands back a reviewed pull request. People decide the rules; Cratis Direct does the coordination.

- **Signals in.** A GitHub App sends webhooks, an initial load and a reconciliation at least daily keep a local mirror of issues, and an issues repository can map to the code repositories it covers. Forgejo, on Codeberg or self-hosted, is documented. GitLab, Azure DevOps and Jira are listed as coming. Separate GitHub App identities can show which agent acted.
- **Capture and stories.** Capture an idea from the web, a phone share or MCP. A story turns into issues across up to 20 repositories and gets a delivery named after it. Shape a story together on a canvas, derive an event model or design from its description and attach the designs you choose when you file the issues. Promote a brainstorming card to a tracked issue. For work that isn't an issue, you can give an agent a prompt over selected repositories, a group or an organization.
- **Screening before an agent reads anything.** One pass looks for text that tries to steer an agent toward a vulnerability, another for spam and conduct, and a third checks the work against the product's vision. When the screen isn't sure, it blocks. The docs call it an intake check, not a guarantee. A clash with the product vision goes to its named guardian and informs admission. The roadmap is drawn from the issues.
- **Deliveries and order.** Deliveries group issues across repositories, and a stage can wait for evidence: a merged change, a published release or a package version on its registry. An order only holds work back. It never schedules anything. New issues can be matched to a delivery automatically, and an issue that spans repositories can tell the agent what it may do in each one. The Release gate waits for both the merge and the release. A downstream app can wait until the package is on its registry before it tries the fix. The matching learns from issues people accept, move or remove. A cross-repository workspace keeps each repository's own rights; a dependency can get a separate upstream proposal. The shared pull request per repository needs a maintainer to activate its governance update. Until then there is one per issue. With Order and gates on, the shared pull request is per stage. The gate checks the shared change against every plan it covers.
- **Journeys.** Work starts only when a person admits it. An issue moves through Intake, Investigation, Plan, Implementation and Release, and a blog post through Brief, Draft, Editorial review and Publish. A ceiling says how far the work may go before it stops for a person, and a delivery journey ends in one pull request per repository it touches. Preview a batch to see what’s ready and what’s held, with reasons. An issue can’t enter twice; a reply to the agent’s write-up steers the next stage instead. Change the issue after planning and Cratis Direct checks whether the plan still holds. If it can’t tell, you decide. A maintainer can give that permission up front through a policy that admits matching work automatically; screening alone never starts work. Confirming a manual start checks the current facts again. For a bug, investigation first tries to reproduce it and can suggest a capability tier for implementation.
- **Gates.** Five outcomes: allow, requires human review, requires explanation, requires remediation and block. Unknown never maps to allow, and a required gate with no rules holds. Remediation runs automatically up to four times per stage and then waits for a person. By default people stay in charge of breaking changes, cross-repository impact, security and review policy. Rules can be deterministic, composite, judged by a language model, decided by a decision engine or delegated to an external tool. Governance is versioned: changes go through the Journey Designer, and running journeys keep the version they started with. Start with a governance pack you can adapt, and export decisions with the evidence behind them for review. The Journey Designer can catch unreachable stages, rule cycles and missing evidence sources. You can simulate a gate on supplied evidence without calling a model. See which settings are inherited and which are overridden. If a new version changes a gate still ahead of an active journey, you can choose whether to adopt it. Low confidence stays unknown, and an outside check waits for a result for the evidence it evaluated. A dismissed screening flag stays on the record and can block again if a fresh screen flags it.
- **Dispatch and workers.** The dispatcher respects priority, delivery grouping, per-account concurrency and plan limits. Each unit of work runs in an isolated, non-root worker in Docker or Kubernetes, gets credentials only when the work needs them, and streams its console back so a person can steer. When an agent has a question, it shows up on the Today page. An investigation can reproduce a bug, post a plan to the issue and suggest a model tier. Answers you give on Today go back to the issue too. Placement can require your runner, so a job that can't run there waits rather than falling back to the cloud. The runner fleet view explains where work can go, what is running and which reports are stale.
- **Harnesses and providers.** Workers run Claude Code, Pi or Copilot CLI against Anthropic, OpenAI, Azure OpenAI or an OpenAI-compatible endpoint such as Ollama. Assign providers or capacity pools per agent, separately from where chat and worker execution run.
- **Operate, publish and steer.** Alerts and incidents, watchdogs, Chronicle failures and failed builds, production monitoring with a public status page, auto-heal through an operations gate and bug fixes verified by a probe. On the other side, content journeys, weekly digests, vision and roadmap, decision records and organization memory. A probe that keeps failing produces one alert and one investigation per fingerprint. An unresolved one can go to a person or become an issue; after the fix ships, the original probe can verify it. Pick the issues for a roadmap proposal and revise it or discard it. Nothing changes until you apply it. Accepted decision records bind; superseded records point to their replacements. You can see how a decision is enforced, follow its history and export the audit trail. Approved memory is scoped to the work; lessons come back with their provenance as proposals for people to review. Standing human instructions are separate, and the registered directive tools currently refuse every caller.

The pieces you can already install are public, and they need an enabled account to be useful:

- **The Agent Runner.** `direct-runner` from Homebrew or the [Cratis Direct releases](https://github.com/Cratis/DirectPublic), for macOS and Linux on x64 and arm64. It runs workers in Docker on your own machine with outbound HTTPS only, has a local page on loopback port `7190`, enrolls with one-use codes, and a runner a member enrolled runs only that member's work. It advertises its harnesses, local models such as Ollama and LM Studio, and the labels of its credentials, never the keys. Cratis Direct compares available capacity on your runner and in the cluster, unless the provider requires a particular runner. An advertised harness isn’t necessarily usable by a provider yet.
- **The MCP server.** 122 documented `direct_*` tools: reading work, filing and commenting on issues, claiming work for a local session (claim, heartbeat, release), stories, deliveries, brainstorming boards, vision and roadmap, availability, decision records, capture, content, organization memory, runner enrollment, and starting, extending and inspecting journeys and gates. There are prompts and resources too. Scopes are approved at sign-in, and every mutating tool records the harness and session for attribution. Ask what’s waiting on you through MCP or REST. When you file an issue, you can see likely duplicates, and Cratis Direct can hold the claim while your own agent works. Local claims are 🧪: a session that's already running claims work, rather than the runner starting it. Supported writes can be retried without recording the same action twice; requests that need a person return a link for that decision.
- **[Cratis Direct for Claude](https://github.com/Cratis/direct-claude-plugin).** A connector for the Claude apps and a Claude Code plugin with a `cratis-direct` skill. Claude never approves a request or publishes on your behalf.
- **`direct-deploy-check`.** A GitHub Action that fails a deploy job while an environment is frozen. Put it first in the deploy job. GitHub’s OpenID Connect job identity is what Cratis Direct checks before allowing that environment’s deploy.
- **In the corpus and the CLI.** A `cratis/direct` profile, a rule and a skill for starting work, and `cratis direct` in the CLI. `cratis direct mcp` manages registrations for a project or user. An existing registration stays on its pinned tenant until you reinstall it.
- 🧪 **A product is what ties it together.** Its repositories, environments, team, vision and public pages give an alert, a fix and the post announcing it the same home.
- 🧪 **Classification isn’t readiness.** Your classification sits beside the machine’s rather than replacing it, and an issue doesn’t need a classification before you can decide to start it.
- 🧪 **Review pull requests where you see the work.** Cratis Direct mirrors the change and its checks, so a person can review and accept the change there.
- 🧪 **Learning from decisions.** Repeated approvals can produce a proposed rule change with the evidence behind it. Loosening a gate takes a second reviewer.
- 🧪 **Know what’s unhealthy.** Group resources by environment and nest them, like a namespace inside a cluster. Watch Prometheus, Loki, Tempo or HTTP. Readings are documents; a change in health is an event.
- 🧪 **A post isn’t done just because a publish job ran.** It starts with a title and an objective, goes through editorial review and finishes when publication is observed. Taking it down raises drift.
- 🧪 **Plan the week’s writing.** Use the roadmap and what shipped, keep the brief, voice and model behind each post, and publish to channels such as LinkedIn.
- 🧪 **Onboard customers to a product you run.** Invitations, trials, seats, approvals and the emails around them. A separate sales preview tracks who’s evaluating it and what they asked for.
- 🧪 **Scheduled workflows.** Reuse an action, get a receipt for what ran and chain steps together.
- 🚧 **From a product idea to a deployment.** Pick a stack, a builder and the environments you need. Review what will be provisioned, then follow the launch through repository setup, build, infrastructure and sign-in. The pipeline and Pulumi program live in your repository; the infrastructure state lives in your cloud. If a launch stops, you can continue without making the same resources twice.
- 🚧 **Product access.** GuestList reports the roles your product declares. Operators decide who holds them by tenant, person, group, system or invitation, and AuthProxy consumes the role authority. The access view shows past decisions and roles still held but no longer declared.
- 🚧 **Two different rehearsal controls.** An operator can open rehearsal selection per environment, with a live switch and a setting in the deployment code. The product's own switching policy still applies. Granting an audience *inside* a rehearsal only opens parts there; it doesn't let someone enter it.
- 🚧 **Projects aren't deliveries.** A project has a lead, dates and a limit on work in progress. A delivery groups issues that need to land together.
- 🚧 **Existing pull requests and releases.** An existing pull request can enter a journey. Accepting it isn't merging it, and fixes can be handed back to an agent. Plan a release for a date, for when its work is complete, or on a recurring schedule. An optional release train batches accepted changes into one candidate pull request, CI run and set of notes per repository.
- 🚧 **Today is for the parts a person has to do.** See decisions and questions waiting on you, review a gate from a phone, and pick up mentions in your inbox. Allow browser notifications per device with quiet hours, respond in Slack or Teams, or fall back to email. Answer in one place and the other copies show it's resolved.
- 🚧 **Team roles and invitations.** Decide who can maintain an organization and who can give a verdict on a decision record. Being a maintainer doesn't automatically make you a reviewer for every decision.
- 🚧 **Operating a product.** Discover resources and bind live signals to them; no telemetry doesn't mean healthy. Watchdogs can run outside the service, where they can record failures even when disconnected. Existing monitors can send alerts, repeats are grouped, and an investigation can hand back its findings for a person to act on.
- 🚧 **Chronicle failures and failed builds.** A failed partition leads to the owning product, a diagnosis, an issue or issue proposal, and a retry governed by policy. A default-branch build failure can be triaged, and a passing run records the recovery.
- 🚧 **Publishing from release evidence.** Start with what actually shipped, keep the sources with the brief, hand off approved copy and record where it was published.

## The cratis CLI, MCP servers and platform tooling

The [Cratis CLI](https://www.cratis.io/cli/) is one native binary. Install it with `brew install cratis/cratis/cratis` or from its GitHub releases. Its documentation has 69 pages, with scenarios such as fixing a stuck observer, replaying a projection and verifying that events were appended. [*The Cratis CLI: diagnose, workbench and llm-context*](/the-cratis-cli/) shows it in use.

- ✅ **`cratis chronicle`**, 54 commands over applications, auth, release checks, constraints, [`diagnose`](https://www.cratis.io/cli/chronicle/diagnose/), event store subscriptions, event stores, event types, events, [failed partitions](https://www.cratis.io/cli/chronicle/failed-partitions/), identities, [jobs](https://www.cratis.io/cli/chronicle/jobs/), [namespaces](https://www.cratis.io/cli/chronicle/namespaces/), observers, projections, read models, recommendations, streams and users, plus the terminal workbench.
- ✅ **`cratis arc`** lists an application's commands and queries.
- ✅ **`cratis ai`** installs, updates, checks, tests and removes the AI corpus, as above.
- ✅ **`cratis direct`** with `setup`, `status`, `logout` and `mcp`.
- ✅ **[`cratis screenplay`](https://www.cratis.io/cli/reference/screenplay/)** validates, generates, exports, diffs, renames and conforms models, checks and admits baselines, scaffolds records, opens a guide and serves the [Screenplay MCP server](https://www.cratis.io/screenplay/mcp/). Scaffolding a record writes more than commands: you get a projection, queries, a screen and specs, including a refusal for a missing record.
- ✅ **[`cratis view`](https://www.cratis.io/cli/reference/view/)** shows the event model you've already written in code, and **[`cratis new`](https://www.cratis.io/cli/new/)** creates an application from the templates without the .NET SDK. **`cratis specs`** and **`cratis affected`** (find, select, run and replay what a change touches) round out the daily loop. The local browser view is read-only and uses embedded Screenplay documents or recovers a model from the .NET project’s source. You don't have to run the application to explore it.
- 🧪 **`cratis render`**, **`cratis build`**, **`cratis run`** and **`cratis stop`** drive the experimental Stage renderer and its builders, and **`cratis prologue`** starts, interprets and extracts from a running system. `cratis run --detach -o json` gives a script the sandbox addresses and container name so it can try the app and stop it again. A failed kit check fails the build even if the agent said it was done. The builder commits only permitted files and puts any remaining edits in a named stash. A Studio builder can use Claude Code, another agent over ACP, or `--exec` to hand the order to a plain executable without an agent.
- ✅ **Contexts and environments.** `cratis context` creates, lists, switches, shows, renames and deletes contexts. `cratis env` and `cratis config` manage environments, passphrases, secret providers and settings. [`--debug`](https://www.cratis.io/cli/reference/global-options/) on any command shows which store and namespace it resolved and where each value came from. `cratis context path` tells you which file holds the settings, and `cratis context set-value` changes one active default, like the namespace. `cratis config --missing` lists the keys a model needs without starting it. For local sign-in, `cratis run` checks them before Docker starts and names missing keys, never their values.
- ✅ **For assistants.** [`cratis llm-context`](https://www.cratis.io/cli/reference/llm-context/) prints the command catalog as JSON, with every command's effect (`read-only`, `local`, `mutating` or `destructive`) and whether it needs confirmation, and `cratis init` writes that catalog into the context files of the tools you use. `cratis llm use` stores model-provider settings that tools such as Prologue read; `cratis prologue interpret` does call a model, in-process, using those settings. That last step is optional: `cratis prologue interpret --no-llm` keeps the evidence-derived model and skips the language model’s naming and questions, and without a configured provider it falls back to heuristics. Use `--index` or `--topic` for a shorter catalog, plain or compact output for `--index`, and `cratis llm show` or `cratis llm clear` to inspect or remove your model setting.
- ✅ **The rest.** `cratis extension` (new, restore, update, vendor, verify), shell completions, `version` with self-update, `release-notes` and `get-started`. `cratis release-notes` works offline and carries the release history up to the binary you’re running.

The MCP servers, side by side:

- ✅ **Chronicle MCP**, read-only by default. Its mutation profile can stop, resume and delete jobs only through an expiring local allowlist, and refuses development credentials by default. It ships as GitHub releases rather than on a package registry. Follow one source's event history through correlation and causation, or look up learned behavior patterns for that context. It can diagnose an observer, explain a failed partition, run system queries, inspect individual job steps and list active maintenance recommendations without applying them. It's a separate gRPC client and marks store data as untrusted. Neither it nor the CLI can save a projection; use the Workbench or kernel API for that. Clients that surface prompts can use guided workflows to describe or query the system or suggest the next event types. There's also a [guide to diagnosing a stuck observer](https://www.cratis.io/chronicle-mcp/operate-side/diagnose-observer/).
- ✅ **Arc MCP**, your own commands and queries as tools, covered in the Arc section.
- ✅ **Screenplay MCP**, in the .NET tool and in the CLI as `cratis screenplay mcp`, where files are written only by an explicit apply or recovery call.
- **The Cratis Direct MCP server**, above, for enabled accounts.
- 🧪 **CodeScene and Playwright**, started by the AI corpus when a profile asks for them.
- ✅ **Chronicle MCP for finding your way around a store.** Ask what an unfamiliar system does, inspect the registered event schemas, and make a catalog of fields and who consumes them.
- ✅ **Chronicle MCP for trying a read model.** Run an ad-hoc projection without registering it, then scaffold a read model and model-bound projection from the real event schemas. The output is code to review, not a change to the store.
- ✅ **Chronicle MCP for spotting gaps.** Find facts nothing reads, consumers that refer to missing event types, and places in a lifecycle where a new fact might help.
- 🧪 **Capture a legacy system with Prologue.** The CLI can configure SQL Server CDC, PostgreSQL logical replication, HTTP writes or OpenTelemetry, then send the captures to rolling JSON files or a receiver.
- 🧪 **Build without the board open.** Run an exported order offline with `cratis build once`, check a kit with `cratis build kit validate`, or keep the build loop running as a user service.
- ✅ **The Cratis Direct runner on your own machine.** With an enabled account, use models-only mode to stream inference from a local provider without Docker. If you share the machine for work, set schedules, pause it or leave CPU and memory headroom for yourself.

## Documentation, distribution and infrastructure

- ✅ **[cratis.io](https://www.cratis.io).** Around 2,500 pages. Each product keeps its documentation in its own repository and the site pulls it in at build time, so the docs change in the same pull request as the code. Chronicle and Arc pages get language tabs from snippet folders in the client repositories, and search runs on Pagefind. Beyond the product docs there's a [capability map](https://www.cratis.io/cratis-stack/), a [compatibility matrix](https://www.cratis.io/compatibility/), a [production readiness checklist](https://www.cratis.io/production-readiness/), a [roadmap](https://www.cratis.io/roadmap/), a page on [agentic development](https://www.cratis.io/agentic-development/), spec-driven development, governance, security, comparisons of event sourcing options on .NET and the JVM, an FAQ and a glossary.
- ✅ **Docs for assistants.** [`llms.txt`](https://www.cratis.io/llms.txt) with a platform summary, an `llms.txt` and `llms-full.txt` per product, bundles per product family, and a short and a full export of everything. The Cratis Direct documentation has its own set.
- ✅ **Shared Docker images.** `cratis/mongodb` is a single-node replica set, so change streams work on your laptop. `cratis/base` and `cratis/base-mongodb` are the base images, with variants for different .NET targets, for amd64 and arm64 on Docker Hub.
- ✅ **[A release action](https://github.com/Cratis/release-action).** It computes a semantic version from the label on a merged pull request, can batch releases into a release window, and closes the issues named in the release notes. A `no-release` label deliberately publishes nothing. A hotfix can skip the window unless a major change is already waiting. It decides when a release is a prerelease, falls back to generated notes when there aren't authored ones, and records why it made its decision.
- ✅ **[A Homebrew tap](https://github.com/Cratis/homebrew-cratis)** with `cratis` and `direct-runner`.
- **Reusable workflows** for the Cratis organization: affected tests, release intent and release-note checks, pull request policy, discoverability and AI corpus impact. They're public to read, and they're built for our own repositories. We also use them to update packages and AI subscriptions, distribute pull request templates, trigger documentation builds and check batched releases and runner use. They also clean up dependency pull requests and keep compatible peer ranges in a workspace up to date.
- ✅ **What changed.** [What’s new](https://www.cratis.io/whats-new/) is the weekly digest. [Cratis Pulse](https://www.cratis.io/pulse/) shows releases, merged pull requests and first-time contributions from public release-calendar data. The [release digests](https://www.cratis.io/release-digests/) pull together what changed across repositories.
- ✅ **Start with the job you have.** The [learning paths](https://www.cratis.io/learning-paths/) take you through a first projection, a feature or an operational task. To [adopt Cratis in an existing system](https://www.cratis.io/adopting-cratis/), pick one bounded change, decide what owns the writes and run it alongside what you already have.
- ✅ **Walk through something that runs.** [Build a full app](https://www.cratis.io/build-a-full-app/) and follow a command all the way to a live React list, or try the [last copy of a book](https://www.cratis.io/decisions-that-hold-walkthrough/) and see what happens on the losing borrower’s screen.
- ✅ **Worked scenarios.** Build [live chat](https://www.cratis.io/scenarios/chat/) from an in-memory version to multiple instances and incremental pushes. See where [names change case](https://www.cratis.io/scenarios/camel-casing/) between layers and what belongs in a [vertical slice](https://www.cratis.io/scenarios/vertical-slices/).
- ✅ **Follow the request across products.** Trace [a sign-in and tenant selection](https://www.cratis.io/identity-and-tenancy/) through AuthProxy and Arc to a Chronicle namespace.
- ✅ **Plan a Chronicle upgrade.** Use the [API reference](https://www.cratis.io/api-reference/) and [compatibility guide](https://www.cratis.io/compatibility/) to check which pieces go together. Tell the [upgrade planner](https://www.cratis.io/upgrade-path/) where you’re starting and where you’re going. It separates API, stored-data and wire changes and tells you what to upgrade first.
- ✅ **Going to production.** Use the [readiness checklist](https://www.cratis.io/production-readiness/) across the products you deployed, see [what they emit](https://www.cratis.io/observability/) and [send telemetry to one receiver](https://www.cratis.io/collect-telemetry/) to inspect the application and kernel separately.
- ✅ **When the docs aren't enough.** Ask the community on Discord or get [professional help](https://www.cratis.io/professional-help/) for a private architecture review, a workshop or a written deliverable. You can also [give feedback](https://www.cratis.io/feedback/) or see [how to contribute and how decisions are made](https://www.cratis.io/governance/).

## What we are not yet

Going through everything for this post meant finding the gaps too. Here they are in one place, because you'd find them anyway, and we'd rather you hear it from us.

- **Not everything is open.** Cratis Direct runs our own engineering, and for everyone else access opens in stages. A few things exist only as source in private repositories, and we left them out of this post on purpose. Until we release something, it isn't part of what we have.
- **The model-first layer is experimental.** Screenplay compiles and checks a model, but accepted syntax isn't a promise that it runs. Stage calls itself a sandbox, not a production runtime. The Axon renderer is an early experiment that doesn't render screens, agents, external systems, caller identity or audiences yet. The Stage extension SDKs for Kotlin, TypeScript and Go are documented but not on their registries, and Screenplay's TypeScript compiler isn't on npm.
- **The clients aren't equal.** .NET leads, and the others have real gaps in keyed appends, decision reads and model-bound projections. Go is still in preview, and Python's newest work is on main rather than in a release. Each client has a page that says exactly what's missing, linked in the clients section.
- **Not everything is on the usual registry.** Arc for Python installs from git. MongoDB support for Arc on Elixir isn't on Hex. Arc for Go's Chronicle and MongoDB integrations have no published versions. The RxJava package for Arc is documented but not on Maven Central. Chronicle MCP ships as GitHub releases. Arc's TypeScript package for Chronicle is marked experimental, and only Arc for .NET serves MCP.
- **Operations gaps.** There's no Helm chart, only a Kubernetes reference manifest. Retention and legal hold are planned, not built. Webhooks are signed with Ed25519, and HMAC signing isn't there yet. Hosted federation is documented while its design is still open, and ordered observation lanes aren't shipped. You can save a projection from the Workbench or the kernel's API, but not from MCP or the CLI. Pivot in the Workbench is experimental. Typed Polygon reads in Arc's MongoDB support are documented as failing today.
- **The AI side is young.** The corpus is a preview. AI.Distribution's releases are unsupported. The Pi plugin serves one harness and doesn't delegate to sub-agents. The Cratis Direct runner can advertise Codex and OpenCode, but no provider uses them yet.
- **Our docs drift.** Some READMEs trail their releases. The CLI docs mention `cratis direct` subcommands the CLI doesn't have, some older links point to Cratis Direct pages on cratis.io that don't exist because those docs live at docs.cratis.direct, and Fundamentals for Kotlin isn't on cratis.io yet. The CLI carries its own copy of the Screenplay MCP server, so it can trail the newest Screenplay release.

## What comes next

This post is the step back we owed you, and it shouldn't take another one like it to know what Cratis covers. Next year we'll get better at sharing what we have as it lands: when something ships, you'll hear about it, with the same honest marks as here. We'll also keep closing the gaps above, and when one closes, we'll say so.

If something in this list is the thing standing between you and Cratis, tell us. Come and talk to us on [Discord](https://discord.com/invite/kt4AMpV8WV), or open an issue on [GitHub](https://github.com/Cratis). That's also where to tell us we got something wrong here.

We've been building this for a long time, mostly heads down, and writing it all out was a bit humbling. Not because of how much there is, but because of how little of it we'd shown. The platform is open source, and it gets better every time someone tries it and tells us where it hurt. So pick the part that matters to you, try it, break it, and tell us. We'd love to hear from you.

