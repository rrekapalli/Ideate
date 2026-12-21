# Proposal: Ideate as a superset of KnowTree and Galileo

**Status:** adopted. Working briefs in `Docs/` now carry the talk tree, brief, harness, Profile, and polish bar.  
**Date:** 21 December 2026  
**Audience:** product and engineering.  
**Read with:** [vision.md](../vision.md) · [product-brief.md](../product-brief.md) · [object-model.md](../object-model.md) · [workspace-ui.md](../workspace-ui.md) · [architecture.md](../architecture.md) · [java-backend-ai.md](../java-backend-ai.md) · [market-landscape.md](../market-landscape.md)

This document drafts every feature that is a natural extension of Ideate after inspecting [KnowTree](https://knowtree.chat/) and [Galileo](https://galileochat.com/). The target product is Ideate with the useful surface of both, plus the idea-evolution engine Ideate already owns.

Adopted defaults: hold compare writes until Keep; relational talk tree; brief extract only when pinned; import clustering with confirm; Overlay talk roots stay separate; the server may refuse a requested model; Gemini import only when a file exists; strike keeps audit.

---

## 1. Purpose

Ideate is an AI-native workspace where ideas evolve as a versioned graph. Chat is how a person talks into that graph. The graph is the product.

KnowTree and Galileo attack two neighbouring problems:

| Product | Center of gravity | What it stores as the lasting object |
| --- | --- | --- |
| **KnowTree** ([knowtree.chat](https://knowtree.chat/)) | Conversation as a tree | Every message is a node. Replies are edges. The map of talk is the product. |
| **Galileo** ([galileochat.com](https://galileochat.com/), ScooberLabs) | Chat harness for people who live in chat | Topic tree, knowledge pages, curated transcripts, sources, skills, watches. |
| **Ideate** | Evolving understanding | Typed, versioned cards and relationships. Transcript is first-class wording. Graph is first-class ideas. |

The proposal keeps Ideate’s center. It adds:

1. A **talk tree** over the persisted transcript, so exploration can fork, compare, archive, and export without flattening into one scroll.
2. A **workspace brief** generated from the graph, so durable knowledge is readable without replaying the conversation.
3. A **harness**: highlight capture, transcript annotation, import, richer tools, watches, and skills — all writing through the same graph engine.

The result is one workspace that can do the KnowTree research loop, the Galileo curation loop, and the Ideate evolution loop.

---

## 2. Sources inspected

### 2.1 KnowTree (public site, 21 Dec 2026)

KnowTree is operated by Yoav Dori. Sign-in is Google OAuth. The signed-in app was not opened in this review. Features below come from the public product pages, blog, pricing, and privacy policy.

| Source | What it establishes |
| --- | --- |
| [knowtree.chat](https://knowtree.chat/) | Branch any answer; 20+ models / 5 providers; Knowledge Map; multi-panel compare; Prompt Builder; switch models without losing context; fork a hypothesis; archive dead ends. No API keys required. |
| [What is a conversation graph?](https://knowtree.chat/what-is-a-conversation-graph) | Every message is a node; every reply is a directed edge. Branch from any node. Each branch carries the context it needs. Research, debugging, scenario analysis, brainstorming. |
| [Every feature serves the tree](https://knowtree.chat/blog/every-feature-serves-the-tree) | Three branch triggers: branch button, click a map node, edit a sent prompt (original stays as a sibling). Prompt Builder is a guided pre-conversation. Per-conversation model and reasoning effort. Visible context-window usage and reasoning. Keyboard navigation. Archive and reorder siblings. Multiple trees per project. No hidden profile memory; user system prompt. |
| [ChatGPT branching vs conversation graphs](https://knowtree.chat/blog/chatgpt-branching-vs-conversation-graphs) | ChatGPT “Branch in new chat” copies into a disconnected thread. A conversation graph keeps forks connected, navigable, comparable, and model-labelled. Automatic node summaries. |
| [How to organize AI conversations](https://knowtree.chat/blog/how-to-organize-ai-conversations) | Folders and naming conventions fail because the problem is structure and context, not storage. Clean context: known inputs. |
| [How to do research with AI](https://knowtree.chat/blog/how-to-do-research-with-ai) | Five moves: branch tangents, criticize in a side branch, cross-examine models at checkpoints, prune and name survivors, export the surviving path. |
| [How to compare AI models side by side](https://knowtree.chat/blog/compare-ai-models-side-by-side) | Multi-model mode: one prompt, identical inherited context, each answer is a sibling branch. Follow-ups stay on the chosen branch. Each node stores which model produced it. Compare at decision points, not every turn. |
| [Branches are where you think. Documents are what you keep.](https://knowtree.chat/blog/export-ai-research-markdown-documents) | Document button in the composer. One branch, or several merged, becomes markdown. Shared ancestry is sent once. Merge is drawn as dashed lines. Conversation continues with merged context. Documents live on every plan. |
| [RabbitHoles AI vs KnowTree](https://knowtree.chat/blog/rabbitholes-ai-vs-knowtree) | KnowTree is a hierarchical tree in the browser, managed models, free tier. RabbitHoles is a spatial canvas, BYOK, desktop. |
| Pricing (annual toggle, 21 Dec 2026) | Free: budget + mid-tier models, branching, web search and citations, light reasoning. Pro: $5.99/month billed $71.88/year — frontier models, continue from any node, map, full reasoning, limited credits. Max: $15.74/month billed $188.88/year — same surface, extended credits. |
| [Privacy](https://knowtree.chat/privacy) | Conversation content sent to the chosen provider. Self-service data export. Account deletion with a 7-day grace period. API-tier provider access. |

KnowTree homepage model examples on the inspection date: GPT-6.3 Astra, Claude Opus 5.5, Gemini 4 Carbon, Grok 4.7, Perplexity Sonar Deep Research. Providers named in privacy: OpenAI, Anthropic, Google, xAI, Perplexity.

### 2.2 Galileo (public site and coverage, 21 Dec 2026)

Galileo is a ScooberLabs private beta (Joe Belfiore and Alexander Belfiore). Native Windows, Mac, iOS, and Android. Cloud inference is Anthropic Claude. The invite-only app was not opened. Features come from official pages and contemporaneous coverage.

| Source | What it establishes |
| --- | --- |
| [galileochat.com](https://galileochat.com/) | Conversations at the center. Topics, multi-player, agentic. Power users who chat about everything. |
| [Why a new chat app](https://galileochat.com/why-galileo) | Topic tree (drag or ask the model). Topics as center of gravity: knowledge page, sharing, file/web/email/calendar sources, topic skills. Model drives the app. Chat about Chat. |
| [Tech details](https://galileochat.com/tech-details) | Import ChatGPT, Claude, Gemini, Copilot. Model-driven import. Knowledge pages written from conversations. Detect key facts and incorrect information; annotate, delete, rephrase. Tool calls so the model can do what the user can. Topic map + drill-down retrieval. Category pages as personal memory. Watches, Gmail/Calendar, Microsoft 365, Galileo email address. MCP planned. Full export and account deletion. Weakness they name: chat richness; Claude-only; BYOK after a small allowance. |
| [AfriLatest, 17 Dec 2026](https://afrilatest.com/galileo-ai-chat-app/) | Topic assignment, editable knowledge pages, email/calendar watches, family sharing, trip skill (weather email). Highlighted gap: no canvases, image/video generation, or polished frontier chat. |

### 2.3 Ideate (running app and briefs)

Inspected: `Docs/` working briefs, `ObjectCatalog`, `TranscriptService` (linear `transcript_message` ordered by `created_at`), `TurnOrchestrator` tools (`create_node`, `update_node`, `create_edge`, `attach_file`, `start_evaluation`, `propose_theory`), workspace shell (Graph, Chat, Objects, Documents, Branches, Reports), reports export (Markdown, PDF, DOCX).

---

## 3. Mapping rule

Three structures live in one Ideate workspace. Each has one job.

```text
Talk tree          what was said, and from which fork
Idea graph         what is believed, tested, abandoned, versioned
Workspace brief    what is worth remembering, written from the graph
```

| Structure | System of record for | Nodes | Edges |
| --- | --- | --- | --- |
| **Talk tree** | Wording, forks, model, citations on a turn | Transcript messages (user and assistant) | Reply / sibling-fork links |
| **Idea graph** | Ideas, evidence, decisions, versions | Typed cards (`H-017`, `C-041`, …) | Typed relationships (`supports`, `contradicts`, …) |
| **Workspace brief** | Durable summary for the human and for later context | Sections that cite card ids | None of its own; it points at the graph |

Rules that keep the mapping honest:

1. **Cards stay nodes. Relationships stay edges.** A talk message is not an idea card. A knowledge-page paragraph is not a hypothesis.
2. **Every AI-born card version still links both sides of the turn** (`source_user_message_id`, `source_assistant_message_id`). Forks do not break that pair.
3. **Mainstream and Overlay stay idea-graph branches.** A talk fork is a path inside one idea-graph branch. Overlay still never writes Mainstream without an explicit merge.
4. **Graph-as-memory stays.** A turn still receives a project-state projection, not the whole transcript. The talk tree changes *which path* is assembled, not the cost model.
5. **No hidden profile memory.** Workspace persona, user system prompt, and the graph are the visible inputs. Cross-workspace `reused-in` stays an explicit, queryable act.
6. **Aggressive generation and user override stay.** Forks, compares, and imports still mint cards as talk happens. The user deletes junk, changes type, and accepts Theory proposals.
7. **New persistence is allowed. New idea-card types are not invented in this proposal.** Talk fields, annotations, brief rows, import jobs, watches, and skills are records. They are not Hypothesis-class objects. If a later brief wants a new card type, it is added to [object-model.md](../object-model.md) in the same change as the API and UI.

---

## 4. Ideate baseline (already the product)

These stay. The proposal extends them.

| Area | Shipped or specified |
| --- | --- |
| Shell | VS Code–style IDE: left explorer, center Graph and tabs, right Chat, bottom Timeline / Review / Jobs / Problems. Desktop and laptop first. |
| Idea graph | Full catalog in `ObjectCatalog`, including Citation. Cards versioned. Chat references on every AI-born version. |
| Lifecycle | Thought → Concept → Unknown → Hypothesis → Evaluation → Theory. Evaluation gate. Abandon and resurrect. Split and merge mint derived cards. |
| Idea branches | One Mainstream per workspace. Overlay requires Mainstream as parent. Clone workspace from Mainstream snapshot. |
| Personas and modes | Student, Researcher, Inventor, Analyst, Explorer. Modes: Explore, Learn, Challenge, Research, Create, Review, Explain, Debate, Practice. |
| Memory | AGE + pgvector. Project-state assembler. Evolving conversation cache per idea-graph branch. Last few turns. Attachment extracts. |
| Inference | One orchestrator. Swappable adapters (cloud, Ollama, LM Studio). Job classes SIMPLE / NORMAL / DEEP / BATCH. Credits and usage ledger. Keys on the server. |
| Files | Attachments on cards. Documents tree of engagement links. Reports with Markdown, PDF, DOCX. |
| Search | Header jump to objects and documents. Transcript search is specified as optional. |
| Provenance | `generated_by`, chat pair, versions, timeline. |

Current gaps relative to the two products, stated as missing product paths:

| Gap | Today |
| --- | --- |
| Transcript shape | Linear list per idea-graph branch. No parent pointer, no fork, no talk map. |
| Fork from a turn | Absent. Editing history overwrites the working path. |
| Multi-model compare | One adapter path per turn. No sibling answers from identical context. |
| Per-turn model and effort | Account/workspace provider. Composer has mode, not model or reasoning effort. |
| Prompt Builder | Workspace starts from a question. No guided root-prompt session. |
| Web search citations in chat | Research mode and Citation cards exist. Chat replies do not carry a first-class citation strip with URLs. |
| Context meter and visible reasoning | Usage lives on Settings and the footer. The turn does not show window fill or reasoning text. |
| Workspace brief | Reports are user-prepared artifacts. No living brief regenerated from the graph. |
| Highlight capture | Selection in chat does not mint a card. |
| Transcript annotation | Messages are immutable wording plus delete-as-batch of a generation. No pin, strike, or correction note. |
| Chat import | No ChatGPT / Claude / Gemini / Copilot ingest. |
| Tool parity | Model can create and update graph objects. It cannot yet reorganize talk, write the brief, or curate the transcript as first-class tools. |
| Watches and skills | BATCH jobs exist for graph review. No scheduled source watches or workspace skill files. |

---

## 5. Capability matrix

Legend: **Have** = Ideate already does this. **Adapt** = take the idea, change the object. **Keep** = Ideate already covers the job with a stronger object. **Later** = natural, after the core loop. **Out** = conflicts with Ideate’s center.

### 5.1 KnowTree → Ideate

| KnowTree capability | Ideate today | Disposition |
| --- | --- | --- |
| Conversation graph (message nodes) | Linear transcript | **Adapt** as talk tree, second view |
| Knowledge Map | Idea graph canvas | **Adapt** as Talk map tab; idea graph stays the page |
| Branch from any reply | Absent | **Adapt** |
| Edit prompt → sibling branch | Absent | **Adapt** |
| Continue from any node | Absent | **Adapt** |
| Archive a branch | Idea abandon is different | **Adapt** for talk paths |
| Reorder sibling branches | Absent | **Adapt** |
| Multiple trees per project | One transcript per idea-graph branch | **Adapt** as talk roots inside a workspace |
| Multi-model side-by-side | Absent | **Adapt** |
| Switch model mid-conversation | Workspace provider | **Adapt** per turn |
| Reasoning effort | Job class is server-side | **Adapt** as visible effort, still routed |
| Visible reasoning | Absent | **Adapt** |
| Context-window usage | Footer credits | **Adapt** per turn |
| Prompt Builder | Opening question | **Adapt** |
| Web search and citations | Research + Citation cards | **Adapt** into chat, then attach to cards |
| User system prompt | Persona line in assembler | **Adapt** |
| No hidden profile memory | Graph is memory; no ChatGPT-style profile | **Keep** |
| Export branch to markdown | Reports from the graph | **Adapt** path export; keep graph reports |
| Merge branches into a document | Overlay merge is idea-graph | **Adapt** talk merge for documents |
| Keyboard map navigation | Header search | **Adapt** |
| Automatic node summaries | Card summaries | **Adapt** for talk nodes |
| Self-service data export | Reports | **Adapt** account export |
| Free / Pro / Max credit tiers | Credits already specified | **Keep** Ideate credit model |

### 5.2 Galileo → Ideate

| Galileo capability | Ideate today | Disposition |
| --- | --- | --- |
| Topic tree of conversations | Account home lists workspaces; one workspace = one project | **Adapt** as workspace clusters, not a second life OS |
| Knowledge page per topic | Reports | **Adapt** as workspace brief from the graph |
| Highlight-to-capture | Absent | **Adapt** |
| Transcript curation (annotate, correct, delete) | Delete generation batch | **Adapt** |
| Import ChatGPT / Claude / Gemini / Copilot | Absent | **Adapt** into a workspace, model-assisted |
| Chat about Chat | Chat is Explore into the graph | **Adapt** as workspace operations chat |
| Model can do what the user can | Partial tool set | **Adapt** |
| File sources | Attachments + Documents tree | **Keep** and deepen |
| Web sources | Research mode | **Adapt** with citations |
| Email and calendar sources | Absent | **Later** |
| Topic skills | Modes and agents | **Adapt** as workspace skills |
| Sharing and collaboration | v1 single-thinker; Pro teams later | **Later** |
| Watches and reminders | BATCH review | **Adapt** |
| MCP out | Absent | **Later** |
| Native apps, phone authoring | Angular PWA; phone not v1 | **Out** for this proposal |
| Claude-only | Swappable adapters | **Keep** Ideate adapters |
| Personal category pages (Travel, About you) | Persona + graph | **Out** as a life organizer; workspace brief covers project memory |
| Place cards, image/video generation | Out of idea OS | **Out** |

### 5.3 Ideate capabilities neither product owns

These remain first-class and are the reason the superset is Ideate:

- Typed idea graph with identity, versions, aliases, split/merge
- Hypothesis → Evaluation → Theory gate
- Epistemic tags and object categories (abandoned, misconception, supported, speculative, unknown)
- Mainstream / Overlay idea branches and clone
- Personas and learning modes
- Aggressive object generation with override
- Contradiction, confidence, and provenance
- Cross-workspace `reused-in`
- Graph reports (Markdown, PDF, DOCX) with redaction
- Local models (Ollama, LM Studio) as adapters
- Credit ledger designed for graph-as-memory cost

---

## 6. Design principles for the extension

1. **The idea graph remains the page.** Talk map, brief, and compare panels are center tabs or Chat modes. They do not replace Graph.
2. **Forking talk is cheap. Forking ideas is explicit.** A talk branch does not create an Overlay. An Overlay does not silently fork the transcript.
3. **Identical context for compare.** Sibling model answers inherit the same talk path and the same project-state projection.
4. **Cards follow the active talk path.** Generation from a compare run is staged until the user keeps a branch, or is tagged `compare-candidate` until accepted.
5. **Visible inputs.** The turn inspector lists persona, system prompt, talk path, card ids, attachments, search hits, and model.
6. **Credits follow work.** A three-model compare costs three turns. A brief refresh is SIMPLE or BATCH. Search is ledgered.
7. **Desktop density.** Compare uses center tabs or a split editor group. Phone authoring stays out of v1.
8. **One shell.** No KnowTree app and no Galileo app inside Ideate.

---

## 7. Fully drafted features

Each feature below is specified as a product contract: intent, behavior, UI, data, AI, and acceptance. Phases are in §10.

---

### F-01 Talk tree

**Origin:** KnowTree conversation graph.  
**Intent:** Persist conversation as a tree so a person can return to any turn and continue without losing sibling paths.

**Behavior**

- Every user message and every assistant message is a talk node.
- A reply edge runs from the parent message to the child.
- The default Chat rail shows the **active path**: root → current tip, oldest to newest.
- Sending a message appends to the active tip.
- Opening a workspace restores the last active path and Chat scroll.
- Existing linear transcripts migrate as a single path: each message’s parent is the previous message on that idea-graph branch.

**UI**

- Chat rail stays the right drawer.
- A path crumb under the Chat header: `Root / … / tip summary`. Click a crumb to make that node the tip and reload the path.
- Each assistant message has **Branch**, **Compare**, **Archive path**, **Export path**.

**Data**

Extend `transcript_message` (names indicative):

```text
parent_id              -- null on a talk root
talk_root_id           -- groups one tree
sibling_order          -- display order among forks
path_status            active | archived
edited_from_id         -- set when this user node is a revision of an earlier prompt
model_id, provider     -- assistant nodes
reasoning_effort       -- light | medium | high | max, as the adapter allows
job_class
context_tokens_in, context_window
reasoning_text         -- stored when the provider returns it; never required
search_used            boolean
```

Keep `workspace_id`, `branch_id` (idea-graph branch), `role`, `content`, `mode`, `created_at`.

**AI**

- Context assembly walks **parent pointers** from the active tip to the talk root, then applies the existing cache + tail rules on that path only.
- Sibling paths are omitted from the prompt unless the user asks to merge or compare.
- Conversation cache becomes per `(workspace_id, idea_branch_id, talk_path_tip_id)` or is rebuilt from the active path. Graph still wins if cache and graph disagree.

**Acceptance**

- A workspace with 40 linear messages still opens as one path.
- Branching from message 12 and sending a new question leaves messages 13–40 intact on the original path.
- Card chat-refs still jump to the exact user and assistant messages.

---

### F-02 Talk map

**Origin:** KnowTree Knowledge Map.  
**Intent:** See the shape of exploration: depth, dead ends, compares, merges.

**Behavior**

- Center tab **Talk**.
- Nodes are talk messages, compact: role, one-line summary, model chip, time.
- Edges are replies. Forks fan from the parent. Archived paths render dimmed and can be hidden.
- Click a node: Chat rail loads that path and highlights the message. Cards created by that turn highlight on the idea graph.
- Zoom, pan, fit. Keyboard: arrows walk parent/child/sibling; Enter focuses Chat.

**UI**

- Tab sits next to Graph. Graph remains the default tab.
- Toggle: show archived. Toggle: show only paths that minted cards.
- Minimap optional after the first version.

**Data**

- `SIMPLE` job writes `talk_summary` (≤ 140 characters) on each assistant node after the turn. User nodes use the first line of the prompt.
- Layout is client-side from parent pointers. Persist camera with workspace resume.

**AI**

- Summaries never invent card ids. If the turn created `H-017`, the summary may name it.

**Acceptance**

- A tree with three forks is readable without opening Chat.
- Clicking a node and then Open in Chat lands on the same message.
- Idea-graph cards are absent from this canvas. A badge on a talk node shows card count for that turn.

---

### F-03 Branch from a turn

**Origin:** KnowTree branch button and map click.  
**Intent:** Park a tangent or try another angle without derailing the main path.

**Behavior**

- **Branch** on any message sets the active tip to that message. The composer placeholder becomes “Continue from this turn.”
- The next send creates a sibling under that parent. The previous continuation stays.
- Branching from a user message continues after that prompt’s original answer only if the user picks that answer; default is to fork after the assistant reply that followed the prompt.
- Branch does not create an Overlay or a new workspace.

**UI**

- Inline on the message, and on the talk-map node.
- After branch, Chat shows the shortened path. A banner: “Branched from 14:02. Original path kept.”

**Data**

- New messages get `parent_id` = fork point. `sibling_order` increments.

**AI**

- Project state is assembled from the fork path plus the current idea graph. Cards minted on the abandoned continuation remain on the graph unless the user deletes that generation batch.

**Acceptance**

- Two continuations from one answer both remain openable.
- Timeline records `talk_branched` with message ids.

---

### F-04 Edit prompt as sibling

**Origin:** KnowTree edit-creates-branch.  
**Intent:** Revise a question without destroying the original wording or its answer.

**Behavior**

- Edit on a sent user message opens the original text.
- Save does not mutate the stored message. It creates a new user node as a sibling, `edited_from_id` pointing at the original, then runs a new turn.
- The original prompt, original answer, and original cards stay.
- The user may delete the new generation batch if the revision was a mistake.

**UI**

- Pencil on user messages. History chip: “Revision of 14:02.”

**Data**

- Original row unchanged. New row is a new id.

**Acceptance**

- Diff of the two prompts is visible from either node.
- Cards from the first answer keep their original chat pair.

---

### F-05 Archive, restore, reorder talk paths

**Origin:** KnowTree archive and sibling reorder.  
**Intent:** Prune the working view while keeping research history.

**Behavior**

- Archive marks a path from a fork point through its descendants `path_status: archived`. Messages stay stored.
- Archived paths leave the default Chat history and the default Talk map.
- Restore returns them.
- Reorder changes `sibling_order` so the map matches how the person thinks about the problem.
- Archive is distinct from idea **Abandon** and from **Delete**. Delete still removes junk generations. Archive keeps talk.

**UI**

- Message menu and Talk map. Left drawer optional **Talk** root listing roots and archived count.

**Acceptance**

- Archived path is absent from default Chat and present after “Show archived.”
- Cards minted on an archived path remain on the idea graph until the user deletes them.

---

### F-06 Multiple talk roots in one workspace

**Origin:** KnowTree multiple trees per project.  
**Intent:** Keep separate lines of inquiry (market sizing vs interview prep) inside one Ideate project without mixing paths.

**Behavior**

- A workspace may hold several talk roots on the same idea-graph branch.
- **New talk** starts a root. The idea graph is shared. Project-state assembly still uses the graph; the talk tail is the new root only.
- Switching roots switches Chat and Talk map. Graph stays.
- Overlay idea-branches keep their own talk roots.

**UI**

- Chat header: talk-root switcher. Left drawer Talk list.

**Acceptance**

- Two roots in one workspace do not leak each other’s tail into the prompt.
- A card created in root A is visible when talking in root B, because the graph is shared.

---

### F-07 Prompt Builder

**Origin:** KnowTree Prompt Builder.  
**Intent:** Turn a vague opening into a root prompt that can carry a tree.

**Behavior**

- Available at workspace start and from Chat **⋯ → Build prompt**.
- A short guided exchange (goal, audience, constraints, what success looks like, what to ignore). SIMPLE or NORMAL, no graph writes during the builder.
- Output is a proposed root prompt the user can edit, then send as the first real turn.
- The builder transcript is stored as a talk root tagged `prompt-builder`, excluded from default idea generation.
- Persona shapes the questions (Student: what do you already understand; Analyst: what decision).

**UI**

- Center or Chat overlay. Result lands in the composer, unsent.

**Acceptance**

- User can skip the builder and type the opening question, as today.
- Builder does not mint Hypothesis cards.

---

### F-08 Per-turn model, effort, and adapter

**Origin:** KnowTree model picker and reasoning effort. Ideate adapters.  
**Intent:** Match the model and depth to the question, including local models.

**Behavior**

- Composer: model control (workspace default, overridable per turn) and effort (Light / Medium / High), mapped onto job class and provider reasoning parameters.
- Switching model continues the same talk path. The new assistant node records the new model.
- Capability matrix still applies: tools, vision, context length. A model that cannot call tools runs a reply-only turn; the orchestrator may follow with a SIMPLE extraction job so cards still appear.
- Local Ollama / LM Studio remain selectable when the API host can reach them.

**UI**

- Composer footer, compact. Inspector shows the model that actually ran.

**Data**

- Assistant message stores provider and model. Card version `generated_by` stays.

**AI**

- Client still posts a turn. Server may honor a requested model if the plan and capability matrix allow it; otherwise it routes and tells the user.
- Effort never bypasses the ledger.

**Acceptance**

- Two consecutive turns on one path can use two models. Both answers stay. Cards name the model that wrote them.

---

### F-09 Turn inspector: context fill, reasoning, inputs

**Origin:** KnowTree context-window usage and visible reasoning. Ideate provenance.  
**Intent:** Make the inputs of a turn inspectable.

**Behavior**

- Each assistant message can open **Turn**:
  - model, effort, job class
  - tokens in / out / cached, estimated credits
  - context fill vs that model’s window
  - talk path length
  - card ids included in project state
  - attachments and search hits used
  - reasoning text when the provider returns it
- Reasoning is stored on the message. It is not copied onto cards.

**UI**

- Disclosure under the assistant message. Bottom Jobs tab links here.

**Acceptance**

- A user can answer “what did the model see?” without reading server logs.
- Hidden profile text does not appear, because it is not assembled.

---

### F-10 Multi-model compare

**Origin:** KnowTree multi-panel comparison.  
**Intent:** Cross-examine models at a decision point with identical context.

**Behavior**

- **Compare** on a user prompt, or composer mode **Compare**, with 2–4 models.
- One user node. Each model writes a sibling assistant node under that user node. All inherit the same talk path and the same project-state snapshot.
- Center tab **Compare** shows the answers in columns. User continues from one column; the others remain as sibling paths.
- Card generation: default **hold**. Each column’s proposed cards appear as a preview list. **Keep this answer** runs the tool writes for that column only. Optional setting: generate from all columns, tagged `compare-candidate`, until the user deletes the extras.
- A later turn may **Ask a third model** on the same user node if fewer than four siblings exist.
- Compare is a checkpoint habit. The UI does not force it on every send.

**UI**

- Columns in the center. Chat rail shows the chosen column’s path.
- Talk map draws sibling assistant nodes with model chips.

**Data**

- `compare_group_id` on the user node and sibling assistant nodes.
- Snapshot id of project state used, so a later audit can show the graph at compare time.

**AI**

- N parallel jobs, N ledger rows. Credit check is N times a single turn before start.
- Tools run only for kept answers, unless the generate-all setting is on.

**Acceptance**

- Three models answering “RAG or fine-tuning?” produce three assistant nodes under one prompt.
- Continuing with Claude does not append GPT’s answer into Claude’s context.
- Two weeks later the Talk map still shows which model proposed the hybrid.

---

### F-11 Web search and citations in chat

**Origin:** KnowTree web search and citations. Ideate Research mode and Citation cards.  
**Intent:** Ground a turn in retrievable sources, then attach meaning to cards.

**Behavior**

- Composer toggle **Search**. Also implied by Research mode.
- Pipeline stays the Ideate cost path: search → cheap extract → rank → reason. DEEP does not read the raw pile.
- Assistant message shows a citation strip: title, URL, retrieved time.
- Each used source may mint or update a **Citation** or **Evidence** card and attach to the cards that turn created, with user override.
- Citations on the message are wording provenance. Cards remain the idea record.

**UI**

- Citation chips under the reply. Click opens the URL or the Citation card.

**Data**

- `transcript_citation` rows: message id, url, title, snippet, retrieved_at.

**Acceptance**

- A searched turn lists sources on the message.
- Research mode still attaches literature to the focused card.
- Search calls appear on the usage ledger.

---

### F-12 Workspace system prompt and clean context

**Origin:** KnowTree user system prompt and no profile memory. Ideate persona.  
**Intent:** Let the user set standing instructions that are visible, scoped to the workspace.

**Behavior**

- Settings → **Workspace instructions**: free text, optional, included in the stable prefix.
- Persona line remains. Mode remains.
- No account-level hidden memory of preferences across workspaces.
- Cross-workspace reuse stays `reused-in` and search, both explicit.

**UI**

- Settings. Turn inspector lists “Workspace instructions: on” with a peek.

**Acceptance**

- Clearing instructions removes them from the next assemble.
- A second workspace does not inherit the first workspace’s instructions.

---

### F-13 Path export and talk-merge documents

**Origin:** KnowTree markdown documents and merge branches. Ideate reports.  
**Intent:** Leave the session with a file, while the graph remains the long-term record.

**Behavior**

- **Export path**: markdown of the active talk path (prompts, answers, citation list, card ids minted). Download `.md`. Optional save into Documents.
- **Merge paths into document**: Talk map selector. User picks two or more paths. Shared ancestors are included once. Prompt: “decision memo”, “one-page brief”. Model writes a report using those paths **and** the cited cards.
- Merge for a document does not join talk paths unless the user also chooses **Continue with merged context**, which creates a new assistant node whose parents are the selected tips (a join node). Dashed edges on the Talk map record the join.
- Graph **Reports** stay: they export ideas, versions, and evidence. Path export exports wording.

**UI**

- Composer document action. Preview in a center tab. Existing report export formats remain for graph reports.

**Acceptance**

- Export of a path includes both forks’ shared prefix once when merged.
- A graph report still cites `H-017`, not only chat prose.

---

### F-14 Workspace brief

**Origin:** Galileo knowledge page. Ideate graph and reports.  
**Intent:** A living page of what this workspace currently holds, written from cards, editable, used as context.

**Behavior**

- Center tab **Brief**.
- Sections follow the persona (Student: what I understand / misconceptions / open unknowns; Researcher: live hypotheses / evidence / evaluation; Analyst: decision / alternatives / open questions; Inventor: constraints / architecture / targets).
- Body is generated from card titles, summaries, categories, and key edges. Each paragraph cites display ids.
- User edits are stored as overrides. A refresh proposes a new generation; user accepts section by section.
- Stale flag when cards change after the last refresh.
- Assembler may include a capped brief extract (target ≤ 800 tokens) as part of project state, after the graph projection. Graph still wins on conflict.

**UI**

- Brief tab. Stale banner. Jump from a citation id to the card.

**Data**

```text
workspace_brief
  workspace_id, idea_branch_id
  version, body_markdown
  generated_from_graph_rev
  user_overrides_json
  status  current | stale
```

**AI**

- Refresh is SIMPLE or NORMAL. BATCH overnight refresh is allowed.
- Brief text is never the write path for cards.

**Acceptance**

- After accepting Evaluation on `H-017`, Brief shows stale until refresh.
- A paragraph that cites `H-017` opens that card.
- User override on a sentence survives a refresh of other sections.

---

### F-15 Highlight to capture

**Origin:** Galileo highlight / extract. Ideate aggressive generation.  
**Intent:** Turn a selected sentence in Chat, Brief, or a card body into a typed card without retyping.

**Behavior**

- Select text → **Capture**. User picks type (default Thought) and optional parent card.
- Creates a card whose body is the selection, chat refs pointing at the source message when the selection came from Chat.
- AI may suggest type and links. User confirms.

**UI**

- Selection toolbar in Chat, Brief, object page, report preview.

**Acceptance**

- Captured Thought appears on the graph and in Objects.
- Source message highlight still works from the card chat-ref.

---

### F-16 Transcript annotation and correction

**Origin:** Galileo detect key facts, incorrect information, annotate / delete / rephrase. Ideate delete-as-batch.  
**Intent:** Keep the transcript skimmable and honest without rewriting history silently.

**Behavior**

- On a message: pin, highlight, strike (excluded from future context), note.
- **Correction** stores a user note: “this number was wrong; see E-12.” The original wording stays. Future assembly includes the correction.
- Model may propose annotations after a turn (BATCH or SIMPLE). User accepts.
- Delete of a mis-directed generation remains the junk path.

**Data**

```text
transcript_annotation
  message_id, kind  pin | highlight | strike | note | correction
  body, created_by, created_at
```

**Acceptance**

- A struck message is visible in Chat with strike styling and omitted from the next assemble.
- Original text remains exportable.

---

### F-17 Workspace operations chat (Chat about the workspace)

**Origin:** Galileo Chat about Chat. Ideate Chat as graph input.  
**Intent:** Ask the model to operate the workspace: organize, export, find, archive talk, refresh the brief.

**Behavior**

- Chat mode **Operate** (or a slash command). Tools expand (see F-18).
- Examples: “Archive talk paths that minted no cards.” “Refresh the brief.” “Export the surviving path as a decision memo.” “Where did we abandon the passive-durability idea?”
- Operate still cannot skip Evaluation to mint a Theory. Graph rules hold.

**UI**

- Mode dropdown. Operate replies list object ids and talk node ids as links.

**Acceptance**

- “Refresh the brief” changes the Brief tab.
- “Delete the last reply’s cards” uses the existing batch delete.

---

### F-18 Tool parity

**Origin:** Galileo “if the user can do it, the model should be able to.” Ideate tool schema.  
**Intent:** Every user workspace action has a tool, validated before write.

**Tools to add** (names indicative), in addition to the current set:

| Tool | User equivalent |
| --- | --- |
| `branch_talk` | Branch from a message |
| `archive_talk_path` / `restore_talk_path` | Archive / restore |
| `annotate_message` | Pin, strike, correct |
| `capture_span` | Highlight capture |
| `refresh_brief` | Brief refresh |
| `prepare_report` | Existing report prepare |
| `export_talk_path` | Path export |
| `set_workspace_instructions` | System prompt (user confirm) |
| `search_web` | Search toggle |
| `attach_citation` | Citation on card |
| `start_compare` | Compare (user confirm, credit confirm) |
| `import_propose` | Import mapping proposal |

Rules:

- Destructive tools require the same confirmations as the UI, or apply as proposals in Review.
- Weak tool-callers still go through JSON schema validation.
- Theory still only through `propose_theory` after Evaluation.

**Acceptance**

- Operate mode can archive a path the user could archive by hand.
- A tool cannot write Mainstream from an Overlay.

---

### F-19 Import conversations

**Origin:** Galileo import. Ideate empty workspace start.  
**Intent:** Bring prior ChatGPT, Claude, Gemini, or Copilot history into a workspace and grow a graph from it.

**Behavior**

- Account or workspace **Import**.
- Accept vendor export files. Gemini may need a later browser capture; first version documents the limitation.
- Import is a conversation: the model proposes talk roots, workspace split (one Ideate workspace per durable project), and card extraction. User confirms.
- Imported messages become a talk tree (vendor threads as roots; vendor forks if the export contains them).
- Aggressive generation runs on imported assistant turns in BATCH, with a Review queue before Mainstream fills with junk.
- Images import when the vendor export includes them; otherwise text and timestamps.

**UI**

- Import wizard. Progress on Jobs. Review tab lists proposed cards.

**Data**

- `import_job`: source, status, counts, workspace ids created.

**Acceptance**

- A ChatGPT export with two threads becomes two talk roots or two workspaces, as the user chose.
- Cards carry chat refs into the imported messages.

---

### F-20 Sources: files, documents, web

**Origin:** Galileo sources. Ideate attachments and Documents.  
**Intent:** New information can enter the workspace and attach to cards.

**Behavior**

- Files on a turn and on a card: already shipped; keep.
- Documents tree: keep as engagement links.
- Web: F-11.
- **Watch a document or URL** (F-22): on change, BATCH proposes Evidence updates and brief stale.
- Email and calendar connectors are **Later** (F-28).

**Acceptance**

- Attaching a PDF still stores bytes locally and sends a capped extract.
- A watched URL change creates a Jobs item and a Problems or Review row, without silent card edits.

---

### F-21 Workspace skills

**Origin:** Galileo topic skills. Ideate modes and agents.  
**Intent:** Reusable procedures for this workspace, without a second agent product.

**Behavior**

- Settings → **Skills**: markdown procedures, for example “Interview synthesis”, “Claim check before report”, “Student misconception write-up”.
- A skill is invoked from Chat (`/skill interview`) or by the orchestrator when the mode and persona match.
- Skills may call existing tools. They do not add card types.
- Starter skills ship per persona. User can edit.

**Data**

- `workspace_skill`: id, workspace_id, name, body, enabled.

**Acceptance**

- Running a skill writes a Jobs row and uses the same tools.
- Disabling a skill removes it from the orchestrator.

---

### F-22 Watches and scheduled review

**Origin:** Galileo watches. Ideate BATCH jobs.  
**Intent:** The workspace notices change while the person is away.

**Behavior**

- Watch types for this proposal: graph review (contradictions, missing links), brief stale, watched URL or document, credit threshold.
- Schedule: after idle, nightly, or interval.
- Notification lists object ids and talk ids. No silent writes. Proposed updates wait in Review.

**UI**

- Settings → Watches. Bottom Jobs. Header attention on home “needs attention.”

**Acceptance**

- Overnight review produces a Review list, not a rewritten Theory.
- User can dismiss or apply each proposal.

---

### F-23 Account and workspace export

**Origin:** KnowTree self-service export. Galileo full export. Ideate reports.  
**Intent:** The person can leave with graph, transcript, brief, and files.

**Behavior**

- Workspace export: zip of graph JSON, talk tree JSON, transcript markdown, brief, reports, attachment manifest.
- Account export: all workspaces.
- Existing report MD / PDF / DOCX stay.

**Acceptance**

- Export includes archived talk paths and abandoned cards.
- Re-import of Ideate’s own zip is a later item; first version is download.

---

### F-24 Keyboard and power navigation

**Origin:** KnowTree map keyboard. Galileo muscle memory. Ideate IDE shell.  
**Intent:** Live in the workspace without hunting.

**Behavior**

- `Ctrl/Cmd+P` search: add talk hits (message text) that jump Chat and Talk map.
- Talk map arrows as in F-02.
- `Ctrl/Cmd+Enter` send stays.
- `Ctrl/Cmd+Shift+B` branch from current message.
- `Ctrl/Cmd+Shift+M` compare.
- Shortcuts listed in a palette.

**Acceptance**

- Search for a phrase from last week’s fork opens that path.

---

### F-25 Criticize in a side path

**Origin:** KnowTree research workflow. Ideate Challenge and Debate modes.  
**Intent:** Stress-test an answer beside the claim, then keep the criticism as cards.

**Behavior**

- On an assistant message: **Challenge this**. Forks a talk path, sets mode Challenge, seeds the composer with a critique prompt the user can edit.
- Critique cards and `contradicts` edges mint as usual.
- Surviving path after archive is visible on the Talk map; abandoned ideas stay on the idea graph if they were tested and dropped.

**Acceptance**

- Challenge path does not alter the original answer text.
- A Critique card references the challenge turn.

---

### F-26 Context hygiene on forks

**Origin:** KnowTree “every branch is new context.” Ideate graph-as-memory.  
**Intent:** A fork inherits the shared prefix and drops the abandoned tail.

**Behavior**

- Assemble uses ancestors of the tip only.
- Struck messages on that path are omitted.
- Idea graph projection is workspace-current, not path-private, unless the idea-graph branch is an Overlay (then Overlay rules apply).

**Acceptance**

- After forking at turn 5, turn 20 on the original path is absent from the fork’s prompt.
- `H-017` created on the original path is still in project state if it is active on the graph.

---

### F-27 Workspace clusters (account home)

**Origin:** Galileo topic tree. Ideate one-workspace-one-project.  
**Intent:** Find related projects without turning Ideate into a life organizer.

**Behavior**

- Account home may group workspaces into user-named clusters (optional).
- Clusters are folders for navigation. They do not merge graphs.
- `reused-in` remains the cross-workspace idea link.

**Acceptance**

- Moving a workspace between clusters does not change ids or cards.

---

### F-28 Later: sharing, email, calendar, MCP, org trees

Specified so the superset is complete; scheduled after the core loop.

| Item | Draft |
| --- | --- |
| **Sharing** | Pro team workspaces. Brief and reports as published views. Guests do not browse Overlay. |
| **Email / calendar sources** | Connectors write Documents links and propose Evidence. User confirms. |
| **MCP** | Read-only query of brief and graph for external tools. Writes stay in Ideate. |
| **Org / repo topics** | Out until a consulting or team pilot asks. Same engine if adopted. |

---

## 8. Combined workflows (superset in use)

### 8.1 Research session (KnowTree five moves, Ideate objects)

1. Prompt Builder writes the root question and constraints.
2. Explore turn mints Concepts, Questions, Hypotheses.
3. Tangent → talk branch. Main path stays clean.
4. Confident answer → **Challenge this** side path. Critique cards land next to the claim.
5. Decision point → Compare three models. Keep one answer. Candidate cards from the others stay unkept or tagged until deleted.
6. Archive talk paths that failed. Abandon hypotheses that were tested and dropped.
7. Refresh Brief. Export path memo and graph report.

### 8.2 Learning session (Ideate + talk tree)

1. Student asks. Learn mode scaffolds from existing Concepts.
2. Misconception appears → card with category `misconception`.
3. Student forks to try a different explanation. Both explanations stay.
4. Brief lists what is understood, what is still unknown, what was revised.

### 8.3 Returning after a month (Galileo memory + Ideate provenance)

1. Open Brief. Jump to live `H-017`.
2. Talk map shows the fork where the hybrid architecture appeared.
3. Turn inspector shows the model and sources for that claim.
4. Operate: “What changed since November?” Timeline and brief stale diff.

### 8.4 Import then evolve

1. Import a ChatGPT export into a new workspace.
2. Review proposed cards. Delete junk.
3. Continue on the talk tree. Evaluation gate still applies before Theory.

---

## 9. UI placement

Stay inside the current shell.

| Surface | Addition |
| --- | --- |
| Center tabs | Graph (default), **Talk**, **Brief**, **Compare**, object pages, documents, reports |
| Chat header | Talk root, path crumb, model of last turn |
| Chat body | Active path; branch / edit / archive / challenge / compare on messages; citation chips; turn inspector |
| Composer | Mode, model, effort, search, attach, send. Prompt Builder entry. Document / export. |
| Left drawer | Existing Objects, Documents, Branches, Reports. Optional **Talk** list of roots. |
| Right drawer | Chat, Insights, Inspector, Outline. Inspector gains turn fields when a message is selected. |
| Bottom | Timeline events for talk branch, compare, import, brief refresh. Jobs include compare fan-out. Review includes import proposals and watch proposals. |
| Settings | Workspace instructions, skills, watches, default model and effort, compare generation policy. |
| Home | Optional clusters. Import. Continue. |

Talk map nodes use a quieter chrome than idea cards so the two canvases stay distinguishable.

---

## 10. Data and runtime implications

### 10.1 Persistence (indicative)

- Alter `transcript_message` as in F-01.
- Add `transcript_citation`, `transcript_annotation`, `workspace_brief`, `workspace_skill`, `watch`, `import_job`.
- Talk roots: `talk_root` table or `talk_root_id` on messages.
- Compare: `compare_group_id`.
- Keep AGE for the idea graph. Talk tree can live in relational tables; a map view does not require putting messages into AGE. If later traversal needs it, add a talk graph without mixing message nodes into the idea catalog.

### 10.2 Context assembly change

Today: persona, card titles or focus trail, cache, last turns, attachments.

Proposed assemble order:

1. Stable prefix: objective, persona, workspace instructions, standing constraints.
2. Graph projection (unchanged budget).
3. Optional brief extract.
4. Talk-path cache for the active tip.
5. Tail of the active path, skipping struck messages.
6. Corrections on included messages.
7. Current question, attachments, search extracts.

Hard cap stays. Forks make long projects cheaper because abandoned tails leave the prompt.

### 10.3 Jobs and credits

| Work | Class |
| --- | --- |
| Talk summary, annotation proposal, brief refresh | SIMPLE |
| Ordinary turn | NORMAL (or as routed) |
| Challenge / Review / heavy synthesis | DEEP when the mode already says so |
| Compare | N × the routed class, parallel |
| Import extraction, overnight review, watches | BATCH |
| Prompt Builder | SIMPLE / NORMAL, no graph tools |

Compare and search are the main new cost centers. The UI shows the credit estimate before a compare starts.

### 10.4 Migration

- Backfill `parent_id` in `created_at` order per `(workspace_id, branch_id)`.
- One talk root per existing idea-graph branch.
- No card rewrite.

### 10.5 Briefs to revise if this proposal is adopted

Same change set as implementation:

- [object-model.md](../object-model.md) — conversation and graph together; talk tree as wording structure; brief as generated view.
- [workspace-ui.md](../workspace-ui.md) — Talk, Brief, Compare tabs; composer controls.
- [architecture.md](../architecture.md) — talk tree in the system sketch.
- [java-backend-ai.md](../java-backend-ai.md) — assemble from active path; compare ledger; search citations.
- [product-brief.md](../product-brief.md) — harness features that change day-one behavior.
- [market-landscape.md](../market-landscape.md) — KnowTree and Galileo as adjacent products.
- [open-questions.md](../open-questions.md) — close or carry the items in §12.

---

## 11. Non-goals

- Replacing the idea graph with a message map.
- Becoming a general life organizer (personal travel pages, household topics as the product).
- Claude-only inference, or requiring the user to paste API keys into the browser.
- Native mobile authoring in this proposal. Phone stays out of v1.
- Image and video generation as a product surface.
- Hidden cross-workspace profile memory.
- Silent Theory writes, silent Overlay merges, silent watch mutations.
- Unlimited frontier compare at note-app prices.
- Copying KnowTree or Galileo chrome. Ideate keeps the IDE shell and MoneyTree tokens.

---

## 12. Open questions

Carry these into [open-questions.md](../open-questions.md) if the proposal is adopted:

1. Compare generation default: hold writes until **Keep**, or mint `compare-candidate` cards immediately?
2. Talk map in AGE, or relational only?
3. Brief extract in every NORMAL turn, or only when the user pins Brief as context?
4. Import: one workspace per vendor thread, or model-proposed clustering with confirm?
5. Overlay talk: fully separate roots (recommended), or shared roots with filtered cards?
6. Per-turn model override vs server routing: how much of KnowTree’s picker belongs on a credit-metered Ideate plan?
7. Gemini import without a vendor export: browser capture later, or leave unsupported?
8. Strike vs delete: confirm strike is enough for “this was wrong” without losing audit.

Recommended defaults until those close: hold compare writes; relational talk tree; brief extract only when pinned or stale-refresh; import clustering with confirm; separate Overlay talk; server may refuse a requested model and say so; Gemini text import when a file exists; strike keeps audit.

---

## 13. Phased build

Each phase is shippable. Later phases assume earlier ones.

### Phase A — Talk tree

F-01, F-03, F-04, F-05, F-06, F-26. Migration of linear transcripts. Chat shows the active path. Timeline events.

**Done when:** a person can fork, revise a prompt, archive a path, and return, with cards still linked to messages.

### Phase B — Talk map and navigation

F-02, F-24. Search includes transcript hits.

**Done when:** the shape of a session is visible and clickable.

### Phase C — Model control and inspectability

F-08, F-09, F-12. Per-turn model and effort within plan limits. Turn inspector.

**Done when:** switching models mid-path is recorded and inputs are visible.

### Phase D — Compare and research moves

F-10, F-11, F-25. Compare, search citations, challenge-this fork.

**Done when:** the five-move research loop in §8.1 can be done without leaving Ideate.

### Phase E — Prompt Builder and documents

F-07, F-13. Builder, path export, merge-to-document. Graph reports unchanged.

**Done when:** a session can start from a built prompt and end as markdown plus a graph report.

### Phase F — Brief, capture, annotation

F-14, F-15, F-16. Workspace brief, highlight capture, transcript curation.

**Done when:** durable knowledge is readable on Brief, and Chat can be curated without losing wording.

### Phase G — Operate, tools, skills, watches

F-17, F-18, F-21, F-22. Operations chat, tool parity, skills, watches.

**Done when:** the model can archive a path, refresh the brief, and queue a review the user can apply.

### Phase H — Import and export

F-19, F-23. Vendor import with Review. Workspace and account zip.

**Done when:** a ChatGPT export can become a workspace with cards, and the person can download everything back.

### Phase I — Later harness

F-20 watches on URLs, F-27 clusters, F-28 sharing / email / calendar / MCP.

**Done when:** a Pro or consulting pilot needs them. Not required for the superset of thinking features.

---

## 14. Success

Ideate is a superset when all of the following are true:

1. A KnowTree user can branch, map, compare models, search with citations, archive, and export a path, and still land on typed cards with versions.
2. A Galileo user can keep a living brief, capture highlights, curate a transcript, import old chats, and ask the model to operate the workspace, and still pass the Evaluation gate before Theory.
3. An Ideate user keeps Graph as the page, personas, overlays, provenance, local models, and credits.
4. The model still receives a projection. Forks and briefs make that projection more accurate, not larger without bound.
5. Working briefs match the shipped behavior in the same change that implements it.

---

## 15. Source list

- https://knowtree.chat/
- https://knowtree.chat/what-is-a-conversation-graph
- https://knowtree.chat/blog
- https://knowtree.chat/blog/every-feature-serves-the-tree
- https://knowtree.chat/blog/chatgpt-branching-vs-conversation-graphs
- https://knowtree.chat/blog/how-to-organize-ai-conversations
- https://knowtree.chat/blog/how-to-do-research-with-ai
- https://knowtree.chat/blog/compare-ai-models-side-by-side
- https://knowtree.chat/blog/export-ai-research-markdown-documents
- https://knowtree.chat/blog/rabbitholes-ai-vs-knowtree
- https://knowtree.chat/privacy
- https://galileochat.com/
- https://galileochat.com/why-galileo
- https://galileochat.com/tech-details
- https://afrilatest.com/galileo-ai-chat-app/
- Ideate `Docs/` and the running workspace shell, 21 December 2026
