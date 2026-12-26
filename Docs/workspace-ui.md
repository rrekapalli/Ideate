# Workspace UI concept

The workspace **mimics a VS Code window**: three columns, a collapsible bottom tools strip, editor tabs in the center. Thinking starts in **Chat**. The graph remains the idea store and is one tab away. The right drawer holds project metrics, not the conversation.

Visual chrome follows the **MoneyTree** workstation: `--mt-*` tokens, appearance (color mode, family, accent, type, frosted glass), 3rem header and footer, 48px icon rails, and side drawers. Ideate keeps that density. It does not copy MoneyTree’s trading screens.

## Account home

Home is **continue or start**, not a usage dashboard.

- Continue: recent workspaces and any that need attention.
- Clusters: named folders on Home. Click a folder to filter the table. Assign a workspace to a folder from the table row. Rename or delete a folder from Home. Import chat asks for a persona, lets you confirm each proposed talk, and can split selected talks into separate workspaces.
- All workspaces: a compact table (name, persona, status, objects). Account-level token counts stay on Settings → Usage and in the footer. Inside a workspace, the right **Metrics** drawer shows that project’s tokens, time, questions, and citations.
- Start: a question plus a **required persona**. Nothing is pre-selected. The workspace is named from the question, then Chat runs the first Explore turn. Home can also start with **Prompt Builder**; that turn writes no cards and the built prompt lands unsent in the composer.

Credits and estimated INR stay in the footer strip.

Older sketch (regions only; ignore garbled labels):

![Workspace concept](./assets/workspace-concept.png)

That mockup is **not** the layout. Do not ship node-count heroes, “graph health,” or a floating chat bubble as the shell. The reference is the IDE: explorer | editor + panel | secondary sidebar.

## Shell (VS Code analogue)

```text
┌─ App title bar (fixed)  Workspace · persona · version     🔍 Search (top right) ─┐
│ LEFT DRAWER          │ CENTER                        │ RIGHT DRAWER             │
│ ┌ header (fixed) ──┐ │ Tabs: Chat | Graph | H-017…   │ Metrics rail (collapsed) │
│ │ Objects · «      │ │                               │                          │
│ ├ body (scroll) ───┤ │  CHAT (default) or Graph      │                          │
│ │ ▾ Objects        │ │  transcript + composer        │                          │
│ │ ▾ Documents      │ ├─ Bottom panel (collapsible) ──┤                          │
│ │ ▾ Branches       │ │ Review | Problems             │                          │
│ ├ footer (fixed) ──┤ │                               │                          │
│ │ Settings · + New │ │                               │                          │
│ └──────────────────┘ │                               │                          │
└──────────────────────┴───────────────────────────────┴──────────────────────────┘
```

Left and right are **collapsible drawers** (not undocked windows). Each drawer is a column with a **fixed header**, a **scrolling body**, and a **fixed footer**. Header and footer never scroll away. Collapse leaves a narrow icon rail (or a chevron on the center edge) so the graph can use the width. Drawers do not cover the **app title bar** or the **bottom tools** strip.

| IDE region | Ideate |
| --- | --- |
| Activity bar + explorer | **Left drawer** — Objects (default), Documents, Branches, Reports, Talk trees, References. |
| Editor group | **Center** — **Chat** tab (default, not closable); **Graph** tab (toggle / second page, not closable); Talk, Brief, Compare; object pages; **document tabs**. |
| Panel (Terminal) | **Bottom tools** — Review and Problems. |
| Secondary sidebar | **Right drawer** — **Metrics**, collapsed on project open. Chat is not a drawer. |
| Title bar search | **Global Search**, top right — not a left-nav item. |

The landing page is **Chat**. Graph is a persistent second tab and a Chat | Graph toggle. Chat is the primary navigation target: Objects tree clicks, Search hits, Review/Problems ids, and resume all open Chat and scroll to the turn that produced the card. Graph is used when the user is already on the Graph tab or asks to see the canvas. Chat is persisted in full as a talk tree. Talk, Brief, and Compare are extra center tabs. Agents stay off the top-level nav. Talk branch, revise, and archive write Timeline events. Compare asks for a credit estimate before it starts. Workspace Settings holds AI, instructions, skills, watches, and compare policy. Skills and watches can be enabled, disabled, or deleted. Chat capture uses an existing card type. Note and correction annotations keep the original wording.

## Profile, theming, and polish

Account **Profile** (`/profile`) is the canonical appearance surface: color mode, theme family, accent, font family, font size, and **Frosted glass**. Workspace Settings keeps Appearance as a shortcut. Header Profile is on Home and in a workspace. Appearance stays in `localStorage` (`ideate.appearance.v2`). When `html[data-mt-glass='on']`, glass covers Talk map chrome, Compare columns, Brief, composer, message actions, Profile, import wizard, and the command palette. Graph cards stay opaque enough to scan.

New surfaces use `--mt-*` and `--ideate-*` tokens, empty/loading/error states, 48px icon hits, `--mt-primary` focus rings, and 120–180ms motion that honors `prefers-reduced-motion`. Chat shows distinct bubbles, model chips, citation chips, annotation marks, and Thinking with elapsed time. Talk-map nodes stay quieter than idea cards.

### References (left drawer)

The left rail **References** item sits below **Talk**. The drawer lists every source this workspace has collected from talk: web-search citation chips, markdown or bare URLs in user and assistant messages, YouTube and `youtu.be` videos, DOI papers, and Citation cards. Rows use the same chip language as Chat citations (title chip, outbound link). Each row also shows kind (YouTube, paper, web, search), a short snippet when one exists, and **Open in Chat** to the turn that mentioned it. Duplicate URLs collapse to one row. This is a talk collection for the workspace, not a bibliography manager and not the Documents tree.

On first open, the **Chat** tab and the left **Objects** drawer are open. The right **Metrics** drawer stays collapsed until the user opens it from the right rail. The persona question strip stays collapsed to one line on the Graph tab. Auto-zoom keeps cards readable; Fit still shows the whole graph. Workspace and Home retry a failed API load and show Loading graph or Loading talk until the first snapshot arrives. A failed open stays on the workspace with Retry instead of bouncing Home. Expand lifts the composer into the center of the Chat tab. Talk map hides archived turns until Show archived. Compare columns list proposed cards before Keep.

## Drawers (left and right)

Implement both sides as the same **drawer** primitive (Angular: overlay-free side column, or CDK/Material drawer in `side` mode — not a modal).

| Slot | Behavior |
| --- | --- |
| **Header** | Position sticky / flex-none. Title, collapse control, context (Objects / Documents on the left; Metrics on the right). Never scrolls. |
| **Body** | `overflow-y: auto`. This is the only scrolling region in the drawer. Tree (left); metrics (right). |
| **Footer** | Flex-none, pinned to the **bottom of the drawer**. Actions that must stay visible (Settings, + New thought on Objects). Chat composer lives on the **center Chat tab**, not in a drawer. |

Collapsed: width → icon rail (~48px). Header/footer still exist as icon-only (collapse/expand, Metrics). The center editor grows. Persist open/closed + width per account.

Independent: collapsing left does not close right, and the reverse.

## Left drawer (collapsible tree)

The drawer **body** is an **explorer tree** (VS Code folder view), not a flat icon list of destinations. Roots expand and collapse. The user creates and renames folders where that root allows it (Documents always; Objects may group by type automatically). Chat and Metrics do not live in the left drawer.

**Search is not a row here.**

| Slot | Content |
| --- | --- |
| **Header (fixed)** | Current drawer title (Objects, Documents, …). Collapse «. Optional filter on a tree (local, not Global Search). |
| **Body (scroll)** | The tree below. |
| **Footer (fixed)** | **+ New thought** on Objects. Settings stays on the left icon rail. |

```text
▾ Objects                            ← body only; workspace name is the header
    ▾ Hypothesis
        H-017 Adaptive latency
    ▾ Evidence
        E-43 Lease economics
▾ Documents                          ← this engagement only; user folders
    ▾ Client data
        margins.xlsx  → SharePoint
    ▾ Interviews
        store-visits.docx
▾ Branches
    Mainstream
    Overlay: challenge
```

| Root | Tree of | Click / open |
| --- | --- | --- |
| **Objects** | Cards (auto-grouped by type; optional user folders later). | Single-click: open **Chat** and scroll to the turn that produced the card. Double-click / Enter: [full object page](#full-object-page) tab. |
| **Documents** | User-built folders + items. Items are usually **links** to SharePoint / OneDrive / a DMS (or a stored file). Engagement-scoped. | If the user **may access** it: open a **document tab** in the center. If not: omit from the tree or show locked — never open. |
| **Branches** | Mainstream and overlays. | Switch branch / show overlay. |
| **Talk** | Talk roots and messages on the active idea-graph branch. | Click a message to open that path in Chat. |
| **References** | URLs, papers, and videos collected from talk and web-search citations. Sits below Talk on the left rail. | Open the link. Jump to the Chat turn that mentioned it. |
| **Settings** | Opened from the **footer**, not as a deep tree. | Persona, LLM provider (cloud or Ollama / LM Studio / URL), evidence policy, privacy. |

Workspace switcher is the **drawer header**. **+ New workspace** is the **drawer footer**. After signup: zero workspaces.

Avoid a top-level **AI Agents** item. Modes live on the Chat header or a small center toolbar.

### Documents (engagement collection)

This is the **user-organized file set for this workspace**, not a firm-wide KM product and not a Zotero clone. SharePoint (or peer) stays the system of record for the bytes; Ideate stores **structure + links + access**.

- User creates / renames / moves **folders** and items in this engagement only.
- An item is typically a **URL** (SharePoint, Teams, OneDrive, Google Drive, internal DMS) plus display name, optional note, and ACL. Upload to Ideate’s object store is optional later — still workspace-scoped.
- **Open as a center tab** (like a VS Code file): preview when we can; otherwise metadata + “Open in SharePoint.” Same editor group as Graph and object pages.
- **Access:** tree and tabs respect the user’s rights (SSO / matter ACL). A link the user cannot open does not appear as an unlocked tab. Client A’s tree never lists Client B.
- Connecting to the graph is explicit: **Attach to card** (usually Evidence). Literature on a node stays [attachment, not a second library](./object-model.md#literature-is-attachment-not-a-library). Documents is how the team *finds* engagement files; the graph is how those files *mean* something.

Not a SharePoint replacement. Not the home screen.

## Global Search (header, top right)

Command field in the **app title bar, top right** — the IDE search box, not a left-nav item.

Focus or Enter opens the jump palette (`Ctrl/Cmd+P`). It searches this workspace (and later, permissioned firm memory) in one place:

- Objects (`H-18`, `why Pi Zero`, `200 ANSI lumens`) → open Chat at the producing turn
- Documents (name, folder, link title) → open document tab if allowed
- Optional: transcript hits

Keyboard: `Ctrl/Cmd+P` / `Ctrl/Cmd+Shift+F` as in VS Code is the target. Results never leak items the user cannot access.

## Center: Chat + Graph + editor tabs

The middle column is an **editor group**, not a dashboard.

- Default tab: **Chat** — full transcript, talk-root switcher, and composer. Not closable.
- Second tab: **Graph** — zoomable, pannable [ngDiagram](https://www.ngdiagram.dev/) canvas. Toggle Chat | Graph in the tab bar. Not closable.
- Selecting a card on Graph highlights it with a filled primary background, not only an outline. **Click / Enter** opens a new tab with the [full object page](#full-object-page) (does not destroy Chat or Graph).
- Opening a **Document** tree item opens another tab (preview or source launch), subject to ACL.
- Global Search (header) opens Chat at the producing turn, and/or a document tab. Graph pan is for when the Graph tab is already the task.
- User and AI may edit the graph while Chat is running.

### Chat tab

Chat is a **center page**, not a left or right drawer. User turns sit on the right in a tinted bubble; Ideate turns sit on the left in a quieter bubble. The composer is one panel: a slim mode/provider/model/effort row, the message field, then attach and Send.

```text
┌ Chat · Explore · Terra ─────────────────────────────────┐
│ Talk root ▾   path crumbs   Map  Brief  Capture         │
│                    Can the optical engine fit?     You  │
│ Ideate  Created H-017, C-041…                           │
├ composer ───────────────────────────────────────────────┤
│ [ Mode ▾ ] [provider] [model] [effort]                  │
│ Message…                                                │
│ 📎  Search  Compare  Export  Builder  Expand     Send   │
└─────────────────────────────────────────────────────────┘
```

Sending a turn materializes cards. Each card stores **this user message + this assistant message**. From a card, **Open in Chat** returns to the Chat tab and scrolls to both sides of that turn.

### Graph cards (nodes)

Each node is a **card** with three bands. One Angular component per object type. Relationships are **edges**, not cards.

```text
┌─ HEADER ──────────────────────────────────────────────┐
│ [cat] H-017 · Hypothesis ▾ · v1.2          [+ ▾] [⋯] │
│ Adaptive latency in subthreshold processing           │
├─ BODY ────────────────────────────────────────────────┤
│ Two to four sentences. The claim or gist.             │
├─ FOOTER ──────────────────────────────────────────────┤
│ [estimate] [thermal]   💬 14:02 question + reply      │
└───────────────────────────────────────────────────────┘
```

| Band | Content |
| --- | --- |
| **Header** | Category color/symbol, display id, **type (editable)**, title, version, and a **manual actions** menu. See [Header actions](#header-actions). |
| **Body** | A **short** summary (a few sentences) — stored `summary`. |
| **Footer** | Tag chips. **Chat ref** to the user question + AI reply ([object-model.md](./object-model.md#chat-references)). **Paperclip** to attach files (images, PDF, DOCX, text) to this card. |

Click on the body (or title) → [full object page](#full-object-page). Header controls use `stopPropagation` so they do not open the page. Click an edge → highlight endpoints; no third card.

### Header actions

The header is how the user **overrides the AI** without Chat. Same menu on the compact card and the full-page header.

| Control | Does |
| --- | --- |
| **Type ▾** | Manually set object type (Hypothesis → Concept, Thought → Question, …). Opaque id stays. Display prefix may follow the type (`H-017` → `C-017`). Illegal promotions stay blocked (no Theory before Evaluation). Writes a version; chat refs stay empty on a pure manual edit unless they also typed in Chat. |
| **+ New node** | Mint a **new card** from this one. User picks type + optional title. New opaque id. `derived_from` / a typed edge back to the source. Place it on the canvas near the parent. |
| **+ New branch** | Create a branch **from this card** (required **Mainstream \| Overlay** dropdown). Overlay must name Mainstream as parent. See [object-model.md](./object-model.md#mainstream-vs-overlay-branches). |
| **⋯** | New version, change `object_category`, rename, attach, abandon, delete, Open in Chat, copy id. |

Personas only change which items sit on the visible **+** vs behind **⋯**. They do not hide type change or new node.

Click → [full object page](#full-object-page). Click an edge → highlight the two endpoint cards; no third card.

### Full object page

A complete reading surface (editor tab or route `/workspaces/:id/objects/:id`):

- Header: same identity chrome and **[header actions](#header-actions)** (type, new node, new branch, ⋯).
- **Main:** the **elaborate body** — the full persisted AI idea text (and later user edits). Not a teaser. The body may include one Mermaid fence, rendered on this tab.
- **References:** the **user message** and the **assistant message** for this version (timestamps, excerpts, jump into the Chat rail). Required for AI-generated versions. See [Chat references](./object-model.md#chat-references).
- **Attachments:** files hung on this card (preview / download / remove). Not the Documents tree.
- Provenance: `generated_by`, attachments, edges.

The transcript still holds *what was said*. The object page holds *the idea as materialized*. If the user edited the graph, HEAD may differ from the original model text; show a diff.

Closing the tab returns to Chat (or Graph if that was the previous tab). The card on the canvas still shows only the short summary.

## Bottom panel (collapsible)

Same role as VS Code **Terminal / Problems**: tools that support the graph, not a second home.

| Tab | Purpose |
| --- | --- |
| Review | Gaps, contradictions, publication / exam / decision — list of object ids. Until a BATCH review lands, this lists live `contradicts` edges and current Problems. Click opens Chat at that card. |
| Problems | Contradictions and failed tool writes. Click opens Chat at that card. |

Collapsed: a thin bar (status + last job). Expanded: steals height from the canvas, never the left/right rails unless the window is tiny.

Do not put Chat here. Chat is the **center landing tab**.

## Right drawer (collapsible)

Same drawer primitive as the left: **fixed header**, **scrolling body**, **fixed footer**. Metrics lives on the right rail. Collapse the drawer to an icon rail. Chat is not a right-drawer item. Insights and Inspector stay out of the shell until those surfaces are finished.

Metrics stays on the right rail and starts collapsed when a project opens. The Metrics body is: input tokens, output tokens, total tokens, model calls, estimated cost, last-turn time, total model time, conversation span, question count, replies, citations, cards, and open questions. Recent model calls list when, model, in, and out. This is a compact project strip, not a Home dashboard. Settings → Usage still holds the full ledger.

| Item | Body (scroll) | Footer (fixed) |
| --- | --- | --- |
| **Metrics** | Tokens, time, questions, citations, cards, and recent model calls. | None. |

The Chat composer paperclip uploads files to Ideate’s local workspace store, then the turn sends their ids. Bytes stay on disk; the model receives **capped text extracts** (and images only if the provider is multimodal). Documents in the left tree remain SharePoint-class **URL links**.

Do not use a floating chat button as the primary conversation UI.

## What stays from the old concept

Keep the *product* rules; they attach to this chrome.

- **Global Search** top right (objects, documents, and transcript the user can see). Ctrl+P opens the same palette. Ctrl+Shift+P lists commands.
- Confidence belongs to an **object**. No header “98%.”
- Persona changes language and default Review weight, not the three-pane grid.
- Resume = same workspace + graph + transcript. Closing the browser does not end the investigation. Resume opens Chat.

Home is not a separate dashboard. “Continue the idea” = last Chat tab (or Graph if that was open) + Chat scroll position + last Graph camera + last open object tabs.

| Persona | Graph focus / Chat default |
| --- | --- |
| Student | Concept or misconception; Learn / Challenge |
| Researcher | Live hypothesis or theory version; Research / Review |
| Inventor | Binding constraint or architecture version; Challenge / Create |

Inventory counts belong in the right Metrics drawer or Objects tree — not a Home hero widget.

## First Angular surfaces (when we scaffold)

1. Angular 22 **PWA** three-pane shell: **left and right collapsible drawers** (fixed header + footer, scrolling body), editor tabs, collapsible bottom. Desktop/tablet; not a phone authoring layout.
2. Chat tab (default): timestamped transcript + bottom composer; turns persist; objects appear on the graph.
3. Graph tab: ngDiagram, one card component per type (header / summary body / footer tags), zoom/pan.
4. Click card → object tab with **full AI body**.
5. Header Search (objects + permitted documents).
6. Documents tree + ACL’d document tabs.
7. Bottom Review + Problems; Metrics rail.

No component work until the v0 object list is frozen. Layout is decided: **IDE, not dashboard.**
