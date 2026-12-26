import { HttpClient } from '@angular/common/http';
import { Inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { IDEATE_API_CONFIG } from './provide-ideate-api-client';
import { ApiConfig } from './api-config';
import {
  DocumentFolder,
  DocumentItem,
  GraphProblem,
  GraphSnapshot,
  IdeaObject,
  JobRecord,
  ObjectVersion,
  SimilarObject,
  TimelineEvent,
  TranscriptMessage,
  TalkRoot,
  TranscriptCitation,
  TranscriptAnnotation,
  WorkspaceBrief,
  WorkspaceSkill,
  WorkspaceWatch,
  WorkspaceCluster,
  CompareStart,
  TurnResult,
  Attachment,
  UsageRollup,
  Workspace,
  WorkspaceBranch,
  WorkspaceReportBundle,
  WorkspaceSummary,
} from './models';

@Injectable({ providedIn: 'root' })
export class IdeateApi {
  constructor(
    private readonly http: HttpClient,
    @Inject(IDEATE_API_CONFIG) private readonly config: ApiConfig,
  ) {}

  private url(path: string): string {
    return `${this.config.baseUrl}${path}`;
  }

  me() {
    return this.http.get<{ accountId: string; email: string; displayName: string }>(this.url('/me'));
  }

  credits() {
    return this.http.get<{ accountId: string; plan: string; balance: number }>(this.url('/me/credits'));
  }

  listWorkspaces(): Observable<Workspace[]> {
    return this.http.get<Workspace[]>(this.url('/workspaces'));
  }

  dashboard(): Observable<WorkspaceSummary[]> {
    return this.http.get<WorkspaceSummary[]>(this.url('/me/workspaces'));
  }

  createWorkspace(name: string, persona: string): Observable<Workspace> {
    return this.http.post<Workspace>(this.url('/workspaces'), { name, persona });
  }

  updateWorkspace(id: string, body: { persona: string }): Observable<Workspace> {
    return this.http.patch<Workspace>(this.url(`/workspaces/${id}`), body);
  }

  cloneWorkspace(id: string, body: { name?: string; persona: string }): Observable<Workspace> {
    return this.http.post<Workspace>(this.url(`/workspaces/${id}/clone`), body);
  }

  pinProblem(id: string, objectId: string): Observable<Workspace> {
    return this.http.post<Workspace>(this.url(`/workspaces/${id}/pin`), { objectId });
  }

  clearPin(id: string): Observable<Workspace> {
    return this.http.delete<Workspace>(this.url(`/workspaces/${id}/pin`));
  }

  deleteWorkspace(id: string) {
    return this.http.delete(this.url(`/workspaces/${id}`));
  }

  getWorkspace(id: string) {
    return this.http.get<{ workspace: Workspace; branches: WorkspaceBranch[] }>(
      this.url(`/workspaces/${id}`),
    );
  }

  createBranch(workspaceId: string, name: string, parentBranchId?: string) {
    return this.http.post<WorkspaceBranch>(this.url(`/workspaces/${workspaceId}/branches`), { name, parentBranchId });
  }

  deleteBranch(workspaceId: string, branchId: string) {
    return this.http.delete(this.url(`/workspaces/${workspaceId}/branches/${branchId}`));
  }

  graph(workspaceId: string, branchId?: string): Observable<GraphSnapshot> {
    const q = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
    return this.http.get<GraphSnapshot>(this.url(`/workspaces/${workspaceId}/graph${q}`));
  }

  createObject(workspaceId: string, body: Partial<IdeaObject> & { type: string; title: string }) {
    return this.http.post<IdeaObject>(this.url(`/workspaces/${workspaceId}/objects`), body);
  }

  getObject(workspaceId: string, objectId: string) {
    return this.http.get<IdeaObject>(this.url(`/workspaces/${workspaceId}/objects/${objectId}`));
  }

  updateObject(workspaceId: string, objectId: string, body: Record<string, unknown>) {
    return this.http.patch<IdeaObject>(this.url(`/workspaces/${workspaceId}/objects/${objectId}`), body);
  }

  deleteObject(workspaceId: string, objectId: string) {
    return this.http.delete(this.url(`/workspaces/${workspaceId}/objects/${objectId}`));
  }

  newNode(workspaceId: string, objectId: string, body: {
    type: string;
    title: string;
    tags?: string[];
    objectCategory?: string;
    summary?: string;
    details?: Record<string, unknown>;
  }) {
    return this.http.post<IdeaObject>(this.url(`/workspaces/${workspaceId}/objects/${objectId}/nodes`), body);
  }

  newBranch(workspaceId: string, objectId: string, name: string) {
    return this.http.post<{ branchId: string }>(
      this.url(`/workspaces/${workspaceId}/objects/${objectId}/branches`),
      { name },
    );
  }

  createEdge(workspaceId: string, body: {
    type: string;
    fromObjectId: string;
    toObjectId: string;
    why?: string;
    sourceWorkspaceId?: string;
    sourceObjectId?: string;
  }) {
    return this.http.post(this.url(`/workspaces/${workspaceId}/edges`), body);
  }

  objectVersions(workspaceId: string, objectId: string) {
    return this.http.get<ObjectVersion[]>(this.url(`/workspaces/${workspaceId}/objects/${objectId}/versions`));
  }

  recompute(workspaceId: string, objectId: string) {
    return this.http.post<IdeaObject>(this.url(`/workspaces/${workspaceId}/objects/${objectId}/recompute`), {});
  }

  convertToObservation(workspaceId: string, objectId: string) {
    return this.http.post<IdeaObject>(this.url(`/workspaces/${workspaceId}/objects/${objectId}/convert-to-observation`), {});
  }

  abandon(workspaceId: string, objectId: string, body?: { why?: string; becauseObjectId?: string }) {
    return this.http.post<IdeaObject>(this.url(`/workspaces/${workspaceId}/objects/${objectId}/abandon`), body ?? {});
  }

  resurrect(workspaceId: string, objectId: string) {
    return this.http.post<IdeaObject>(this.url(`/workspaces/${workspaceId}/objects/${objectId}/resurrect`), {});
  }

  setPosture(workspaceId: string, objectId: string, posture: string) {
    return this.http.post<IdeaObject>(this.url(`/workspaces/${workspaceId}/objects/${objectId}/posture`), { posture });
  }

  startEvaluation(workspaceId: string, objectId: string) {
    return this.http.post<IdeaObject>(this.url(`/workspaces/${workspaceId}/objects/${objectId}/start-evaluation`), {});
  }

  acceptEvaluation(workspaceId: string, objectId: string, title?: string) {
    return this.http.post<IdeaObject>(this.url(`/workspaces/${workspaceId}/objects/${objectId}/accept-evaluation`), { title });
  }

  rejectEvaluation(workspaceId: string, objectId: string) {
    return this.http.post<IdeaObject>(this.url(`/workspaces/${workspaceId}/objects/${objectId}/reject-evaluation`), {});
  }

  addComponent(workspaceId: string, objectId: string, title?: string) {
    return this.http.post<IdeaObject>(this.url(`/workspaces/${workspaceId}/objects/${objectId}/components`), { title });
  }

  similar(workspaceId: string, q?: string) {
    const qs = q ? `?q=${encodeURIComponent(q)}` : '';
    return this.http.get<SimilarObject[]>(this.url(`/me/workspaces/${workspaceId}/similar${qs}`));
  }

  reuse(workspaceId: string, body: { localObjectId: string; sourceWorkspaceId: string; sourceObjectId: string }) {
    return this.http.post(this.url(`/workspaces/${workspaceId}/reuse`), body);
  }

  transcript(workspaceId: string, branchId?: string, talkRootId?: string, tipId?: string): Observable<TranscriptMessage[]> {
    const params = new URLSearchParams();
    if (branchId) params.set('branchId', branchId);
    if (talkRootId) params.set('talkRootId', talkRootId);
    if (tipId) params.set('tipId', tipId);
    const q = params.toString();
    return this.http.get<TranscriptMessage[]>(this.url(`/workspaces/${workspaceId}/transcript${q ? '?' + q : ''}`));
  }

  talkRoots(workspaceId: string, branchId?: string) {
    const q = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
    return this.http.get<TalkRoot[]>(this.url(`/workspaces/${workspaceId}/talk/roots${q}`));
  }

  createTalkRoot(workspaceId: string, body: { branchId?: string; title?: string; kind?: string }) {
    return this.http.post<TalkRoot>(this.url(`/workspaces/${workspaceId}/talk/roots`), body);
  }

  talkTree(workspaceId: string, branchId?: string, talkRootId?: string, includeArchived = false) {
    const params = new URLSearchParams();
    if (branchId) params.set('branchId', branchId);
    if (talkRootId) params.set('talkRootId', talkRootId);
    if (includeArchived) params.set('includeArchived', 'true');
    const q = params.toString();
    return this.http.get<TranscriptMessage[]>(this.url(`/workspaces/${workspaceId}/talk/tree${q ? '?' + q : ''}`));
  }

  setTalkTip(workspaceId: string, talkRootId: string, tipId: string) {
    return this.http.post(this.url(`/workspaces/${workspaceId}/talk/tip`), { talkRootId, tipId });
  }

  branchTalk(workspaceId: string, parentMessageId: string) {
    return this.http.post<TalkRoot>(this.url(`/workspaces/${workspaceId}/talk/branch`), { parentMessageId });
  }

  reviseTalk(workspaceId: string, messageId: string, content: string) {
    return this.http.post<TranscriptMessage>(this.url(`/workspaces/${workspaceId}/talk/revise`), { messageId, content });
  }

  archiveTalk(workspaceId: string, messageId: string) {
    return this.http.post(this.url(`/workspaces/${workspaceId}/talk/archive`), { messageId });
  }

  restoreTalk(workspaceId: string, messageId: string) {
    return this.http.post(this.url(`/workspaces/${workspaceId}/talk/restore`), { messageId });
  }

  reorderTalk(workspaceId: string, messageId: string, siblingOrder: number) {
    return this.http.patch(this.url(`/workspaces/${workspaceId}/talk/reorder`), { messageId, siblingOrder });
  }

  citations(workspaceId: string, messageId: string) {
    return this.http.get<TranscriptCitation[]>(
      this.url(`/workspaces/${workspaceId}/talk/citations?messageId=${encodeURIComponent(messageId)}`),
    );
  }

  references(workspaceId: string) {
    return this.http.get<TranscriptCitation[]>(this.url(`/workspaces/${workspaceId}/talk/references`));
  }

  compare(workspaceId: string, body: {
    content: string;
    mode?: string;
    branchId?: string;
    talkRootId?: string;
    tipMessageId?: string;
    models: { provider: string; model: string; effort?: string }[];
  }) {
    return this.http.post<CompareStart>(this.url(`/workspaces/${workspaceId}/compare`), body);
  }

  compareGroup(workspaceId: string, groupId: string) {
    return this.http.get<TranscriptMessage[]>(this.url(`/workspaces/${workspaceId}/compare/${groupId}`));
  }

  keepCompare(workspaceId: string, assistantMessageId: string) {
    return this.http.post<{ objectIds: string[] }>(this.url(`/workspaces/${workspaceId}/compare/keep`), { assistantMessageId });
  }

  brief(workspaceId: string, branchId?: string) {
    const q = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
    return this.http.get<WorkspaceBrief | null>(this.url(`/workspaces/${workspaceId}/brief${q}`));
  }

  refreshBrief(workspaceId: string, branchId?: string) {
    const q = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
    return this.http.post<WorkspaceBrief>(this.url(`/workspaces/${workspaceId}/brief/refresh${q}`), {});
  }

  saveBrief(workspaceId: string, body: { branchId?: string; bodyMarkdown: string; overridesJson?: string }) {
    return this.http.put<WorkspaceBrief>(this.url(`/workspaces/${workspaceId}/brief`), body);
  }

  pinBrief(workspaceId: string, pinned: boolean) {
    return this.http.post(this.url(`/workspaces/${workspaceId}/brief/pin`), { pinned });
  }

  annotations(workspaceId: string) {
    return this.http.get<TranscriptAnnotation[]>(this.url(`/workspaces/${workspaceId}/annotations`));
  }

  annotate(workspaceId: string, body: { messageId: string; kind: string; body?: string }) {
    return this.http.post<TranscriptAnnotation>(this.url(`/workspaces/${workspaceId}/annotations`), body);
  }

  capture(workspaceId: string, body: {
    type: string;
    title?: string;
    body: string;
    branchId?: string;
    userMessageId?: string;
    assistantMessageId?: string;
  }) {
    return this.http.post(this.url(`/workspaces/${workspaceId}/capture`), body);
  }

  instructions(workspaceId: string) {
    return this.http.get<{ instructions: string }>(this.url(`/workspaces/${workspaceId}/instructions`));
  }

  saveInstructions(workspaceId: string, instructions: string) {
    return this.http.put<{ instructions: string }>(this.url(`/workspaces/${workspaceId}/instructions`), { instructions });
  }

  skills(workspaceId: string) {
    return this.http.get<WorkspaceSkill[]>(this.url(`/workspaces/${workspaceId}/skills`));
  }

  saveSkill(workspaceId: string, body: { name: string; body: string; enabled?: boolean }) {
    return this.http.post<WorkspaceSkill>(this.url(`/workspaces/${workspaceId}/skills`), body);
  }

  updateSkill(workspaceId: string, skillId: string, body: { name?: string; body?: string; enabled?: boolean }) {
    return this.http.put<WorkspaceSkill>(this.url(`/workspaces/${workspaceId}/skills/${skillId}`), body);
  }

  deleteSkill(workspaceId: string, skillId: string) {
    return this.http.delete(this.url(`/workspaces/${workspaceId}/skills/${skillId}`));
  }

  watches(workspaceId: string) {
    return this.http.get<WorkspaceWatch[]>(this.url(`/workspaces/${workspaceId}/watches`));
  }

  saveWatch(workspaceId: string, body: { kind: string; target?: string; intervalMinutes?: number }) {
    return this.http.post<WorkspaceWatch>(this.url(`/workspaces/${workspaceId}/watches`), body);
  }

  updateWatch(workspaceId: string, watchId: string, enabled: boolean) {
    return this.http.put(this.url(`/workspaces/${workspaceId}/watches/${watchId}`), { enabled });
  }

  deleteWatch(workspaceId: string, watchId: string) {
    return this.http.delete(this.url(`/workspaces/${workspaceId}/watches/${watchId}`));
  }

  runWatches(workspaceId: string) {
    return this.http.post<{ notes: string[] }>(this.url(`/workspaces/${workspaceId}/watches/run`), {});
  }

  proposeImport(source: string, payload: string) {
    return this.http.post<{ importJobId: string; threads: { title: string; messagesJson?: string }[]; workspaceHint: string }>(
      this.url('/import/propose'),
      { source, payload },
    );
  }

  applyImport(workspaceId: string, importJobId: string, branchId?: string, selectedTitles?: string[]) {
    return this.http.post<{ roots: number; workspaceId: string }>(
      this.url(`/workspaces/${workspaceId}/import/apply`),
      { importJobId, branchId, selectedTitles },
    );
  }

  exportPath(workspaceId: string, tipId?: string, branchId?: string) {
    const params = new URLSearchParams();
    if (tipId) params.set('tipId', tipId);
    if (branchId) params.set('branchId', branchId);
    const q = params.toString();
    return this.http.get<{ markdown: string }>(this.url(`/workspaces/${workspaceId}/export/path${q ? '?' + q : ''}`));
  }

  mergePaths(workspaceId: string, tipIds: string[]) {
    return this.http.post<{ markdown: string }>(this.url(`/workspaces/${workspaceId}/export/merge`), { tipIds });
  }

  exportWorkspaceZip(workspaceId: string, branchId?: string) {
    const q = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
    return this.http.get(this.url(`/workspaces/${workspaceId}/export.zip${q}`), { responseType: 'blob' });
  }

  exportAccountZip() {
    return this.http.get(this.url('/me/export.zip'), { responseType: 'blob' });
  }

  clusters() {
    return this.http.get<WorkspaceCluster[]>(this.url('/me/clusters'));
  }

  saveCluster(name: string) {
    return this.http.post<WorkspaceCluster>(this.url('/me/clusters'), { name });
  }

  renameCluster(clusterId: string, name: string) {
    return this.http.put<WorkspaceCluster>(this.url(`/me/clusters/${clusterId}`), { name });
  }

  deleteCluster(clusterId: string) {
    return this.http.delete(this.url(`/me/clusters/${clusterId}`));
  }

  assignCluster(workspaceId: string, clusterId: string) {
    return this.http.post(this.url(`/workspaces/${workspaceId}/cluster`), { clusterId });
  }

  publish(workspaceId: string, kind: string, body: string) {
    return this.http.post<{ id: string; kind: string }>(this.url(`/workspaces/${workspaceId}/publish`), { kind, body });
  }

  mcpRead(workspaceId: string, branchId?: string) {
    const q = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
    return this.http.get<{ brief: string; objects: { id: string; title: string; type: string }[] }>(
      this.url(`/workspaces/${workspaceId}/mcp${q}`),
    );
  }

  dismissProblem(workspaceId: string, problemId: string) {
    return this.http.post(this.url(`/workspaces/${workspaceId}/problems/${problemId}/dismiss`), {});
  }

  confirmArchive(workspaceId: string, problemId: string) {
    return this.http.post(this.url(`/workspaces/${workspaceId}/problems/${problemId}/confirm-archive`), {});
  }

  confirmInstructions(workspaceId: string, problemId: string) {
    return this.http.post(this.url(`/workspaces/${workspaceId}/problems/${problemId}/confirm-instructions`), {});
  }

  accountAiSettings() {
    return this.http.get<{ provider?: string; model?: string; ollamaBaseUrl?: string }>(this.url('/me/ai-settings'));
  }

  saveAccountAiSettings(body: { provider?: string; model?: string; ollamaBaseUrl?: string }) {
    return this.http.put(this.url('/me/ai-settings'), body);
  }

  workspaceAiSettings(workspaceId: string) {
    return this.http.get<Record<string, string>>(this.url(`/workspaces/${workspaceId}/ai-settings`));
  }

  comparePolicy(workspaceId: string) {
    return this.http.get<{ generateAll: boolean }>(this.url(`/workspaces/${workspaceId}/compare-policy`));
  }

  saveComparePolicy(workspaceId: string, generateAll: boolean) {
    return this.http.put<{ generateAll: boolean }>(this.url(`/workspaces/${workspaceId}/compare-policy`), { generateAll });
  }

  saveWorkspaceAiSettings(workspaceId: string, body: Record<string, string>) {
    return this.http.put(this.url(`/workspaces/${workspaceId}/ai-settings`), body);
  }

  turn(
    workspaceId: string,
    body: {
      content: string;
      mode?: string;
      branchId?: string;
      focusObjectIds?: string[];
      attachmentIds?: string[];
      talkRootId?: string;
      parentMessageId?: string;
      tipMessageId?: string;
      editedFromId?: string;
      provider?: string;
      model?: string;
      reasoningEffort?: string;
      search?: boolean;
    },
  ): Observable<TurnResult> {
    return this.http.post<TurnResult>(this.url(`/workspaces/${workspaceId}/turns`), body);
  }

  jobs(workspaceId: string): Observable<JobRecord[]> {
    return this.http.get<JobRecord[]>(this.url(`/workspaces/${workspaceId}/jobs`));
  }

  getJob(workspaceId: string, jobId: string): Observable<JobRecord> {
    return this.http.get<JobRecord>(this.url(`/workspaces/${workspaceId}/jobs/${jobId}`));
  }

  enqueueJob(workspaceId: string, body: { jobClass?: string; mode?: string }) {
    return this.http.post<JobRecord>(this.url(`/workspaces/${workspaceId}/jobs`), body);
  }

  usage(workspaceId: string) {
    return this.http.get<UsageRollup>(this.url(`/workspaces/${workspaceId}/usage`));
  }

  documents(workspaceId: string) {
    return this.http.get<{ folders: DocumentFolder[]; items: DocumentItem[] }>(
      this.url(`/workspaces/${workspaceId}/documents`),
    );
  }

  createFolder(workspaceId: string, name: string, parentId?: string) {
    return this.http.post<DocumentFolder>(this.url(`/workspaces/${workspaceId}/document-folders`), { name, parentId });
  }

  createDocument(workspaceId: string, body: { folderId?: string; name: string; url: string; note?: string }) {
    return this.http.post<DocumentItem>(this.url(`/workspaces/${workspaceId}/documents`), body);
  }

  deleteFolder(workspaceId: string, folderId: string) {
    return this.http.delete(this.url(`/workspaces/${workspaceId}/document-folders/${folderId}`));
  }

  deleteDocument(workspaceId: string, itemId: string) {
    return this.http.delete(this.url(`/workspaces/${workspaceId}/documents/${itemId}`));
  }

  attachDocument(workspaceId: string, itemId: string, objectId?: string) {
    return this.http.post<{ objectId: string }>(
      this.url(`/workspaces/${workspaceId}/documents/${itemId}/attach`),
      { objectId },
    );
  }

  listAttachments(workspaceId: string) {
    return this.http.get<Attachment[]>(this.url(`/workspaces/${workspaceId}/attachments`));
  }

  uploadAttachment(workspaceId: string, file: File, objectId?: string) {
    const form = new FormData();
    form.append('file', file, file.name);
    if (objectId) {
      form.append('objectId', objectId);
    }
    return this.http.post<Attachment>(this.url(`/workspaces/${workspaceId}/attachments`), form);
  }

  deleteAttachment(workspaceId: string, attachmentId: string) {
    return this.http.delete(this.url(`/workspaces/${workspaceId}/attachments/${attachmentId}`));
  }

  linkAttachment(workspaceId: string, attachmentId: string, objectId: string) {
    return this.http.post<Attachment>(
      this.url(`/workspaces/${workspaceId}/attachments/${attachmentId}/link`),
      { objectId },
    );
  }

  attachmentContentUrl(workspaceId: string, attachmentId: string): string {
    return this.url(`/workspaces/${workspaceId}/attachments/${attachmentId}/content`);
  }

  attachmentContent(workspaceId: string, attachmentId: string) {
    return this.http.get(this.url(`/workspaces/${workspaceId}/attachments/${attachmentId}/content`), {
      responseType: 'blob',
    });
  }

  search(workspaceId: string, q: string, opts?: { type?: string; category?: string }) {
    const params = new URLSearchParams();
    if (q) {
      params.set('q', q);
    }
    if (opts?.type) {
      params.set('type', opts.type);
    }
    if (opts?.category) {
      params.set('category', opts.category);
    }
    const qs = params.toString();
    return this.http.get<{ objects: IdeaObject[]; documents: DocumentItem[]; messages?: TranscriptMessage[] }>(
      this.url(`/workspaces/${workspaceId}/search${qs ? '?' + qs : ''}`),
    );
  }

  timeline(workspaceId: string) {
    return this.http.get<TimelineEvent[]>(this.url(`/workspaces/${workspaceId}/timeline`));
  }

  problems(workspaceId: string) {
    return this.http.get<GraphProblem[]>(this.url(`/workspaces/${workspaceId}/problems`));
  }

  getReport(workspaceId: string, branchId?: string) {
    const q = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
    return this.http.get<WorkspaceReportBundle>(this.url(`/workspaces/${workspaceId}/reports${q}`));
  }

  prepareReport(workspaceId: string, branchId?: string) {
    return this.http.post<JobRecord>(this.url(`/workspaces/${workspaceId}/reports/prepare`), { branchId });
  }

  updateReport(workspaceId: string, branchId?: string) {
    return this.http.post<JobRecord>(this.url(`/workspaces/${workspaceId}/reports/update`), { branchId });
  }

  deleteReport(workspaceId: string, reportId: string) {
    return this.http.delete(this.url(`/workspaces/${workspaceId}/reports/${reportId}`));
  }

  exportReport(
    workspaceId: string,
    reportId: string,
    version: number,
    body: { format: 'md' | 'pdf' | 'docx'; diagrams?: string[] },
  ) {
    return this.http.post(
      this.url(`/workspaces/${workspaceId}/reports/${reportId}/versions/${version}/export`),
      body,
      { responseType: 'blob', observe: 'response' },
    );
  }
}
