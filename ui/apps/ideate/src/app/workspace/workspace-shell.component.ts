import { Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl, SafeUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Observable, Subscription, forkJoin, of, retry, timer } from 'rxjs';
import { MtButtonComponent, MtCheckboxComponent, MtConfirm, MtDialogComponent, MtIconComponent, MtSelectComponent, type MtSelectOption } from '@ideate/ui';
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_MAX_FILES,
  Attachment,
  DocumentFolder,
  DocumentItem,
  GraphProblem,
  GraphSnapshot,
  IdeaObject,
  IdeateApi,
  JobRecord,
  MODES,
  SimilarObject,
  TimelineEvent,
  TranscriptMessage,
  TalkRoot,
  TranscriptAnnotation,
  TranscriptCitation,
  WorkspaceBrief,
  UsageRollup,
  Workspace,
  WorkspaceBranch,
  WorkspaceReport,
  WorkspaceReportVersion,
  lookupLabel,
} from '@ideate/api-client';
import { ShellContextService } from '../core/shell/shell-context.service';
import { DrawerResizeComponent } from '../core/nav/drawer-resize.component';
import { GraphCanvasComponent } from './graph-canvas.component';
import { ObjectPageComponent } from './object-page.component';
import { DocsTreeComponent } from './docs-tree.component';
import { ObjectsTreeComponent } from './objects-tree.component';
import { BranchesTreeComponent } from './branches-tree.component';
import { ReportsTreeComponent } from './reports-tree.component';
import { ReportPageComponent } from './report-page.component';
import { MdViewComponent } from '../shared/md-view.component';
import { AttachmentListComponent } from '../shared/attachment-list.component';
import { ancestorPath } from './chat-context';
import { SettingsPageComponent } from './settings-page.component';
import { TalkMapComponent } from './talk-map.component';
import { TalkTreeComponent } from './talk-tree.component';
import { ReferencesTreeComponent } from './references-tree.component';
import { WorkspaceMetricsComponent } from './workspace-metrics.component';
import { BriefPageComponent } from './brief-page.component';
import { ComparePageComponent } from './compare-page.component';
import { TypeGlyphComponent } from '../shared/type-glyph.component';
import { AttachmentStore } from './attachment.store';
import { reportFileName as formatReportFileName, resolveReportTitle } from './report-display';
import { DiagramCanvasBridge } from '../cards/diagram-canvas-bridge';
import {
  EXPLAIN_FULLER,
  EXPLAIN_SHORTER,
  EXTRACT_CLAIMS,
  ExplorerCardAction,
  InventorCardAction,
  ProductCardAction,
  WALK_IMPLICATIONS,
  composerPlaceholder,
  defaultChatMode,
  hasTag,
  isAnalystPersona,
  isExplorerPersona,
  isInventorPersona,
  isProductResearchPersona,
  isStudentPersona,
  orderedObjectTypes,
  typeDisplayLabel,
} from '../persona/persona-lens';
import { PracticeGap, deriveStudentHome } from '../persona/student-home';
import { StudentHomeComponent } from '../persona/student-home.component';
import { deriveInventorHome } from '../persona/inventor-home';
import { InventorHomeComponent } from '../persona/inventor-home.component';
import { deriveExplorerHome } from '../persona/explorer-home';
import { ExplorerHomeComponent } from '../persona/explorer-home.component';
import { assumptionBreaks, deriveProductHome } from '../persona/product-home';
import { ProductHomeComponent } from '../persona/product-home.component';
import { readResume, readTalkResume, writeResume, writeTalkResume, type TalkMapCamera } from '../persona/workspace-resume';
import { INCLUDE_USER_NOTE_IN_AI_KEY, USER_NOTE_KEY, cardUserNote, includeCardNoteInAi } from '../cards/card-note';

type EditorTab =
  | { kind: 'chat' }
  | { kind: 'graph' }
  | { kind: 'object'; object: IdeaObject }
  | { kind: 'document'; item: DocumentItem }
  | { kind: 'attachment'; attachment: Attachment }
  | { kind: 'report'; reportId: string; version: WorkspaceReportVersion | null }
  | { kind: 'settings' }
  | { kind: 'talk' }
  | { kind: 'brief' }
  | { kind: 'compare' }
  | { kind: 'document-preview'; title: string; markdown: string };

type LeftTab = 'objects' | 'documents' | 'branches' | 'reports' | 'talk' | 'references';
type RightTab = 'metrics';
type BottomTab = 'review' | 'problems';

type InsightRow = {
  id: string;
  kind: string;
  message: string;
  objectId?: string;
  relatedIds: string[];
};

@Component({
  selector: 'ideate-workspace-shell',
  imports: [FormsModule, MtButtonComponent, MtCheckboxComponent, MtDialogComponent, MtIconComponent, MtSelectComponent, GraphCanvasComponent, ObjectPageComponent, ObjectsTreeComponent, DocsTreeComponent, BranchesTreeComponent, ReportsTreeComponent, ReportPageComponent, DrawerResizeComponent, MdViewComponent, SettingsPageComponent, TypeGlyphComponent, AttachmentListComponent, StudentHomeComponent, InventorHomeComponent, ExplorerHomeComponent, ProductHomeComponent, TalkMapComponent, TalkTreeComponent, ReferencesTreeComponent, BriefPageComponent, ComparePageComponent, WorkspaceMetricsComponent],
  templateUrl: './workspace-shell.component.html',
  styleUrl: './workspace-shell.component.scss',
})
export class WorkspaceShellComponent implements OnInit, OnDestroy {
  private readonly api = inject(IdeateApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly confirm = inject(MtConfirm);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly fileObjectUrls = new Map<string, string>();
  readonly filePreview = signal<Record<string, { src: SafeResourceUrl; imageSrc: SafeUrl; kind: 'image' | 'text' | 'pdf' | 'embed'; text: string | null }>>({});
  readonly shell = inject(ShellContextService);
  readonly newNodeOpen = signal(false);
  readonly newNodeParent = signal<IdeaObject | null>(null);
  readonly newNodeType = signal('thought');
  readonly newNodeTitle = signal('');
  readonly noteOpen = signal(false);
  readonly noteTarget = signal<IdeaObject | null>(null);
  readonly noteText = signal('');
  readonly noteIncludeInAi = signal(false);
  readonly cardUserNote = cardUserNote;
  readonly analogyOpen = signal(false);
  readonly analogyFrom = signal<IdeaObject | null>(null);
  analogyTargetId = '';
  readonly reuseOpen = signal(false);
  readonly reuseSource = signal<IdeaObject | null>(null);
  reuseQuery = '';
  readonly reuseHits = signal<SimilarObject[]>([]);
  readonly abandonOpen = signal(false);
  readonly abandonFrom = signal<IdeaObject | null>(null);
  abandonWhy = '';
  readonly productDialog = signal<ProductCardAction | null>(null);
  readonly productFrom = signal<IdeaObject | null>(null);
  productTitle = '';
  productKind = 'interview';
  productRelation = 'supports';
  productIntent = 'interviews';
  productResult = '';
  productDisposition = 'build';
  productChoice = '';
  productReason = '';
  productAlternatives = '';
  productOutcome = '';
  readonly breakHits = signal<{ object: IdeaObject; via: string }[]>([]);
  readonly analogyCandidates = computed(() => {
    const from = this.analogyFrom();
    return this.graph().nodes.filter((n) => n.id !== from?.id);
  });
  readonly attachments = inject(AttachmentStore);
  private readonly canvasBridge = inject(DiagramCanvasBridge);
  private readonly subs = new Subscription();

  @ViewChild('canvas') canvas?: GraphCanvasComponent;
  @ViewChild('chatBody') chatBody?: ElementRef<HTMLElement>;

  workspace = signal<Workspace | null>(null);
  graph = signal<GraphSnapshot>({ nodes: [], edges: [] });
  graphReady = signal(false);
  graphError = signal('');
  talkReady = signal(false);
  loadError = signal('');
  transcript = signal<TranscriptMessage[]>([]);
  documents = signal<DocumentItem[]>([]);
  folders = signal<DocumentFolder[]>([]);
  branches = signal<WorkspaceBranch[]>([]);
  report = signal<WorkspaceReport | null>(null);
  reportVersions = signal<WorkspaceReportVersion[]>([]);
  activeReportVersionId = signal<string | null>(null);
  reportJobStatus = signal<string | null>(null);
  activeBranchId = signal<string | null>(null);
  jobs = signal<JobRecord[]>([]);
  timeline = signal<TimelineEvent[]>([]);
  problems = signal<GraphProblem[]>([]);
  credits = signal(0);
  usageMinor = signal(0);
  usage = signal<UsageRollup | null>(null);
  tabs = signal<EditorTab[]>([{ kind: 'chat' }, { kind: 'graph' }]);
  activeTab = signal(0);
  rightOpen = signal(false);
  rightTab = signal<RightTab>('metrics');
  bottomOpen = signal(false);
  bottomTab = signal<BottomTab>('review');
  inspected = signal<IdeaObject | null>(null);
  chatFrom = signal<IdeaObject | null>(null);
  chatPath = signal<IdeaObject[]>([]);
  highlightedMsg = signal<string | null>(null);
  searchOpen = signal(false);
  searchQuery = '';
  searchObjects = signal<IdeaObject[]>([]);
  searchDocs = signal<DocumentItem[]>([]);
  searchMessages = signal<TranscriptMessage[]>([]);
  talkRoots = signal<TalkRoot[]>([]);
  talkRootId = signal<string | null>(null);
  talkTipId = signal<string | null>(null);
  talkMapCamera = signal<TalkMapCamera | null>(null);
  talkTree = signal<TranscriptMessage[]>([]);
  talkParentId = signal<string | null>(null);
  annotations = signal<TranscriptAnnotation[]>([]);
  citations = signal<Record<string, TranscriptCitation[]>>({});
  references = signal<TranscriptCitation[]>([]);
  referencesReady = signal(false);
  brief = signal<WorkspaceBrief | null>(null);
  briefPinned = signal(false);
  compareColumns = signal<TranscriptMessage[]>([]);
  compareGroupId = signal<string | null>(null);
  commandOpen = signal(false);
  inspectTurn = signal<TranscriptMessage | null>(null);
  thinkStarted = signal<number | null>(null);
  searchOn = false;
  provider = 'ollama';
  modelId = '';
  effort = 'medium';
  compareModelA = 'llama3.2';
  compareModelB = 'gpt-4o-mini';
  captureType = 'thought';
  reviseId: string | null = null;
  reviseDraft = '';
  noteDraft = '';
  composerRows = 2;
  composerExpanded = signal(false);
  commandQuery = '';
  searchType = '';
  searchCategory = '';
  draft = '';
  mode = 'explore';
  modes = MODES;
  readonly types = computed(() => orderedObjectTypes(this.workspace()?.persona));
  readonly modeOptions = computed<MtSelectOption[]>(() =>
    this.modes.map((m) => ({ value: m, label: lookupLabel(m) })),
  );
  readonly typeOptions = computed<MtSelectOption[]>(() =>
    this.types().map((t) => ({ value: t, label: typeDisplayLabel(this.workspace()?.persona, t) })),
  );
  readonly lookupLabel = lookupLabel;
  readonly typeDisplayLabel = typeDisplayLabel;
  readonly composerPlaceholder = composerPlaceholder;
  readonly lastFocusedConceptId = signal<string | null>(null);
  readonly lastFocusedThoughtId = signal<string | null>(null);
  readonly insightRows = computed(() => this.buildInsightRows());
  readonly reviewRows = computed(() => this.buildReviewRows());
  readonly studentHome = computed(() => deriveStudentHome(this.graph(), this.lastFocusedConceptId()));
  readonly inventorHome = computed(() => deriveInventorHome(this.graph()));
  readonly explorerHome = computed(() => deriveExplorerHome(this.graph(), this.lastFocusedThoughtId()));
  readonly productHome = computed(() => deriveProductHome(this.graph(), this.workspace()?.pinnedObjectId));
  readonly acceptFiles = ATTACHMENT_ACCEPT;
  sending = signal(false);
  pendingFiles = signal<File[]>([]);
  workspaceId = '';
  private objectRowTapAt = 0;
  private objectRowTapId = '';
  private pendingChatScrollId: string | null = null;
  private awaitingJobId: string | null = null;
  private awaitingReportJobId: string | null = null;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private reportPollTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit() {
    this.restoreChrome();
    this.workspaceId = this.route.snapshot.paramMap.get('id') ?? '';
    this.restoreTalkResume();
    const objectId = this.route.snapshot.paramMap.get('objectId');
    this.subs.add(this.canvasBridge.studentAction$.subscribe((ev) => this.onStudentAction(ev.object, ev.action)));
    this.subs.add(this.canvasBridge.inventorAction$.subscribe((ev) => this.onInventorAction(ev.object, ev.action)));
    this.subs.add(this.canvasBridge.explorerAction$.subscribe((ev) => this.onExplorerAction(ev.object, ev.action)));
    this.subs.add(this.canvasBridge.productAction$.subscribe((ev) => this.onProductAction(ev.object, ev.action)));
    this.openWorkspace(objectId);
    this.subs.add(this.shell.searchSubmit.subscribe((q) => {
      this.searchQuery = q;
      this.runSearch();
    }));
    this.subs.add(this.shell.settingsClick.subscribe(() => this.toggleSettings()));
  }

  openWorkspace(objectId?: string | null) {
    this.loadError.set('');
    this.graphReady.set(false);
    this.talkReady.set(false);
    this.retryApi(this.api.getWorkspace(this.workspaceId)).subscribe({
      next: (res) => {
        this.workspace.set(res.workspace);
        this.mode = defaultChatMode(res.workspace.persona);
        this.branches.set(res.branches ?? []);
        this.activeBranchId.set(res.workspace.mainstreamBranchId ?? res.branches?.[0]?.id ?? null);
        this.pushShell();
        this.loadComposerDefaults();
        this.reloadAll(() => {
          if (objectId) {
            this.retryApi(this.api.getObject(this.workspaceId, objectId)).subscribe((obj) => this.openObject(obj));
          } else {
            this.restoreResume();
            this.restoreBuilderDraft();
          }
        });
      },
      error: () => this.loadError.set('Could not open this workspace. Retry after the API is reachable.'),
    });
  }

  retryWorkspaceLoad() {
    this.openWorkspace(this.route.snapshot.paramMap.get('objectId'));
  }

  private retryApi<T>(source: Observable<T>) {
    return source.pipe(retry({ count: 3, delay: (_err, retryCount) => timer(350 * retryCount) }));
  }

  explorerOpen(): boolean {
    return this.shell.explorerDrawerOpen();
  }

  explorerTab(): LeftTab {
    const d = this.shell.leftDrawer();
    return d === 'objects' || d === 'documents' || d === 'branches' || d === 'reports' || d === 'talk' || d === 'references' ? d : 'objects';
  }

  ngOnDestroy() {
    this.clearPoll();
    this.clearReportPoll();
    this.subs.unsubscribe();
    this.shell.settingsOpen.set(false);
    this.shell.clearWorkspace();
    this.attachments.clear();
    for (const url of this.fileObjectUrls.values()) {
      URL.revokeObjectURL(url);
    }
    this.fileObjectUrls.clear();
  }

  @HostListener('document:keydown', ['$event'])
  onKey(ev: KeyboardEvent) {
    if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.toLowerCase() === 'p') {
      ev.preventDefault();
      this.commandQuery = '';
      this.commandOpen.set(true);
      return;
    }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'p') {
      ev.preventDefault();
      this.searchOpen.set(true);
      this.runSearch();
      return;
    }
    if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.toLowerCase() === 'b') {
      ev.preventDefault();
      const last = this.visibleChat().at(-1);
      if (last) this.branchFrom(last);
      return;
    }
    if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.toLowerCase() === 'm') {
      ev.preventDefault();
      this.startCompare();
      return;
    }
    if (ev.key === 'Escape' && this.searchOpen()) {
      ev.preventDefault();
      this.searchOpen.set(false);
    }
    if (ev.key === 'Escape' && this.commandOpen()) {
      ev.preventDefault();
      this.commandOpen.set(false);
    }
    if (this.currentTab()?.kind === 'talk' && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'ArrowLeft' || ev.key === 'ArrowRight' || ev.key === 'Enter')) {
      const tree = this.talkTree();
      if (!tree.length) return;
      const current = tree.find((m) => m.id === this.talkTipId()) ?? tree[0];
      let next = current;
      if (ev.key === 'ArrowUp') {
        next = tree.find((m) => m.id === current.parentId) ?? current;
      } else if (ev.key === 'ArrowDown') {
        next = tree.find((m) => m.parentId === current.id) ?? current;
      } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
        const siblings = tree.filter((m) => m.parentId === current.parentId);
        const idx = Math.max(0, siblings.findIndex((m) => m.id === current.id));
        const delta = ev.key === 'ArrowLeft' ? -1 : 1;
        next = siblings[Math.max(0, Math.min(siblings.length - 1, idx + delta))] ?? current;
      }
      ev.preventDefault();
      this.openTalkNode(next);
      if (ev.key === 'Enter') {
        this.openChatCenter();
      }
    }
  }

  reloadAll(after?: () => void) {
    const branchId = this.activeBranchId() ?? undefined;
    this.graphReady.set(false);
    this.graphError.set('');
    this.retryApi(this.api.graph(this.workspaceId, branchId)).subscribe({
      next: (g) => {
        this.graph.set(g);
        this.graphReady.set(true);
        after?.();
      },
      error: () => {
        this.graphError.set('Could not load the graph.');
        this.graphReady.set(true);
        after?.();
      },
    });
    this.refreshTalk();
    this.loadReferences();
    this.retryApi(this.api.getWorkspace(this.workspaceId)).subscribe((res) => {
      this.workspace.set(res.workspace);
      this.branches.set(res.branches ?? []);
      this.pushShell();
    });
    this.api.documents(this.workspaceId).subscribe((d) => {
      this.folders.set(d.folders ?? []);
      this.documents.set(d.items ?? []);
    });
    this.loadReport();
    this.attachments.load(this.workspaceId);
    this.api.jobs(this.workspaceId).subscribe((j) => this.jobs.set(j));
    this.api.timeline(this.workspaceId).subscribe((t) => this.timeline.set(t));
    this.api.problems(this.workspaceId).subscribe((p) => this.problems.set(p.map((x) => ({ ...x, objectIds: x.objectIds ?? [] }))));
    this.api.credits().subscribe((c) => {
      this.credits.set(c.balance);
      this.pushShell();
    });
    this.api.usage(this.workspaceId).subscribe((u) => {
      this.usage.set({
        workspaceId: u.workspaceId ?? this.workspaceId,
        estimatedCostMinorInr: u.estimatedCostMinorInr ?? 0,
        recent: u.recent ?? [],
        inputTokens: u.inputTokens,
        outputTokens: u.outputTokens,
        calls: u.calls,
      });
      this.usageMinor.set(u.estimatedCostMinorInr ?? 0);
      this.pushShell();
    });
  }

  currentTab(): EditorTab | undefined {
    return this.tabs()[this.activeTab()];
  }

  tabKey(tab: EditorTab): string {
    if (tab.kind === 'chat') return 'chat';
    if (tab.kind === 'graph') return 'graph';
    if (tab.kind === 'settings') return 'settings';
    if (tab.kind === 'talk') return 'talk';
    if (tab.kind === 'brief') return 'brief';
    if (tab.kind === 'compare') return 'compare';
    if (tab.kind === 'document-preview') return 'preview-' + tab.title;
    if (tab.kind === 'object') return 'obj-' + tab.object.id;
    if (tab.kind === 'attachment') return 'att-' + tab.attachment.id;
    if (tab.kind === 'report') {
      return tab.version?.id ? 'rpt-' + tab.version.id : 'rpt-pending-' + tab.reportId;
    }
    return 'doc-' + tab.item.id;
  }

  tabLabel(tab: EditorTab): string {
    if (tab.kind === 'chat') return 'Chat';
    if (tab.kind === 'graph') return 'Graph';
    if (tab.kind === 'settings') return 'Settings';
    if (tab.kind === 'talk') return 'Talk';
    if (tab.kind === 'brief') return 'Brief';
    if (tab.kind === 'compare') return 'Compare';
    if (tab.kind === 'document-preview') return tab.title;
    if (tab.kind === 'object') return tab.object.displayId;
    if (tab.kind === 'attachment') return tab.attachment.originalName;
    if (tab.kind === 'report') return this.reportFileName(tab.version);
    return tab.item.name;
  }

  reportFileName(version: WorkspaceReportVersion | null): string {
    const base = formatReportFileName(this.reportHeading(version)).replace(/\.md$/i, '');
    if (version?.version) {
      return `${base}-v${version.version}.md`;
    }
    return `${base}.md`;
  }

  reportHeading(version: WorkspaceReportVersion | null): string {
    return resolveReportTitle({
      versionTitle: version?.title || this.report()?.title,
      body: version?.body,
      workspaceName: this.workspace()?.name,
      questionTitle: this.primaryQuestionTitle(),
    });
  }

  primaryQuestionTitle(): string {
    const questions = this.graph().nodes
      .filter((n) => n.type === 'question' && !!n.title?.trim())
      .sort((a, b) => (a.displayId || '').localeCompare(b.displayId || '', undefined, { numeric: true }));
    return questions[0]?.title?.trim() || '';
  }

  reportGenerating(): boolean {
    const status = this.report()?.status;
    return status === 'preparing' || status === 'updating';
  }

  selectEditorTab(i: number) {
    this.activeTab.set(i);
    this.syncSettingsNav();
    this.persistTalkResume();
  }

  toggleSettings() {
    const tabs = this.tabs();
    const idx = tabs.findIndex((t) => t.kind === 'settings');
    if (idx >= 0 && this.activeTab() === idx) {
      this.closeTab(idx);
      return;
    }
    if (idx >= 0) {
      this.activeTab.set(idx);
      this.syncSettingsNav();
      return;
    }
    this.tabs.set([...tabs, { kind: 'settings' }]);
    this.activeTab.set(this.tabs().length - 1);
    this.syncSettingsNav();
  }

  private loadAttachmentPreview(item: Attachment) {
    this.attachments.content(item.id).subscribe((blob) => {
      const mime = this.mimeFor(item, blob);
      const typed = blob.type === mime ? blob : new Blob([blob], { type: mime });
      const kind = this.previewKind(item, mime);
      const url = URL.createObjectURL(typed);
      const previous = this.fileObjectUrls.get(item.id);
      if (previous) URL.revokeObjectURL(previous);
      this.fileObjectUrls.set(item.id, url);
      const finish = (text: string | null) => {
        this.filePreview.update((map) => ({
          ...map,
          [item.id]: {
            src: this.sanitizer.bypassSecurityTrustResourceUrl(url),
            imageSrc: this.sanitizer.bypassSecurityTrustUrl(url),
            kind,
            text,
          },
        }));
      };
      if (kind === 'text') {
        typed.text().then(finish);
      } else {
        finish(null);
      }
    });
  }

  private previewKind(item: Attachment, mime: string): 'image' | 'text' | 'pdf' | 'embed' {
    if (mime.startsWith('image/')) return 'image';
    if (mime === 'application/pdf' || item.originalName.toLowerCase().endsWith('.pdf')) return 'pdf';
    if (mime.startsWith('text/') || /\.(txt|md|csv)$/i.test(item.originalName)) return 'text';
    return 'embed';
  }

  private mimeFor(item: Attachment, blob: Blob): string {
    const name = item.originalName.toLowerCase();
    if (name.endsWith('.pdf')) return 'application/pdf';
    if (name.endsWith('.png')) return 'image/png';
    if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg';
    if (name.endsWith('.gif')) return 'image/gif';
    if (name.endsWith('.webp')) return 'image/webp';
    if (name.endsWith('.txt')) return 'text/plain';
    if (name.endsWith('.md')) return 'text/markdown';
    if (name.endsWith('.csv')) return 'text/csv';
    if (name.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    if (name.endsWith('.xlsx')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    if (name.endsWith('.pptx')) return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    return item.contentType || blob.type || 'application/octet-stream';
  }

  private dropAttachmentPreview(id: string) {
    const url = this.fileObjectUrls.get(id);
    if (url) URL.revokeObjectURL(url);
    this.fileObjectUrls.delete(id);
    this.filePreview.update((map) => {
      const next = { ...map };
      delete next[id];
      return next;
    });
  }

  private syncSettingsNav() {
    this.shell.settingsOpen.set(this.currentTab()?.kind === 'settings');
  }

  openObject(object: IdeaObject) {
    const tabs = this.tabs();
    const idx = tabs.findIndex((t) => t.kind === 'object' && t.object.id === object.id);
    if (idx >= 0) {
      this.activeTab.set(idx);
      this.syncSettingsNav();
      return;
    }
    this.tabs.set([...tabs, { kind: 'object', object }]);
    this.activeTab.set(this.tabs().length - 1);
    this.syncSettingsNav();
  }

  openAttachmentTab(item: Attachment) {
    const tabs = this.tabs();
    const idx = tabs.findIndex((t) => t.kind === 'attachment' && t.attachment.id === item.id);
    if (idx >= 0) {
      this.activeTab.set(idx);
      this.syncSettingsNav();
      return;
    }
    this.tabs.set([...tabs, { kind: 'attachment', attachment: item }]);
    this.activeTab.set(this.tabs().length - 1);
    this.syncSettingsNav();
    this.loadAttachmentPreview(item);
  }

  openDocument(item: DocumentItem) {
    const tabs = this.tabs();
    const idx = tabs.findIndex((t) => t.kind === 'document' && t.item.id === item.id);
    if (idx >= 0) {
      this.activeTab.set(idx);
      this.syncSettingsNav();
      return;
    }
    this.tabs.set([...tabs, { kind: 'document', item }]);
    this.activeTab.set(this.tabs().length - 1);
    this.syncSettingsNav();
  }

  loadReport(opts?: { open?: boolean }) {
    this.api.getReport(this.workspaceId, this.activeBranchId() ?? undefined).subscribe((bundle) => {
      const report = bundle.report ?? null;
      const versions = bundle.versions ?? [];
      this.report.set(report);
      this.reportVersions.set(versions);
      const latest = versions.length ? versions[versions.length - 1] : null;
      const tabs = this.tabs().map((tab) => {
        if (tab.kind !== 'report' || !report) return tab;
        if (tab.reportId !== report.id && tab.reportId !== 'pending') return tab;
        if (tab.version) {
          const keep = versions.find((v) => v.id === tab.version?.id);
          return keep ? { kind: 'report' as const, reportId: report.id, version: keep } : tab;
        }
        if (latest && report.status === 'ready') {
          return { kind: 'report' as const, reportId: report.id, version: latest };
        }
        return { kind: 'report' as const, reportId: report.id, version: null };
      });
      this.tabs.set(tabs);
      if (latest && !this.activeReportVersionId()) {
        this.activeReportVersionId.set(latest.id);
      }
      if (opts?.open && report) {
        this.openReportTab(report.id, latest);
      }
      if (report?.status === 'ready') {
        this.attachments.load(this.workspaceId);
      }
    });
  }

  prepareReport() {
    this.markReportBusy('preparing');
    this.api.prepareReport(this.workspaceId, this.activeBranchId() ?? undefined).subscribe({
      next: (job) => {
        this.reportJobStatus.set(job.status);
        this.api.jobs(this.workspaceId).subscribe((j) => this.jobs.set(j));
        this.pollReportJob(job.id);
        this.loadReport({ open: true });
      },
    });
  }

  updateReport() {
    this.markReportBusy('updating');
    this.api.updateReport(this.workspaceId, this.activeBranchId() ?? undefined).subscribe({
      next: (job) => {
        this.reportJobStatus.set(job.status);
        this.api.jobs(this.workspaceId).subscribe((j) => this.jobs.set(j));
        this.pollReportJob(job.id);
        this.loadReport({ open: true });
      },
    });
  }

  private markReportBusy(status: 'preparing' | 'updating') {
    this.reportJobStatus.set('queued');
    const current = this.report();
    if (current) {
      this.report.set({ ...current, status, error: null });
      this.openReportTab(current.id, null);
      return;
    }
    this.report.set({
      id: 'pending',
      workspaceId: this.workspaceId,
      branchId: this.activeBranchId() ?? '',
      status,
      currentVersion: 0,
      title: 'Workspace report',
      createdAt: '',
      updatedAt: '',
    });
    this.openReportTab('pending', null);
  }

  openReportFromTree(version: WorkspaceReportVersion | null) {
    const report = this.report();
    if (!report) return;
    this.openReportTab(report.id, version);
  }

  openReportVersion(version: WorkspaceReportVersion) {
    this.openReportTab(version.reportId, version);
  }

  openReportTab(reportId: string, version: WorkspaceReportVersion | null) {
    this.activeReportVersionId.set(version?.id ?? null);
    const tabs = this.tabs();
    const key = version?.id ? 'rpt-' + version.id : 'rpt-pending-' + reportId;
    const idx = tabs.findIndex((t) => this.tabKey(t) === key);
    const next: EditorTab = { kind: 'report', reportId, version };
    if (idx >= 0) {
      const copy = [...tabs];
      copy[idx] = next;
      this.tabs.set(copy);
      this.activeTab.set(idx);
      this.syncSettingsNav();
      return;
    }
    this.tabs.set([...tabs, next]);
    this.activeTab.set(this.tabs().length - 1);
    this.syncSettingsNav();
  }

  private pollReportJob(jobId: string) {
    this.clearReportPoll();
    this.awaitingReportJobId = jobId;
    const started = Date.now();
    const tick = () => {
      if (this.awaitingReportJobId !== jobId) {
        return;
      }
      this.api.getJob(this.workspaceId, jobId).subscribe({
        next: (job) => {
          this.reportJobStatus.set(job.status);
          if (job.status === 'applied' || job.status === 'failed') {
            this.awaitingReportJobId = null;
            this.clearReportPoll();
            this.loadReport({ open: true });
            this.attachments.load(this.workspaceId);
            this.api.jobs(this.workspaceId).subscribe((j) => this.jobs.set(j));
            if (job.status === 'applied') {
              this.reportJobStatus.set(null);
            }
            return;
          }
          if (Date.now() - started > 240000) {
            this.awaitingReportJobId = null;
            this.clearReportPoll();
            this.loadReport({ open: true });
            return;
          }
          this.reportPollTimer = setTimeout(tick, 900);
        },
        error: () => {
          this.reportPollTimer = setTimeout(tick, 1500);
        },
      });
    };
    this.reportPollTimer = setTimeout(tick, 400);
  }

  private clearReportPoll() {
    if (this.reportPollTimer != null) {
      clearTimeout(this.reportPollTimer);
      this.reportPollTimer = null;
    }
  }

  closeTab(i: number) {
    const closing = this.tabs()[i];
    if (closing?.kind === 'chat' || closing?.kind === 'graph') {
      return;
    }
    if (closing?.kind === 'attachment') {
      this.dropAttachmentPreview(closing.attachment.id);
    }
    const next = this.tabs().filter((_, idx) => idx !== i);
    this.tabs.set(next);
    this.activeTab.set(Math.min(this.activeTab(), Math.max(0, next.length - 1)));
    this.syncSettingsNav();
    this.persistTalkResume();
  }

  focusObject(object: IdeaObject) {
    this.openGraphCenter();
    this.setChatContext(object);
    window.setTimeout(() => this.canvas?.focus(object.id), 0);
  }

  onObjectRowActivate(object: IdeaObject) {
    const now = performance.now();
    if (this.objectRowTapId === object.id && now - this.objectRowTapAt < 450) {
      this.objectRowTapAt = 0;
      this.openObject(object);
      return;
    }
    this.objectRowTapId = object.id;
    this.objectRowTapAt = now;
    this.jumpChat(object);
  }

  setChatContext(object: IdeaObject) {
    this.inspected.set(object);
    this.chatFrom.set(object);
    this.chatPath.set(ancestorPath(this.graph(), object));
    if (object.type === 'concept') {
      this.lastFocusedConceptId.set(object.id);
    }
    if (object.type === 'thought') {
      this.lastFocusedThoughtId.set(object.id);
    }
    this.persistResume(object.id, object.sourceUserMessageId ?? object.sourceAssistantMessageId);
  }

  ancestorPathFor(object: IdeaObject): IdeaObject[] {
    return ancestorPath(this.graph(), object);
  }

  changeType(object: IdeaObject, type: string) {
    this.api.updateObject(this.workspaceId, object.id, { type }).subscribe(() => this.reloadAll());
  }

  promptNewNode(object: IdeaObject) {
    this.newNodeParent.set(object);
    this.newNodeType.set(
      isStudentPersona(this.workspace()?.persona)
        ? 'concept'
        : isInventorPersona(this.workspace()?.persona)
          ? 'constraint'
          : 'thought',
    );
    this.newNodeTitle.set('');
    this.newNodeOpen.set(true);
  }

  closeNewNode() {
    this.newNodeOpen.set(false);
    this.newNodeParent.set(null);
  }

  submitNewNode() {
    const parent = this.newNodeParent();
    const type = this.newNodeType().trim();
    const title = this.newNodeTitle().trim();
    if (!parent || !type || !title) {
      return;
    }
    this.closeNewNode();
    this.api.newNode(this.workspaceId, parent.id, { type, title }).subscribe(() => this.reloadAll());
  }

  promptNote(object: IdeaObject) {
    this.noteTarget.set(object);
    this.noteText.set(cardUserNote(object));
    this.noteIncludeInAi.set(includeCardNoteInAi(object));
    this.noteOpen.set(true);
  }

  closeNote() {
    this.noteOpen.set(false);
    this.noteTarget.set(null);
  }

  submitNote() {
    const target = this.noteTarget();
    if (!target) {
      return;
    }
    const text = this.noteText().trim();
    const include = this.noteIncludeInAi();
    this.closeNote();
    this.api
      .updateObject(this.workspaceId, target.id, {
        details: { [USER_NOTE_KEY]: text, [INCLUDE_USER_NOTE_IN_AI_KEY]: include && !!text },
      })
      .subscribe(() => this.reloadAll());
  }

  promptMenu(object: IdeaObject) {
    this.confirm.confirm({
      header: 'Delete card?',
      message: `Delete ${object.displayId} “${(object.title || 'Untitled').trim()}”? This cannot be undone.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      danger: true,
      accept: () => {
        this.api.deleteObject(this.workspaceId, object.id).subscribe(() => {
          const idx = this.tabs().findIndex((t) => t.kind === 'object' && t.object.id === object.id);
          if (idx >= 0) {
            this.closeTab(idx);
          }
          this.reloadAll();
        });
      },
    });
  }

  jumpChat(object: IdeaObject) {
    this.setChatContext(object);
    const userId = object.sourceUserMessageId;
    const asstId = object.sourceAssistantMessageId;
    const msgId = userId ?? asstId ?? null;
    const msg = msgId
      ? (this.talkTree().find((m) => m.id === msgId) ?? this.transcript().find((m) => m.id === msgId) ?? null)
      : null;
    this.pendingChatScrollId = msgId;
    if (msg?.talkRootId && msg.talkRootId !== this.talkRootId()) {
      this.talkRootId.set(msg.talkRootId);
      this.talkTipId.set(msg.id);
      this.refreshTalk();
    }
    this.openChatCenter(false);
    this.persistChrome();
    this.highlightedMsg.set(msgId);
    this.scrollToChatMessage(msgId);
  }

  isChatFocusMsg(id: string): boolean {
    const obj = this.chatFrom();
    return !!obj && (obj.sourceUserMessageId === id || obj.sourceAssistantMessageId === id);
  }

  private scrollToChatMessage(messageId: string | null) {
    if (!messageId) {
      return;
    }
    const tryScroll = (attempt: number) => {
      const el = document.getElementById('msg-' + messageId);
      if (el) {
        el.scrollIntoView({ block: 'center' });
        return;
      }
      if (attempt < 8) {
        window.setTimeout(() => tryScroll(attempt + 1), 60);
      }
    };
    queueMicrotask(() => tryScroll(0));
  }

  clearChatFocus() {
    this.chatFrom.set(null);
    this.chatPath.set([]);
  }

  chatPathLabel(): string {
    const path = this.chatPath();
    if (path.length === 0) {
      return this.chatFrom() ? `${this.chatFrom()!.displayId} · ${this.chatFrom()!.title}` : '';
    }
    return path.map((n) => n.displayId).join(' › ');
  }

  activeBranchName(): string {
    return this.branches().find((b) => b.id === this.activeBranchId())?.name ?? 'Mainstream';
  }

  openById(objectId?: string) {
    this.jumpById(objectId);
  }

  jumpById(objectId?: string) {
    if (!objectId) return;
    const found = this.graph().nodes.find((n) => n.id === objectId || n.displayId === objectId);
    if (found) {
      this.jumpChat(found);
      return;
    }
    this.api.getObject(this.workspaceId, objectId).subscribe({
      next: (obj) => this.jumpChat(obj),
      error: () => undefined,
    });
  }

  displayOf(objectId: string): string {
    return this.graph().nodes.find((n) => n.id === objectId)?.displayId ?? objectId;
  }

  timelineLabel(ev: TimelineEvent): string {
    const payload = this.parsePayload(ev.payload);
    if (ev.eventType === 'object.created') {
      return 'Created';
    }
    if (ev.eventType === 'object.updated' || ev.eventType === 'object.revised') {
      return 'Revised';
    }
    if (ev.eventType === 'edge.created') {
      const rel = typeof payload['type'] === 'string' ? payload['type'] : 'link';
      const to = typeof payload['to'] === 'string' ? this.displayOf(payload['to']) : '';
      return to ? `Linked ${rel} ${to}` : `Linked ${rel}`;
    }
    if (ev.eventType === 'talk_branched') return 'Talk branched';
    if (ev.eventType === 'talk_revised') return 'Talk revised';
    if (ev.eventType === 'talk_archived') return 'Talk archived';
    return ev.eventType.replaceAll('.', ' ');
  }

  private loadCitations(messages: TranscriptMessage[]) {
    for (const m of messages) {
      if (m.role === 'assistant' || m.role === 'user') {
        this.api.citations(this.workspaceId, m.id).subscribe((c) => {
          this.citations.update((cur) => ({ ...cur, [m.id]: c }));
        });
      }
    }
  }

  private loadReferences() {
    this.referencesReady.set(false);
    this.retryApi(this.api.references(this.workspaceId)).subscribe({
      next: (rows) => {
        this.references.set(rows ?? []);
        this.referencesReady.set(true);
      },
      error: () => {
        this.references.set([]);
        this.referencesReady.set(true);
      },
    });
  }

  openReferenceMessage(messageId: string) {
    const msg = this.talkTree().find((m) => m.id === messageId) ?? this.transcript().find((m) => m.id === messageId);
    if (msg) {
      this.openTalkNode(msg);
      return;
    }
    this.openChatCenter();
    this.highlightedMsg.set(messageId);
    this.scrollToChatMessage(messageId);
  }

  private parsePayload(raw: string | undefined): Record<string, unknown> {
    if (!raw) {
      return {};
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }

  private buildInsightRows(): InsightRow[] {
    const rows = this.buildReviewRows();
    if (rows.length) {
      return rows;
    }
    for (const ev of this.timeline()) {
      if (ev.eventType !== 'edge.created') {
        continue;
      }
      const payload = this.parsePayload(ev.payload);
      const to = typeof payload['to'] === 'string' ? payload['to'] : undefined;
      rows.push({
        id: ev.id,
        kind: 'New link',
        message: this.timelineLabel(ev),
        objectId: ev.objectId,
        relatedIds: [ev.objectId, to].filter((id): id is string => !!id),
      });
      if (rows.length >= 8) {
        break;
      }
    }
    return rows;
  }

  private buildReviewRows(): InsightRow[] {
    const rows: InsightRow[] = [];
    for (const p of this.problems()) {
      rows.push({
        id: 'problem-' + p.id,
        kind: p.kind,
        message: p.message,
        objectId: p.objectIds[0],
        relatedIds: p.objectIds,
      });
    }
    const nodes = new Map(this.graph().nodes.map((n) => [n.id, n]));
    for (const edge of this.graph().edges) {
      if (edge.type !== 'contradicts') {
        continue;
      }
      const from = nodes.get(edge.fromObjectId);
      const to = nodes.get(edge.toObjectId);
      const left = from ? `${from.displayId} ${from.title}` : edge.fromObjectId;
      const right = to ? `${to.displayId} ${to.title}` : edge.toObjectId;
      rows.push({
        id: edge.id,
        kind: 'Contradiction',
        message: edge.why ? `${left} vs ${right} — ${edge.why}` : `${left} vs ${right}`,
        objectId: edge.fromObjectId,
        relatedIds: [edge.fromObjectId, edge.toObjectId],
      });
    }
    return rows;
  }

  message(id?: string): TranscriptMessage | null {
    if (!id) return null;
    return this.transcript().find((m) => m.id === id) ?? null;
  }

  visibleChat(): TranscriptMessage[] {
    return this.transcript().filter((m) => !this.isPlaceholderAssistant(m));
  }

  waitingForReply(): boolean {
    return this.sending() || this.awaitingJobId != null;
  }

  chatText(m: TranscriptMessage): string {
    const text = (m.content ?? '').trim();
    if (m.role === 'assistant') {
      return this.cleanAssistantChat(text);
    }
    return text;
  }

  private isPlaceholderAssistant(m: TranscriptMessage): boolean {
    if (m.id.startsWith('local-ai-')) {
      return true;
    }
    if (m.role !== 'assistant') {
      return false;
    }
    const text = (m.content ?? '').trim();
    return /I\/O error|Read timed out|Connection refused|model was unreachable|UnknownHostException|didn’t respond just now|didn't respond just now|try sending again|something went wrong finishing/i.test(text);
  }

  private cleanAssistantChat(text: string): string {
    const withoutJson = text.replace(/```(?:json)?[\s\S]*?```/g, ' ')
        .replace(/\{[\s\S]*"tools"[\s\S]*\}/g, ' ')
        .replace(/^\s*(Create (Node|Edge)|create_node|create_edge).*$/gim, ' ');
    const kept = withoutJson
        .split('\n')
        .filter((s) => !/the graph includes|the graph has|necessary edges|properly linked|edges connect|updated the (workspace )?graph|displayId|create_node|typed cards/i.test(s));
    const out = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (out.length >= 12) {
      return out;
    }
    return 'Let’s stay with the question itself — ask it again in your own words if this reply looked empty.';
  }

  chatWhen(raw?: string): string {
    if (!raw) return '';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  newThought() {
    this.api.createObject(this.workspaceId, { type: 'thought', title: 'New thought', summary: '' }).subscribe(() => this.reloadAll());
  }

  openBranch(branch: WorkspaceBranch) {
    this.activeBranchId.set(branch.id);
    this.openGraphCenter();
    this.activeReportVersionId.set(null);
    this.reloadAll();
  }

  onReportDeleted() {
    this.report.set(null);
    this.reportVersions.set([]);
    this.activeReportVersionId.set(null);
    this.reportJobStatus.set(null);
    const next = this.tabs().filter((t) => t.kind !== 'report');
    this.tabs.set(next);
    this.activeTab.set(Math.min(this.activeTab(), Math.max(0, next.length - 1)));
    this.syncSettingsNav();
  }

  send() {
    const content = this.draft.trim();
    const files = this.pendingFiles();
    if ((!content && files.length === 0) || this.sending()) {
      return;
    }
    const path = this.chatFrom() ? this.chatPath() : [];
    const leaf = this.chatFrom();
    const focus = path.length ? [...path] : leaf ? [leaf] : [];
    if (leaf && focus.length && focus[focus.length - 1]?.id !== leaf.id) {
      focus.push(leaf);
    }
    const now = new Date().toISOString();
    const localUser: TranscriptMessage = {
      id: 'local-user-' + now,
      workspaceId: this.workspaceId,
      branchId: this.activeBranchId() ?? '',
      role: 'user',
      content,
      mode: this.mode,
      createdAt: now,
    };
    this.transcript.set([...this.transcript(), localUser]);
    this.awaitingJobId = 'pending';
    this.draft = '';
    this.pendingFiles.set([]);
    this.sending.set(true);
    this.thinkStarted.set(Date.now());
    this.scrollChat();
    const uploads$ = files.length
      ? forkJoin(files.map((file) => this.attachments.upload(file)))
      : of([] as Attachment[]);
    uploads$.subscribe({
      next: (uploaded) => {
        this.api.turn(this.workspaceId, {
          content,
          mode: this.mode,
          branchId: this.activeBranchId() ?? undefined,
          focusObjectIds: focus.map((n) => n.id),
          attachmentIds: uploaded.map((a) => a.id),
          talkRootId: this.talkRootId() ?? undefined,
          parentMessageId: this.talkParentId() ?? undefined,
          tipMessageId: this.talkTipId() ?? undefined,
          provider: this.provider || undefined,
          model: this.modelId || undefined,
          reasoningEffort: this.effort || undefined,
          search: this.searchOn,
        }).subscribe({
          next: (res) => {
            this.sending.set(false);
            if (res.userMessageId) {
              this.transcript.set(this.transcript().map((m) => (
                m.id === localUser.id ? { ...m, id: res.userMessageId! } : m
              )));
              const focusId = this.chatFrom()?.id;
              if (focusId) {
                this.persistResume(focusId, res.userMessageId);
              }
            }
            this.attachments.load(this.workspaceId);
            if (res.jobId) {
              this.awaitingJobId = res.jobId;
              this.pollJob(res.jobId);
            } else {
              this.awaitingJobId = null;
              this.refreshChat();
            }
          },
          error: () => {
            this.sending.set(false);
            this.awaitingJobId = null;
            this.transcript.set(this.transcript().filter((m) => m.id !== localUser.id));
            this.draft = content;
            this.pendingFiles.set(files);
            uploaded.forEach((a) => this.attachments.remove(a.id).subscribe());
          },
        });
      },
      error: () => {
        this.sending.set(false);
        this.awaitingJobId = null;
        this.transcript.set(this.transcript().filter((m) => m.id !== localUser.id));
        this.draft = content;
        this.pendingFiles.set(files);
      },
    });
  }

  pickChatFiles(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const picked = Array.from(input.files ?? []);
    input.value = '';
    const next = [...this.pendingFiles()];
    for (const file of picked) {
      if (file.size > ATTACHMENT_MAX_BYTES) {
        continue;
      }
      if (next.length >= ATTACHMENT_MAX_FILES) {
        break;
      }
      next.push(file);
    }
    this.pendingFiles.set(next);
  }

  removePending(index: number) {
    this.pendingFiles.set(this.pendingFiles().filter((_, i) => i !== index));
  }

  messageAttachments(messageId: string): Attachment[] {
    return this.attachments.forMessage(messageId);
  }

  inspectorAttachments(): Attachment[] {
    const obj = this.inspected();
    return obj ? this.attachments.forObject(obj.id) : [];
  }

  addInspectorFiles(files: File[]) {
    const obj = this.inspected();
    if (!obj) {
      return;
    }
    for (const file of files) {
      this.attachments.upload(file, obj.id).subscribe();
    }
  }

  removeInspectorFile(item: Attachment) {
    this.attachments.remove(item.id).subscribe();
  }

  canSend(): boolean {
    return !this.sending() && !!(this.draft.trim() || this.pendingFiles().length);
  }

  private pollJob(jobId: string) {
    this.clearPoll();
    const started = Date.now();
    const tick = () => {
      if (this.awaitingJobId !== jobId) {
        return;
      }
      this.api.getJob(this.workspaceId, jobId).subscribe({
        next: (job) => {
          if (job.status === 'applied') {
            this.finishWhenReplied();
            return;
          }
          if (Date.now() - started > 180000) {
            this.awaitingJobId = null;
            this.clearPoll();
            this.refreshChat();
            return;
          }
          if (job.status === 'failed') {
            this.awaitingJobId = null;
            this.clearPoll();
            this.refreshChat();
            return;
          }
          this.pollTimer = setTimeout(tick, 700);
        },
        error: () => {
          this.refreshChat();
          this.pollTimer = setTimeout(tick, 1500);
        },
      });
    };
    this.pollTimer = setTimeout(tick, 400);
  }

  private finishWhenReplied() {
    this.api.transcript(this.workspaceId, this.activeBranchId() ?? undefined, this.talkRootId() ?? undefined, this.talkTipId() ?? undefined).subscribe((t) => {
      this.transcript.set(t);
      if (this.hasUsableReply()) {
        this.awaitingJobId = null;
        this.clearPoll();
        if (this.mode === 'prompt-builder') {
          const reply = t.filter((m) => m.role === 'assistant').at(-1);
          if (reply?.content) {
            this.draft = reply.content;
            this.mode = 'explore';
          }
        }
        this.reloadAll(() => this.scrollChat());
        return;
      }
      this.scrollChat();
      this.pollTimer = setTimeout(() => {
        if (this.awaitingJobId) {
          this.pollJob(this.awaitingJobId);
        }
      }, 800);
    });
  }

  private hasUsableReply(): boolean {
    const msgs = this.visibleChat();
    return msgs.length > 0 && msgs[msgs.length - 1].role === 'assistant';
  }

  private refreshChat() {
    this.refreshTalk();
  }

  private clearPoll() {
    if (this.pollTimer != null) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private scrollChat() {
    queueMicrotask(() => {
      const el = this.chatBody?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
  }

  attach(item: DocumentItem) {
    this.api.attachDocument(this.workspaceId, item.id).subscribe(() => this.reloadAll());
  }

  runSearch() {
    this.searchOpen.set(true);
    const opts: { type?: string; category?: string } = {};
    if (this.searchType) {
      opts.type = this.searchType;
    }
    if (this.searchCategory) {
      opts.category = this.searchCategory;
    }
    this.api.search(this.workspaceId, this.searchQuery, Object.keys(opts).length ? opts : undefined).subscribe((res) => {
      this.searchObjects.set(res.objects);
      this.searchDocs.set(res.documents);
      this.searchMessages.set(res.messages ?? []);
    });
  }

  pickSearchObject(object: IdeaObject) {
    this.searchOpen.set(false);
    this.jumpChat(object);
  }

  runReview() {
    this.api.enqueueJob(this.workspaceId, { jobClass: 'BATCH', mode: 'review' }).subscribe(() => this.reloadAll());
  }

  selectRight(tab: RightTab) {
    if (this.rightOpen() && this.rightTab() === tab) {
      this.rightOpen.set(false);
    } else {
      this.rightTab.set(tab);
      this.rightOpen.set(true);
    }
    this.persistChrome();
  }

  selectBottom(tab: BottomTab) {
    if (this.bottomOpen() && this.bottomTab() === tab) {
      this.bottomOpen.set(false);
      return;
    }
    this.bottomTab.set(tab);
    this.bottomOpen.set(true);
  }

  leftTitle(): string {
    switch (this.explorerTab()) {
      case 'documents':
        return 'Docs';
      case 'branches':
        return 'Branches';
      case 'reports':
        return 'Reports';
      case 'talk':
        return 'Talk';
      case 'references':
        return 'References';
      case 'objects':
        return 'Objects';
      default:
        return 'Objects';
    }
  }

  rightTitle(): string {
    return 'Metrics';
  }

  private pushShell() {
    const ws = this.workspace();
    if (!ws) return;
    const branch = this.branches().find((b) => b.id === this.activeBranchId())?.name ?? 'Mainstream';
    this.shell.bindWorkspace(ws.name, `${ws.persona} · ${branch}`, this.credits(), this.usageMinor(), ws.persona);
  }

  persistChrome() {
    localStorage.setItem('ideate.chrome', JSON.stringify({
      leftDrawer: this.shell.leftDrawer(),
      rightOpen: this.rightOpen(),
      rightTab: this.rightTab(),
      leftWidth: this.shell.leftDrawerWidth(),
      rightWidth: this.shell.rightDrawerWidth(),
    }));
  }

  isStudent(): boolean {
    return isStudentPersona(this.workspace()?.persona);
  }

  isInventor(): boolean {
    return isInventorPersona(this.workspace()?.persona);
  }

  isExplorer(): boolean {
    return isExplorerPersona(this.workspace()?.persona);
  }

  isAnalyst(): boolean {
    return isAnalystPersona(this.workspace()?.persona);
  }

  isProductResearch(): boolean {
    return isProductResearchPersona(this.workspace()?.persona);
  }

  onPracticeGap(gap: PracticeGap) {
    this.mode = 'practice';
    this.jumpChat(gap.object);
    this.persistChrome();
  }

  onStudentAction(
    object: IdeaObject,
    action: 'promote-question' | 'attach-example' | 'accept-example' | 'explain-shorter' | 'explain-fuller',
  ) {
    if (action === 'promote-question') {
      this.api.updateObject(this.workspaceId, object.id, { type: 'question', objectCategory: 'active' })
        .subscribe(() => this.reloadAll());
      return;
    }
    if (action === 'accept-example') {
      this.api.updateObject(this.workspaceId, object.id, { objectCategory: 'supported' })
        .subscribe(() => this.reloadAll());
      return;
    }
    if (action === 'attach-example') {
      this.attachExample(object);
      return;
    }
    this.explainDepth(object, action === 'explain-shorter' ? EXPLAIN_SHORTER : EXPLAIN_FULLER);
  }

  onInventorAction(object: IdeaObject, action: InventorCardAction) {
    const after = () => this.reloadAll();
    if (action === 'relax') {
      this.api.setPosture(this.workspaceId, object.id, 'relaxed').subscribe(after);
      return;
    }
    if (action === 'tighten') {
      this.api.setPosture(this.workspaceId, object.id, 'tightened').subscribe(after);
      return;
    }
    if (action === 'convert-observation') {
      this.api.convertToObservation(this.workspaceId, object.id).subscribe((obs) => {
        this.reloadAll();
        this.openObject(obs);
      });
      return;
    }
    if (action === 'recompute') {
      this.api.recompute(this.workspaceId, object.id).subscribe({
        next: after,
        error: () => {
          this.mode = 'challenge';
          this.setChatContext(object);
          this.draft = 'Recompute this calculation from its current inputs. Update this node only.';
          this.openChatCenter();
          this.send();
        },
      });
      return;
    }
    if (action === 'mark-estimate') {
      const tags = hasTag(object.tags, 'estimate')
        ? (object.tags ?? []).filter((t) => t.toLowerCase() !== 'estimate')
        : [...(object.tags ?? []), 'estimate'];
      this.api.updateObject(this.workspaceId, object.id, { tags }).subscribe(after);
      return;
    }
    if (action === 'start-evaluation') {
      this.api.startEvaluation(this.workspaceId, object.id).subscribe((ev) => {
        this.reloadAll();
        this.openObject(ev);
      });
      return;
    }
    if (action === 'accept-evaluation') {
      this.api.acceptEvaluation(this.workspaceId, object.id).subscribe((theory) => {
        this.reloadAll();
        this.openObject(theory);
      });
      return;
    }
    if (action === 'reject-evaluation') {
      this.api.rejectEvaluation(this.workspaceId, object.id).subscribe(after);
      return;
    }
    if (action === 'abandon') {
      this.api.abandon(this.workspaceId, object.id).subscribe(after);
      return;
    }
    if (action === 'resurrect') {
      this.api.resurrect(this.workspaceId, object.id).subscribe(after);
      return;
    }
    if (action === 'add-component') {
      this.api.addComponent(this.workspaceId, object.id, 'Part').subscribe(after);
      return;
    }
    if (action === 'extract-claims') {
      this.mode = 'challenge';
      this.setChatContext(object);
      this.draft = EXTRACT_CLAIMS;
      this.openChatCenter();
      this.send();
      return;
    }
    this.openObject(object);
  }

  onExplorerAction(object: IdeaObject, action: ExplorerCardAction) {
    const after = () => this.reloadAll();
    if (action === 'promote-concept') {
      this.api.updateObject(this.workspaceId, object.id, { type: 'concept' }).subscribe(after);
      return;
    }
    if (action === 'promote-hypothesis') {
      this.api.updateObject(this.workspaceId, object.id, { type: 'hypothesis' }).subscribe(after);
      return;
    }
    if (action === 'walk-implications') {
      this.mode = 'explore';
      this.setChatContext(object);
      this.draft = WALK_IMPLICATIONS;
      this.openChatCenter();
      this.persistChrome();
      this.send();
      return;
    }
    if (action === 'link-analogy') {
      this.analogyFrom.set(object);
      this.analogyTargetId = '';
      this.analogyOpen.set(true);
      return;
    }
    if (action === 'reuse') {
      this.reuseSource.set(object);
      this.reuseQuery = object.title || '';
      this.reuseHits.set([]);
      this.reuseOpen.set(true);
      this.searchReuse();
      return;
    }
    if (action === 'abandon') {
      this.abandonFrom.set(object);
      this.abandonWhy = '';
      this.abandonOpen.set(true);
      return;
    }
    if (action === 'resurrect') {
      this.api.resurrect(this.workspaceId, object.id).subscribe(after);
    }
  }

  onProductAction(object: IdeaObject, action: ProductCardAction) {
    const after = () => this.reloadAll();
    if (action === 'pin-problem') {
      this.api.pinProblem(this.workspaceId, object.id).subscribe((ws) => {
        this.workspace.set(ws);
        this.reloadAll();
      });
      return;
    }
    if (action === 'assumption-break') {
      this.productFrom.set(object);
      this.breakHits.set(assumptionBreaks(this.graph(), object.id));
      this.productDialog.set('assumption-break');
      return;
    }
    if (action === 'abandon') {
      this.abandonFrom.set(object);
      this.abandonWhy = '';
      this.abandonOpen.set(true);
      return;
    }
    if (action === 'resurrect') {
      this.api.resurrect(this.workspaceId, object.id).subscribe(after);
      return;
    }
    if (action === 'reuse') {
      this.reuseSource.set(object);
      this.reuseQuery = object.title || '';
      this.reuseHits.set([]);
      this.reuseOpen.set(true);
      this.searchReuse();
      return;
    }
    if (action === 'replay') {
      this.openObject(object);
      return;
    }
    this.productFrom.set(object);
    this.productTitle = '';
    this.productKind = 'interview';
    this.productRelation = 'supports';
    this.productIntent = 'interviews';
    this.productResult = '';
    this.productDisposition = 'build';
    this.productChoice = object.title;
    this.productReason = '';
    this.productAlternatives = '';
    this.productOutcome = object.details?.['outcome'] ? String(object.details['outcome']) : '';
    this.productDialog.set(action);
  }

  closeProductDialog() {
    this.productDialog.set(null);
    this.productFrom.set(null);
    this.breakHits.set([]);
  }

  submitProductDialog() {
    const from = this.productFrom();
    const action = this.productDialog();
    if (!from || !action) {
      return;
    }
    const after = () => {
      this.closeProductDialog();
      this.reloadAll();
    };
    if (action === 'add-research-note') {
      const title = this.productTitle.trim() || 'Research note';
      this.api
        .newNode(this.workspaceId, from.id, {
          type: 'evidence',
          title,
          tags: ['heard'],
          details: { kind: this.productKind },
        })
        .subscribe((note) => {
          this.api
            .createEdge(this.workspaceId, {
              type: this.productRelation,
              fromObjectId: note.id,
              toObjectId: from.id,
              why: this.productKind,
            })
            .subscribe({ next: after, error: after });
        });
      return;
    }
    if (action === 'critique-bet') {
      const title = this.productTitle.trim() || 'Critique';
      this.api.newNode(this.workspaceId, from.id, { type: 'critique', title }).subscribe((crit) => {
        this.api
          .createEdge(this.workspaceId, {
            type: 'contradicts',
            fromObjectId: crit.id,
            toObjectId: from.id,
            why: 'critique',
          })
          .subscribe({ next: after, error: after });
      });
      return;
    }
    if (action === 'record-test') {
      const title = this.productTitle.trim() || 'Test';
      this.api
        .newNode(this.workspaceId, from.id, {
          type: 'experiment',
          title,
          details: { intent: this.productIntent },
        })
        .subscribe((test) => {
          this.api
            .createEdge(this.workspaceId, {
              type: 'tested-by',
              fromObjectId: from.id,
              toObjectId: test.id,
              why: this.productIntent,
            })
            .subscribe({ next: after, error: after });
        });
      return;
    }
    if (action === 'record-result') {
      const title = this.productTitle.trim() || 'Result';
      this.api
        .newNode(this.workspaceId, from.id, {
          type: 'observation',
          title,
          details: { result: this.productResult, intent: from.details?.['intent'] },
        })
        .subscribe((obs) => {
          this.api
            .createEdge(this.workspaceId, {
              type: 'produces',
              fromObjectId: from.id,
              toObjectId: obs.id,
              why: 'result',
            })
            .subscribe({
              next: () => {
                const bet = this.graph().nodes.find(
                  (n) =>
                    n.type === 'hypothesis' &&
                    this.graph().edges.some(
                      (e) =>
                        e.type === 'tested-by' &&
                        ((e.fromObjectId === n.id && e.toObjectId === from.id) ||
                          (e.toObjectId === n.id && e.fromObjectId === from.id)),
                    ),
                );
                if (!bet) {
                  after();
                  return;
                }
                this.api
                  .createEdge(this.workspaceId, {
                    type: this.productRelation,
                    fromObjectId: obs.id,
                    toObjectId: bet.id,
                    why: 'test result',
                  })
                  .subscribe({ next: after, error: after });
              },
              error: after,
            });
        });
      return;
    }
    if (action === 'decide') {
      const title = this.productTitle.trim() || this.productChoice.trim() || from.title;
      const tags = this.productDisposition ? ['concluded'] : [];
      this.api
        .newNode(this.workspaceId, from.id, {
          type: 'decision',
          title,
          tags,
          details: {
            disposition: this.productDisposition,
            choice: this.productChoice || title,
            reason: this.productReason,
            alternatives: this.productAlternatives
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          },
        })
        .subscribe((decision) => {
          const finish = () => {
            this.api
              .createEdge(this.workspaceId, {
                type: 'led-to',
                fromObjectId: from.id,
                toObjectId: decision.id,
                why: this.productDisposition,
              })
              .subscribe({ next: after, error: after });
          };
          if (this.productDisposition === 'kill') {
            this.api
              .abandon(this.workspaceId, from.id, { why: this.productReason || 'killed', becauseObjectId: decision.id })
              .subscribe({ next: finish, error: finish });
            return;
          }
          finish();
        });
      return;
    }
    if (action === 'write-outcome') {
      const tags = [...(from.tags ?? [])];
      if (!hasTag(tags, 'concluded')) {
        tags.push('concluded');
      }
      this.api
        .updateObject(this.workspaceId, from.id, {
          tags,
          details: { outcome: this.productOutcome },
          newVersion: true,
        })
        .subscribe(after);
    }
  }

  closeAnalogy() {
    this.analogyOpen.set(false);
    this.analogyFrom.set(null);
    this.analogyTargetId = '';
  }

  submitAnalogy() {
    const from = this.analogyFrom();
    const toId = this.analogyTargetId;
    if (!from || !toId) {
      return;
    }
    this.api.createEdge(this.workspaceId, {
      type: 'mentions',
      fromObjectId: from.id,
      toObjectId: toId,
      why: 'analogy',
    }).subscribe(() => {
      this.closeAnalogy();
      this.reloadAll();
    });
  }

  closeReuse() {
    this.reuseOpen.set(false);
    this.reuseSource.set(null);
    this.reuseHits.set([]);
  }

  searchReuse() {
    this.api.similar(this.workspaceId, this.reuseQuery).subscribe({
      next: (hits) => this.reuseHits.set(hits),
      error: () => this.reuseHits.set([]),
    });
  }

  pickReuse(hit: SimilarObject) {
    this.reuseFrom(hit, this.reuseSource() ?? undefined);
    this.closeReuse();
  }

  closeAbandon() {
    this.abandonOpen.set(false);
    this.abandonFrom.set(null);
    this.abandonWhy = '';
  }

  submitAbandon() {
    const obj = this.abandonFrom();
    const why = this.abandonWhy.trim();
    if (!obj || !why) {
      return;
    }
    this.api.abandon(this.workspaceId, obj.id, { why }).subscribe(() => {
      this.closeAbandon();
      this.reloadAll();
    });
  }

  changePersona(persona: string) {
    this.confirm.confirm({
      header: 'Change persona?',
      message: 'Evidence stays evidence. This does not write a paper.',
      acceptLabel: 'Change persona',
      rejectLabel: 'Cancel',
      accept: () => {
        this.api.updateWorkspace(this.workspaceId, { persona }).subscribe((ws) => {
          this.workspace.set(ws);
          this.mode = defaultChatMode(ws.persona);
          this.pushShell();
          this.reloadAll();
        });
      },
    });
  }

  cloneWorkspace(personaOrRequest: string | { name?: string; persona: string }) {
    const persona = typeof personaOrRequest === 'string' ? personaOrRequest : personaOrRequest.persona;
    if (!persona) {
      return;
    }
    const source = this.workspace();
    const name = typeof personaOrRequest === 'string'
      ? (source?.name ? `${source.name} — ${persona}` : undefined)
      : (personaOrRequest.name?.trim() || undefined);
    this.api.cloneWorkspace(this.workspaceId, { name, persona }).subscribe((ws) => {
      this.shell.workspacesChanged.next();
      this.router.navigate(['/workspaces', ws.id]);
    });
  }

  deleteWorkspace() {
    const label = this.workspace()?.name ?? 'this workspace';
    this.confirm.confirm({
      header: 'Delete workspace?',
      message: `Delete “${label}”? Cards, documents, and history in this workspace will be removed. This cannot be undone.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      danger: true,
      accept: () => {
        this.api.deleteWorkspace(this.workspaceId).subscribe({
          next: () => {
            this.shell.workspacesChanged.next();
            void this.router.navigate(['/']);
          },
        });
      },
    });
  }

  reuseFrom(hit: SimilarObject, local?: IdeaObject) {
    const focus = local ?? this.graph().nodes.find((n) => n.id === this.lastFocusedConceptId()) ?? this.graph().nodes[0];
    if (!focus) {
      return;
    }
    this.api.reuse(this.workspaceId, {
      localObjectId: focus.id,
      sourceWorkspaceId: hit.workspaceId,
      sourceObjectId: hit.id,
    }).subscribe(() => this.reloadAll());
  }

  private attachExample(unknown: IdeaObject) {
    const parent = this.parentConcept(unknown);
    const sourceId = parent?.id ?? unknown.id;
    this.api.newNode(this.workspaceId, sourceId, {
      type: 'evidence',
      title: unknown.title ? `Example: ${unknown.title}` : 'Example',
      tags: ['example'],
      objectCategory: 'speculative',
    }).subscribe((created) => {
      const extraTarget = parent && sourceId === unknown.id ? parent.id
        : parent && sourceId !== unknown.id ? unknown.id
        : null;
      if (extraTarget && extraTarget !== sourceId) {
        this.api.createEdge(this.workspaceId, {
          type: 'derived-from',
          fromObjectId: created.id,
          toObjectId: extraTarget,
          why: 'example',
        }).subscribe({
          next: () => this.reloadAll(),
          error: () => this.reloadAll(),
        });
        return;
      }
      this.reloadAll();
    });
  }

  private parentConcept(node: IdeaObject): IdeaObject | undefined {
    const byId = new Map(this.graph().nodes.map((n) => [n.id, n]));
    for (const id of node.derivedFrom ?? []) {
      const parent = byId.get(id);
      if (parent?.type === 'concept') {
        return parent;
      }
    }
    for (const e of this.graph().edges) {
      const otherId = e.toObjectId === node.id ? e.fromObjectId : e.fromObjectId === node.id ? e.toObjectId : null;
      if (!otherId) {
        continue;
      }
      const other = byId.get(otherId);
      if (other?.type === 'concept') {
        return other;
      }
    }
    return undefined;
  }

  private explainDepth(object: IdeaObject, utterance: string) {
    this.mode = 'explain';
    this.setChatContext(object);
    this.openChatCenter();
    this.persistChrome();
    this.draft = utterance;
    this.send();
  }

  productDialogHeader(): string {
    switch (this.productDialog()) {
      case 'assumption-break':
        return 'What breaks if this is false?';
      case 'add-research-note':
        return 'Add research note';
      case 'critique-bet':
        return 'Critique this bet';
      case 'record-test':
        return 'Record test';
      case 'record-result':
        return 'Record result';
      case 'decide':
        return 'Decide';
      case 'write-outcome':
        return 'Write outcome';
      default:
        return 'Product research';
    }
  }

  setSearchType(type: string) {
    this.searchType = type;
    this.searchCategory = '';
    this.runSearch();
  }

  setSearchFilter(type: string, category: string) {
    this.searchType = type;
    this.searchCategory = category;
    this.runSearch();
  }

  private persistResume(objectId: string, messageId?: string | null) {
    writeResume(localStorage, this.workspaceId, objectId, messageId);
  }

  private restoreResume() {
    const saved = readResume(localStorage, this.workspaceId);
    if (!saved) {
      return;
    }
    const found = this.graph().nodes.find((n) => n.id === saved.objectId);
    if (!found) {
      this.api.getObject(this.workspaceId, saved.objectId).subscribe({
        next: (obj) => this.applyResume(obj, saved.messageId),
        error: () => undefined,
      });
      return;
    }
    this.applyResume(found, saved.messageId);
  }

  private applyResume(object: IdeaObject, messageId?: string | null) {
    this.jumpChat(object);
    if (messageId) {
      this.highlightedMsg.set(messageId);
      this.scrollToChatMessage(messageId);
    }
  }

  private restoreChrome() {
    try {
      const raw = localStorage.getItem('ideate.chrome');
      if (!raw) {
        this.shell.leftDrawer.set('objects');
        this.rightOpen.set(false);
        this.rightTab.set('metrics');
        return;
      }
      const v = JSON.parse(raw);
      const savedLeft = v.leftDrawer ?? (v.leftOpen === true ? v.leftTab : undefined);
      const metricsWasLeft = savedLeft === 'metrics';
      if (metricsWasLeft) {
        this.shell.leftDrawer.set('objects');
      } else if (savedLeft === 'objects' || savedLeft === 'documents' || savedLeft === 'branches' || savedLeft === 'reports' || savedLeft === 'talk' || savedLeft === 'references' || savedLeft === null) {
        this.shell.leftDrawer.set(savedLeft);
      } else {
        this.shell.leftDrawer.set('objects');
      }
      this.rightTab.set('metrics');
      this.rightOpen.set(false);
      if (metricsWasLeft || v.rightOpen === true) {
        this.persistChrome();
      }
    } catch {
      /* ignore */
    }
  }

  refreshTalk() {
    const branchId = this.activeBranchId() ?? undefined;
    this.talkReady.set(false);
    this.retryApi(this.api.talkRoots(this.workspaceId, branchId)).subscribe({
      next: (roots) => {
        this.talkRoots.set(roots);
        const root = roots.find((r) => r.id === this.talkRootId()) ?? roots[0];
        if (root) {
          this.talkRootId.set(root.id);
          if (!this.talkTipId() && root.activeTipId) {
            this.talkTipId.set(root.activeTipId);
          }
        }
        this.retryApi(this.api.transcript(this.workspaceId, branchId, this.talkRootId() ?? undefined, this.talkTipId() ?? undefined))
          .subscribe({
            next: (t) => {
              this.transcript.set(t);
              const tip = t.at(-1)?.id ?? this.talkTipId();
              if (tip) this.talkTipId.set(tip);
              this.persistTalkResume();
              this.loadCitations(t);
              this.loadReferences();
              if (this.pendingChatScrollId) {
                const id = this.pendingChatScrollId;
                this.pendingChatScrollId = null;
                this.highlightedMsg.set(id);
                this.scrollToChatMessage(id);
              } else {
                this.scrollChat();
              }
              this.talkReady.set(true);
            },
            error: () => this.talkReady.set(true),
          });
        this.retryApi(this.api.talkTree(this.workspaceId, branchId, this.talkRootId() ?? undefined, true))
          .subscribe({
            next: (tree) => this.talkTree.set(tree),
            error: () => this.talkTree.set([]),
          });
      },
      error: () => this.talkReady.set(true),
    });
    this.retryApi(this.api.annotations(this.workspaceId)).subscribe((a) => this.annotations.set(a));
    this.retryApi(this.api.brief(this.workspaceId, branchId)).subscribe((b) => {
      this.brief.set(b?.id ? b : null);
      this.briefPinned.set(!!b?.pinned);
    });
  }

  openChatCenter(scrollToEnd = true) {
    const idx = this.tabs().findIndex((t) => t.kind === 'chat');
    if (idx >= 0) {
      this.activeTab.set(idx);
    } else {
      this.tabs.set([{ kind: 'chat' }, ...this.tabs()]);
      this.activeTab.set(0);
    }
    this.syncSettingsNav();
    this.persistTalkResume();
    if (scrollToEnd) {
      this.scrollChat();
    }
  }

  openGraphCenter() {
    const idx = this.tabs().findIndex((t) => t.kind === 'graph');
    if (idx >= 0) {
      this.activeTab.set(idx);
    } else {
      const tabs = this.tabs();
      const chatIdx = tabs.findIndex((t) => t.kind === 'chat');
      const next = [...tabs];
      next.splice(chatIdx >= 0 ? chatIdx + 1 : 0, 0, { kind: 'graph' });
      this.tabs.set(next);
      this.activeTab.set(chatIdx >= 0 ? chatIdx + 1 : 0);
    }
    this.syncSettingsNav();
    this.persistTalkResume();
  }

  toggleChatGraph() {
    if (this.currentTab()?.kind === 'graph') {
      this.openChatCenter();
      return;
    }
    this.openGraphCenter();
  }

  openCenter(kind: 'talk' | 'brief' | 'compare') {
    const tabs = this.tabs();
    const idx = tabs.findIndex((t) => t.kind === kind);
    if (idx >= 0) {
      this.activeTab.set(idx);
      this.persistTalkResume();
      return;
    }
    this.tabs.set([...tabs, { kind }]);
    this.activeTab.set(this.tabs().length - 1);
    this.persistTalkResume();
  }

  onTalkMapCamera(camera: TalkMapCamera) {
    this.talkMapCamera.set(camera);
    this.persistTalkResume();
  }

  private restoreTalkResume() {
    const saved = readTalkResume(localStorage, this.workspaceId);
    if (!saved) {
      return;
    }
    if (saved.talkRootId) {
      this.talkRootId.set(saved.talkRootId);
    }
    if (saved.talkTipId) {
      this.talkTipId.set(saved.talkTipId);
    }
    this.talkMapCamera.set(saved.talkMapCamera);
    const next: EditorTab[] = [{ kind: 'chat' }, { kind: 'graph' }];
    for (const kind of saved.centerKinds) {
      if (!next.some((t) => t.kind === kind)) {
        next.push({ kind });
      }
    }
    if (saved.activeCenter === 'settings') {
      next.push({ kind: 'settings' });
    }
    this.tabs.set(next);
    const idx = next.findIndex((t) => t.kind === saved.activeCenter);
    this.activeTab.set(idx >= 0 ? idx : 0);
  }

  private persistTalkResume() {
    if (!this.workspaceId) {
      return;
    }
    const kinds = this.tabs()
      .map((t) => t.kind)
      .filter((k): k is 'talk' | 'brief' | 'compare' => k === 'talk' || k === 'brief' || k === 'compare');
    const active = this.currentTab()?.kind;
    writeTalkResume(localStorage, this.workspaceId, {
      centerKinds: kinds,
      activeCenter: active === 'graph' || active === 'talk' || active === 'brief' || active === 'compare' || active === 'settings' ? active : 'chat',
      talkRootId: this.talkRootId(),
      talkTipId: this.talkTipId(),
      talkMapCamera: this.talkMapCamera(),
    });
  }

  pickTalkRootById(id: string) {
    const root = this.talkRoots().find((r) => r.id === id);
    if (root) {
      this.pickTalkRoot(root);
    }
  }

  pickTalkRoot(root: TalkRoot) {
    this.talkRootId.set(root.id);
    this.talkTipId.set(root.activeTipId ?? null);
    this.talkParentId.set(null);
    this.persistTalkResume();
    this.refreshTalk();
  }

  startBuilder() {
    this.mode = 'prompt-builder';
    this.api.createTalkRoot(this.workspaceId, {
      branchId: this.activeBranchId() ?? undefined,
      title: 'Prompt Builder',
      kind: 'prompt-builder',
    }).subscribe((root) => this.pickTalkRoot(root));
  }

  private restoreBuilderDraft() {
    const draft = sessionStorage.getItem('ideate.builderDraft');
    if (!draft) return;
    sessionStorage.removeItem('ideate.builderDraft');
    this.mode = 'prompt-builder';
    this.openChatCenter();
    this.api.transcript(this.workspaceId, this.activeBranchId() ?? undefined).subscribe((t) => {
      const reply = [...t].reverse().find((m) => m.role === 'assistant' && m.mode === 'prompt-builder');
      this.draft = reply?.content || draft;
      this.mode = 'explore';
    });
  }

  newTalkRoot() {
    this.api.createTalkRoot(this.workspaceId, {
      branchId: this.activeBranchId() ?? undefined,
      title: 'Talk',
      kind: this.mode === 'prompt-builder' ? 'prompt-builder' : 'explore',
    }).subscribe((root) => this.pickTalkRoot(root));
  }

  openTalkNode(m: TranscriptMessage) {
    this.talkTipId.set(m.id);
    this.talkParentId.set(null);
    this.persistTalkResume();
    if (m.talkRootId) {
      this.api.setTalkTip(this.workspaceId, m.talkRootId, m.id).subscribe();
    }
    this.refreshTalk();
    this.openChatCenter();
    this.highlightedMsg.set(m.id);
    this.scrollToChatMessage(m.id);
    const cards = this.graph().nodes.filter((n) => n.sourceUserMessageId === m.id || n.sourceAssistantMessageId === m.id);
    if (cards[0]) {
      this.setChatContext(cards[0]);
    }
  }

  branchFrom(m: TranscriptMessage) {
    this.talkParentId.set(m.id);
    this.talkTipId.set(m.id);
    this.api.branchTalk(this.workspaceId, m.id).subscribe();
    this.draft = '';
  }

  reviseFrom(m: TranscriptMessage) {
    this.reviseId = m.id;
    this.reviseDraft = m.content;
  }

  saveRevision() {
    if (!this.reviseId || !this.reviseDraft.trim()) return;
    this.api.reviseTalk(this.workspaceId, this.reviseId, this.reviseDraft.trim()).subscribe((saved) => {
      this.reviseId = null;
      this.talkParentId.set(saved.id);
      this.talkTipId.set(saved.id);
      this.refreshTalk();
    });
  }

  reorderTalk(ev: { message: TranscriptMessage; siblingOrder: number }) {
    this.api.reorderTalk(this.workspaceId, ev.message.id, ev.siblingOrder).subscribe(() => this.refreshTalk());
  }

  archiveMsg(m: TranscriptMessage) {
    this.api.archiveTalk(this.workspaceId, m.id).subscribe(() => this.refreshTalk());
  }

  restoreMsg(m: TranscriptMessage) {
    this.api.restoreTalk(this.workspaceId, m.id).subscribe(() => this.refreshTalk());
  }

  challengeMsg(m: TranscriptMessage) {
    this.mode = 'challenge';
    this.branchFrom(m);
    this.draft = 'Challenge this reply: ';
  }

  compareFrom(m: TranscriptMessage) {
    if (m.role === 'user') {
      this.draft = m.content;
    } else {
      const parent = this.transcript().find((row) => row.id === m.parentId);
      this.draft = parent?.content || m.content;
    }
    this.startCompare();
  }

  toggleComposer() {
    const next = !this.composerExpanded();
    this.composerExpanded.set(next);
    this.composerRows = next ? 16 : 2;
  }

  private loadComposerDefaults() {
    this.api.accountAiSettings().subscribe((s) => {
      if (s.provider) this.provider = s.provider;
      if (s.model) this.modelId = s.model;
    });
    try {
      this.effort = localStorage.getItem('ideate.defaultEffort') || this.effort;
    } catch {
      /* ignore */
    }
    this.api.workspaceAiSettings(this.workspaceId).subscribe((s) => {
      if (s['provider']) this.provider = s['provider'];
      if (s['model']) this.modelId = s['model'];
    });
  }

  inspectMsg(m: TranscriptMessage) {
    if (m.searchUsed) {
      this.api.citations(this.workspaceId, m.id).subscribe((c) => {
        this.citations.update((cur) => ({ ...cur, [m.id]: c }));
      });
    }
  }

  copyMsg(m: TranscriptMessage) {
    void navigator.clipboard.writeText(m.content);
  }

  annotateMsg(m: TranscriptMessage, kind: string) {
    const body = kind === 'note' || kind === 'correction' ? this.noteDraft.trim() : '';
    if ((kind === 'note' || kind === 'correction') && !body) {
      this.noteDraft = '';
      return;
    }
    this.api.annotate(this.workspaceId, { messageId: m.id, kind, body }).subscribe(() => {
      this.noteDraft = '';
      this.refreshTalk();
    });
  }

  captureSelection(type = this.captureType) {
    const text = window.getSelection()?.toString().trim();
    if (!text) return;
    this.api.capture(this.workspaceId, { type, body: text, title: text.slice(0, 80) }).subscribe(() => this.reloadAll());
  }

  startCompare() {
    const content = this.draft.trim();
    if (!content) return;
    const models = [this.compareModelA, this.compareModelB].map((s) => s.trim()).filter(Boolean)
      .map((model) => ({ provider: model.includes('gpt') ? 'openai' : 'ollama', model, effort: this.effort }));
    if (models.length < 2) return;
    const estimate = models.length + ' NORMAL turns';
    this.confirm.confirm({
      header: 'Compare models?',
      message: 'Credit estimate: ' + estimate + '. Writes stay held until you Keep a column.',
      acceptLabel: 'Compare',
      rejectLabel: 'Cancel',
      accept: () => this.runCompare(content, models),
    });
  }

  private runCompare(content: string, models: { provider: string; model: string; effort: string }[]) {
    this.api.compare(this.workspaceId, {
      content,
      mode: this.mode,
      branchId: this.activeBranchId() ?? undefined,
      talkRootId: this.talkRootId() ?? undefined,
      tipMessageId: this.talkTipId() ?? undefined,
      models,
    }).subscribe((start) => {
      this.compareGroupId.set(start.compareGroupId);
      this.openCenter('compare');
      this.pollCompare(start.compareGroupId, start.jobIds.length);
    });
  }

  pollCompare(groupId: string, expected: number) {
    const tick = () => {
      this.api.compareGroup(this.workspaceId, groupId).subscribe((rows) => {
        this.compareColumns.set(rows);
        const assistants = rows.filter((r) => r.role === 'assistant');
        if (assistants.length < expected) {
          setTimeout(tick, 800);
        }
      });
    };
    tick();
  }

  keepCompare(m: TranscriptMessage) {
    this.api.keepCompare(this.workspaceId, m.id).subscribe(() => {
      this.talkTipId.set(m.id);
      this.reloadAll();
    });
  }

  refreshBrief() {
    this.api.refreshBrief(this.workspaceId, this.activeBranchId() ?? undefined).subscribe((b) => {
      this.brief.set(b);
      this.briefPinned.set(!!b?.pinned);
    });
  }

  pinBrief(pinned: boolean) {
    this.api.pinBrief(this.workspaceId, pinned).subscribe(() => this.briefPinned.set(pinned));
  }

  exportPath() {
    this.api.exportPath(this.workspaceId, this.talkTipId() ?? undefined, this.activeBranchId() ?? undefined)
      .subscribe((res) => {
        this.tabs.set([...this.tabs(), { kind: 'document-preview', title: 'Talk path', markdown: res.markdown }]);
        this.activeTab.set(this.tabs().length - 1);
      });
  }

  mergeTalk() {
    const tips = this.talkTree().filter((m) => !this.talkTree().some((c) => c.parentId === m.id)).map((m) => m.id);
    this.api.mergePaths(this.workspaceId, tips).subscribe((res) => {
      this.tabs.set([...this.tabs(), { kind: 'document-preview', title: 'Merged paths', markdown: res.markdown }]);
      this.activeTab.set(this.tabs().length - 1);
    });
  }

  dismissProblem(id: string) {
    this.api.dismissProblem(this.workspaceId, id).subscribe(() => this.reloadAll());
  }

  confirmArchive(id: string) {
    this.api.confirmArchive(this.workspaceId, id).subscribe(() => this.reloadAll());
  }

  confirmInstructions(id: string) {
    this.api.confirmInstructions(this.workspaceId, id).subscribe(() => this.reloadAll());
  }

  compareEstimate(): string {
    const n = [this.compareModelA, this.compareModelB].filter((s) => s.trim()).length;
    return n + ' NORMAL turns';
  }

  filteredCommands(): { id: string; label: string }[] {
    const q = this.commandQuery.trim().toLowerCase();
    const all = [
      { id: 'branch', label: 'Branch talk' },
      { id: 'compare', label: 'Compare models' },
      { id: 'brief', label: 'Refresh brief' },
      { id: 'export', label: 'Export path' },
      { id: 'talk', label: 'Open talk map' },
      { id: 'references', label: 'Open references' },
      { id: 'merge', label: 'Merge talk paths' },
    ];
    return q ? all.filter((c) => c.label.toLowerCase().includes(q)) : all;
  }

  runCommand(cmd: string) {
    this.commandOpen.set(false);
    this.commandQuery = '';
    if (cmd === 'branch') {
      const last = this.visibleChat().at(-1);
      if (last) this.branchFrom(last);
    } else if (cmd === 'compare') {
      this.startCompare();
    } else if (cmd === 'brief') {
      this.refreshBrief();
      this.openCenter('brief');
    } else if (cmd === 'export') {
      this.exportPath();
    } else if (cmd === 'talk') {
      this.openCenter('talk');
    } else if (cmd === 'references') {
      this.shell.leftDrawer.set('references');
      this.persistChrome();
    } else if (cmd === 'merge') {
      this.mergeTalk();
    }
  }

  thinkElapsed(): string {
    const start = this.thinkStarted();
    if (!start) return '';
    return Math.max(0, Math.round((Date.now() - start) / 1000)) + 's';
  }

  annotationFor(id: string): TranscriptAnnotation[] {
    return this.annotations().filter((a) => a.messageId === id);
  }

  isStruck(id: string): boolean {
    return this.annotationFor(id).some((a) => a.kind === 'strike');
  }

  isPinned(id: string): boolean {
    return this.annotationFor(id).some((a) => a.kind === 'pin');
  }

  isHighlighted(id: string): boolean {
    return this.annotationFor(id).some((a) => a.kind === 'highlight');
  }

  cardsFor(m: TranscriptMessage): IdeaObject[] {
    return this.graph().nodes.filter((n) => n.sourceUserMessageId === m.id || n.sourceAssistantMessageId === m.id);
  }

  pathIds(): string[] {
    return this.visibleChat().map((m) => m.id);
  }

  pathCrumb(): string {
    const root = this.talkRoots().find((r) => r.id === this.talkRootId());
    return (root?.title ?? 'Talk') + ' · ' + this.visibleChat().length + ' turns';
  }
}
