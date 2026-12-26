import { Component, effect, input, output, signal } from '@angular/core';
import {
  NgDiagramBackgroundComponent,
  NgDiagramComponent,
  NgDiagramEdgeTemplateMap,
  NgDiagramModelService,
  NgDiagramNodeTemplateMap,
  NgDiagramViewportService,
  initializeModel,
  provideNgDiagram,
  type SelectionChangedEvent,
  type ViewportChangedEvent,
} from 'ng-diagram';
import { inject } from '@angular/core';
import { MtButtonComponent } from '@ideate/ui';
import { IdeaObject, TranscriptMessage } from '@ideate/api-client';
import { TalkMapNodeComponent } from './talk-map-node.component';

@Component({
  selector: 'ideate-talk-map',
  imports: [NgDiagramComponent, NgDiagramBackgroundComponent, MtButtonComponent],
  providers: [provideNgDiagram()],
  template: `
    <div class="wrap talk-map">
      @if (loading()) {
        <div class="empty mt-state">
          <h3>Loading talk map</h3>
          <p>Fetching the talk tree for this branch.</p>
        </div>
      } @else if (messages().length === 0) {
        <div class="empty mt-state">
          <h3>No talk tree yet</h3>
          <p>Send a message in Chat. Forks appear here as sibling branches.</p>
        </div>
      }
      <ng-diagram
        [model]="model"
        [nodeTemplateMap]="nodeTemplates"
        [edgeTemplateMap]="edgeTemplates"
        (selectionChanged)="onSelect($event)"
        (viewportChanged)="onViewport($event)"
        (diagramInit)="fit()"
      >
        <ng-diagram-background type="grid" />
      </ng-diagram>
      <div class="zoom-bar">
        <mt-button size="sm" variant="outlined" [label]="showArchived() ? 'Hide archived' : 'Show archived'" (clicked)="toggleArchived()" />
        <mt-button size="sm" variant="outlined" [label]="cardsOnly() ? 'All turns' : 'Card paths'" (clicked)="toggleCards()" />
        <mt-button size="sm" variant="outlined" label="Zoom out" (clicked)="zoomBy(0.85)" />
        <mt-button size="sm" variant="outlined" label="Zoom in" (clicked)="zoomBy(1.18)" />
        <mt-button size="sm" variant="outlined" label="Fit" (clicked)="fitToContent()" />
        <mt-button size="sm" variant="outlined" label="Merge paths" (clicked)="merge.emit()" />
      </div>
    </div>
  `,
  styles: `
    :host, .wrap { display: block; height: 100%; min-height: 0; position: relative; }
    ng-diagram { display: block; height: 100%; }
    .empty { position: absolute; inset: 1.2rem auto auto 1.2rem; z-index: 2; max-width: 22rem; }
    .zoom-bar { position: absolute; right: 0.7rem; bottom: 0.7rem; z-index: 3; display: flex; gap: 0.3rem; }
    :host ::ng-deep .talk-map [data-edge-id^='j-'] path,
    :host ::ng-deep [id^='j-'] path { stroke-dasharray: 5 4; }
  `,
})
export class TalkMapComponent {
  private readonly models = inject(NgDiagramModelService);
  private readonly viewport = inject(NgDiagramViewportService);
  readonly messages = input<TranscriptMessage[]>([]);
  readonly loading = input(false);
  readonly pathIds = input<string[]>([]);
  readonly cards = input<IdeaObject[]>([]);
  readonly camera = input<{ x: number; y: number; scale: number } | null>(null);
  readonly select = output<TranscriptMessage>();
  readonly cameraChange = output<{ x: number; y: number; scale: number }>();
  readonly merge = output<void>();
  readonly showArchived = signal(false);
  readonly cardsOnly = signal(false);
  readonly model = initializeModel({ nodes: [], edges: [], metadata: { viewport: { x: 0, y: 0, scale: 1 } } });
  readonly nodeTemplates = (() => {
    const map = new NgDiagramNodeTemplateMap();
    map.set('talk', TalkMapNodeComponent);
    map.set('default', TalkMapNodeComponent);
    return map;
  })();
  readonly edgeTemplates = new NgDiagramEdgeTemplateMap();
  private ready = false;
  private restoring = false;

  constructor() {
    effect(() => {
      const msgs = this.messages();
      const path = new Set(this.pathIds());
      const cards = this.cards();
      if (!this.ready) {
        return;
      }
      this.sync(msgs, path, cards);
    });
  }

  onSelect(ev: SelectionChangedEvent) {
    const id = ev.selectedNodes?.[0]?.id;
    const msg = this.messages().find((m) => m.id === id);
    if (msg) {
      this.select.emit(msg);
    }
  }

  fit() {
    this.ready = true;
    this.sync(this.messages(), new Set(this.pathIds()), this.cards());
    queueMicrotask(() => void this.applyCamera());
  }

  fitToContent() {
    this.ready = true;
    this.sync(this.messages(), new Set(this.pathIds()), this.cards());
    queueMicrotask(() => void this.zoomFit());
  }

  zoomBy(factor: number) {
    const v = this.viewport.viewport();
    if (!v || typeof v.scale !== 'number') {
      return;
    }
    const next = Math.min(2.4, Math.max(0.35, v.scale * factor));
    void this.viewport.setViewport(v.x, v.y, next);
  }

  onViewport(ev: ViewportChangedEvent) {
    if (!this.ready || this.restoring) {
      return;
    }
    const v = ev.viewport ?? this.viewport.viewport();
    if (!v || typeof v.x !== 'number' || typeof v.y !== 'number' || typeof v.scale !== 'number') {
      return;
    }
    this.cameraChange.emit({ x: v.x, y: v.y, scale: v.scale });
  }

  private async applyCamera() {
    const saved = this.camera();
    this.restoring = true;
    try {
      if (saved) {
        await this.viewport.setViewport(saved.x, saved.y, saved.scale);
      } else {
        await this.viewport.zoomToFit({ padding: 48 });
      }
    } finally {
      this.restoring = false;
    }
  }

  private async zoomFit() {
    this.restoring = true;
    try {
      await this.viewport.zoomToFit({ padding: 48 });
    } finally {
      this.restoring = false;
    }
  }

  toggleArchived() {
    this.showArchived.update((v) => !v);
    this.sync(this.messages(), new Set(this.pathIds()), this.cards());
  }

  toggleCards() {
    this.cardsOnly.update((v) => !v);
    this.sync(this.messages(), new Set(this.pathIds()), this.cards());
  }

  private visibleMessages(msgs: TranscriptMessage[], cards: IdeaObject[]): TranscriptMessage[] {
    return msgs.filter((m) => {
      if (!this.showArchived() && m.pathStatus === 'archived') {
        return false;
      }
      if (this.cardsOnly()) {
        return cards.some((c) => c.sourceUserMessageId === m.id || c.sourceAssistantMessageId === m.id);
      }
      return true;
    });
  }

  private sync(msgs: TranscriptMessage[], path: Set<string>, cards: IdeaObject[]) {
    msgs = this.visibleMessages(msgs, cards);
    const depth = new Map<string, number>();
    const byParent = new Map<string, TranscriptMessage[]>();
    for (const m of msgs) {
      const key = m.parentId || '';
      const list = byParent.get(key) ?? [];
      list.push(m);
      byParent.set(key, list);
    }
    const walk = (id: string, d: number) => {
      depth.set(id, d);
      for (const child of byParent.get(id) ?? []) {
        walk(child.id, d + 1);
      }
    };
    for (const root of byParent.get('') ?? msgs.filter((m) => !m.parentId)) {
      walk(root.id, 0);
    }
    const colCount = new Map<number, number>();
    const nodes = msgs.map((m) => {
      const d = depth.get(m.id) ?? 0;
      const col = colCount.get(d) ?? 0;
      colCount.set(d, col + 1);
      const cardCount = cards.filter((c) => c.sourceUserMessageId === m.id || c.sourceAssistantMessageId === m.id).length;
      return {
        id: m.id,
        type: 'talk',
        position: { x: col * 220, y: d * 130 },
        data: { message: m, cardCount, onPath: path.has(m.id) },
      };
    });
    const edges = msgs
      .filter((m) => m.parentId)
      .map((m) => ({
        id: 'e-' + m.id,
        source: m.parentId!,
        target: m.id,
        sourcePort: 'bottom',
        targetPort: 'top',
        data: {},
      }));
    const joinEdges = msgs.flatMap((m) =>
      (m.joinParentIds ?? []).map((parent) => ({
        id: 'j-' + parent + '-' + m.id,
        source: parent,
        target: m.id,
        sourcePort: 'bottom',
        targetPort: 'top',
        data: { dashed: true },
      })),
    );
    void this.replace(nodes, [...edges, ...joinEdges]);
  }

  private async replace(
    nodes: { id: string; type: string; position: { x: number; y: number }; data: unknown }[],
    edges: { id: string; source: string; target: string; sourcePort: string; targetPort: string; data: unknown }[],
  ) {
    const currentNodeIds = this.models.nodes().map((n) => n.id);
    const currentEdgeIds = this.models.edges().map((e) => e.id);
    if (currentEdgeIds.length) {
      await this.models.deleteEdges(currentEdgeIds);
    }
    if (currentNodeIds.length) {
      await this.models.deleteNodes(currentNodeIds);
    }
    if (nodes.length) {
      await this.models.addNodes(nodes as never, { waitForMeasurements: true });
    }
    if (edges.length) {
      await this.models.addEdges(edges as never, { waitForMeasurements: true });
    }
  }
}
