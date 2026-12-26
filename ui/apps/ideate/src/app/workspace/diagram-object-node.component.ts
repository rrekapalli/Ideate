import { NgComponentOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { IdeaObject } from '@ideate/api-client';
import {
  NgDiagramNodeTemplate,
  NgDiagramPortComponent,
  type Node,
} from 'ng-diagram';
import { CARD_COMPONENTS } from '../cards/card-registry';
import { ThoughtCardComponent } from '../cards/thought-card.component';

export type DiagramObjectData = { label: string; object: IdeaObject };

@Component({
  selector: 'ideate-diagram-object-node',
  imports: [NgComponentOutlet, NgDiagramPortComponent],
  template: `
    <div class="node" [class.is-selected]="selected()">
      @if (selected()) {
        <span class="mark">Selected</span>
      }
      <ng-container [ngComponentOutlet]="card()" [ngComponentOutletInputs]="inputs()" />
      <ng-diagram-port class="port port-left" id="left" side="left" type="both" />
      <ng-diagram-port class="port port-right" id="right" side="right" type="both" />
      <ng-diagram-port class="port port-top" id="top" side="top" type="both" />
      <ng-diagram-port class="port port-bottom" id="bottom" side="bottom" type="both" />
    </div>
  `,
  styles: `
    :host, .node { display: block; position: relative; overflow: visible; }
    .port { position: absolute; }
    .port-left { left: 0; top: 50%; transform: translate(-50%, -50%); }
    .port-right { right: 0; top: 50%; transform: translate(50%, -50%); }
    .port-top { top: 0; left: 50%; transform: translate(-50%, -50%); }
    .port-bottom { bottom: 0; left: 50%; transform: translate(-50%, 50%); }
    .node.is-selected {
      outline: 3px solid var(--mt-selection-border, var(--primary-color, var(--mt-primary)));
      outline-offset: 3px;
      border-radius: var(--mt-panel-border-radius, 2px);
      box-shadow:
        0 0 0 8px color-mix(in srgb, var(--mt-selection-border, var(--primary-color)) 38%, transparent),
        0 10px 24px color-mix(in srgb, var(--mt-primary, #10b981) 28%, transparent);
    }
    .node.is-selected ::ng-deep .card {
      background: color-mix(in srgb, var(--mt-primary, #10b981) 24%, var(--mt-surface-card, #fff)) !important;
      border-color: var(--mt-primary, var(--primary-color)) !important;
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--mt-primary, #10b981) 50%, transparent);
    }
    .mark {
      position: absolute;
      top: -0.65rem;
      left: 0.4rem;
      z-index: 2;
      background: var(--mt-primary, var(--primary-color));
      color: var(--mt-on-primary, #fff);
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      line-height: 1;
      padding: 0.16rem 0.32rem;
      border-radius: var(--mt-panel-border-radius, 1px);
    }
  `,
})
export class DiagramObjectNodeComponent implements NgDiagramNodeTemplate<DiagramObjectData> {
  readonly node = input.required<Node<DiagramObjectData>>();

  readonly object = computed(() => this.node().data.object);

  readonly selected = computed(() => !!this.node().selected);

  readonly card = computed(() => CARD_COMPONENTS[this.object().type] ?? ThoughtCardComponent);

  readonly inputs = computed(() => ({ object: this.object() }));
}
