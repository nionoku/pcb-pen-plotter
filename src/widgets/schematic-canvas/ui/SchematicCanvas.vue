<template>
  <div
    ref="containerRef"
    class="canvas"
    :class="canvasClasses"
    tabindex="0"
    role="group"
    :aria-label="t('editor.canvas.label')"
    :aria-describedby="instructionsId"
    @keydown="handleContainerKeyDown"
    @blur="handleContainerBlur"
    @dragover.prevent="handleDragOver"
    @drop.prevent="handleDrop"
  >
    <p
      :id="instructionsId"
      class="visually-hidden"
    >
      {{ t('editor.canvas.instructions') }}
    </p>

    <div
      ref="viewportRef"
      class="canvas__viewport"
    >
      <svg
        v-if="schematic"
        ref="svgRef"
        class="canvas__svg"
        :viewBox="viewBox"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="handlePointerUp"
        @pointercancel="handlePointerCancel"
        @pointerleave="handlePointerLeave"
        @wheel.prevent="handleWheel"
        @dblclick="handleDoubleClick"
        @contextmenu.prevent
      >
        <defs>
          <pattern
            id="pcb-grid-minor"
            :width="gridMm"
            :height="gridMm"
            patternUnits="userSpaceOnUse"
          >
            <path
              :d="gridPath"
              fill="none"
              stroke="var(--pcb-grid)"
              :stroke-width="gridStrokeWidth"
            />
          </pattern>
          <pattern
            id="pcb-grid-major"
            :width="majorGridMm"
            :height="majorGridMm"
            patternUnits="userSpaceOnUse"
          >
            <path
              :d="majorGridPath"
              fill="none"
              stroke="var(--pcb-grid-major)"
              :stroke-width="majorGridStrokeWidth"
            />
          </pattern>
        </defs>

        <rect
          class="canvas__hit"
          :x="visibleRect.x"
          :y="visibleRect.y"
          :width="visibleRect.width"
          :height="visibleRect.height"
          fill="transparent"
        />
        <rect
          class="canvas__board"
          x="0"
          y="0"
          :width="widthMm"
          :height="heightMm"
        />
        <rect
          v-if="gridMinorVisible"
          class="canvas__grid"
          x="0"
          y="0"
          :width="widthMm"
          :height="heightMm"
          fill="url(#pcb-grid-minor)"
        />
        <rect
          v-if="gridMajorVisible"
          class="canvas__grid"
          x="0"
          y="0"
          :width="widthMm"
          :height="heightMm"
          fill="url(#pcb-grid-major)"
        />
        <rect
          class="canvas__board-outline"
          x="0"
          y="0"
          :width="widthMm"
          :height="heightMm"
        />

        <g
          class="canvas__artwork"
          v-html="artwork"
        />

        <g
          v-if="invalidTracePaths.length > 0"
          class="canvas__invalid-traces"
          aria-hidden="true"
        >
          <path
            v-for="trace in invalidTracePaths"
            :key="trace.id"
            class="canvas__invalid-trace"
            :d="trace.d"
            fill="none"
            stroke="var(--pcb-line-wrong)"
            :stroke-width="trace.strokeWidth"
            :stroke-dasharray="trace.dashArray"
            stroke-linecap="butt"
            stroke-linejoin="round"
            pointer-events="none"
          />
        </g>

        <g class="canvas__overlay">
          <rect
            v-if="selectionRect"
            class="canvas__selection"
            :x="selectionRect.x"
            :y="selectionRect.y"
            :width="selectionRect.width"
            :height="selectionRect.height"
            fill="none"
            stroke="var(--color-accent)"
            stroke-dasharray="4 3"
            vector-effect="non-scaling-stroke"
          />
          <g
            v-if="cornerHandles.length > 0"
            class="canvas__corner-handles"
          >
            <circle
              v-for="handle in cornerHandles"
              :key="handle.cornerIndex"
              class="canvas__corner-handle"
              :cx="handle.point.x"
              :cy="handle.point.y"
              :r="cornerHandleRadius"
              fill="var(--color-surface)"
              stroke="var(--color-accent)"
              stroke-width="2"
              vector-effect="non-scaling-stroke"
            />
          </g>
          <path
            v-if="activeTracePath"
            :d="activeTracePath"
            fill="none"
            stroke="var(--pcb-layout)"
            :stroke-width="traceWidth"
            stroke-linecap="round"
            stroke-linejoin="round"
            opacity="0.8"
          />
          <line
            v-if="pendingTrace"
            :x1="pendingTrace.from.x"
            :y1="pendingTrace.from.y"
            :x2="pendingTrace.to.x"
            :y2="pendingTrace.to.y"
            stroke="var(--pcb-layout)"
            :stroke-width="traceWidth"
            stroke-linecap="round"
            opacity="0.55"
          />
          <path
            v-if="jumperPreviewPath"
            :d="jumperPreviewPath"
            fill="none"
            stroke="var(--pcb-silk)"
            :stroke-width="silkWidth"
            stroke-linecap="round"
            stroke-linejoin="round"
            opacity="0.6"
          />
          <template v-if="pinPreviewVisible && snapCursor">
            <circle
              :cx="snapCursor.x"
              :cy="snapCursor.y"
              :r="pinDiameter / 2"
              fill="none"
              stroke="var(--color-accent)"
              stroke-dasharray="3 2"
              vector-effect="non-scaling-stroke"
              opacity="0.8"
            />
            <circle
              :cx="snapCursor.x"
              :cy="snapCursor.y"
              :r="pinDiameter / 4"
              fill="none"
              stroke="var(--color-accent)"
              stroke-dasharray="3 2"
              vector-effect="non-scaling-stroke"
              opacity="0.6"
            />
          </template>
          <circle
            v-if="dotPreviewVisible && snapCursor"
            :cx="snapCursor.x"
            :cy="snapCursor.y"
            :r="traceWidth / 2"
            fill="var(--pcb-layout)"
            opacity="0.6"
          />
          <g
            v-if="componentGhost && snapCursor"
            class="canvas__ghost"
            :transform="ghostTransform"
            v-html="componentGhost.svg"
          />
          <template
            v-for="(line, index) in guideLines"
            :key="index"
          >
            <line
              :x1="line.x1"
              :y1="line.y1"
              :x2="line.x2"
              :y2="line.y2"
              stroke="var(--color-accent)"
              stroke-width="1"
              stroke-opacity="0.45"
              stroke-dasharray="4 4"
              vector-effect="non-scaling-stroke"
            />
          </template>
          <circle
            v-if="showSnapMarker && snapCursor"
            :cx="snapCursor.x"
            :cy="snapCursor.y"
            :r="snapMarkerRadius"
            fill="none"
            stroke="var(--color-accent)"
            vector-effect="non-scaling-stroke"
          />
        </g>
      </svg>

      <div
        class="canvas__controls"
        role="group"
        :aria-label="t('editor.canvas.controls')"
      >
        <button
          type="button"
          class="icon-button canvas__control"
          :aria-label="t('editor.canvas.zoomIn')"
          :title="t('editor.canvas.zoomIn')"
          @click="zoomBy(1.25)"
        >
          <AppIcon
            name="zoom-in"
            :size="18"
          />
        </button>
        <button
          type="button"
          class="icon-button canvas__control"
          :aria-label="t('editor.canvas.zoomOut')"
          :title="t('editor.canvas.zoomOut')"
          @click="zoomBy(0.8)"
        >
          <AppIcon
            name="zoom-out"
            :size="18"
          />
        </button>
        <button
          type="button"
          class="icon-button canvas__control"
          :aria-label="t('editor.canvas.fit')"
          :title="t('editor.canvas.fit')"
          @click="fit"
        >
          <AppIcon
            name="fit"
            :size="18"
          />
        </button>
        <button
          type="button"
          class="icon-button canvas__control"
          :aria-label="t('editor.placeInCenter')"
          :title="t('editor.placeInCenterTitle')"
          :disabled="schematic?.elements.length === 0"
          @click="editor.placeSchematicInCenter()"
        >
          <AppIcon
            name="center"
            :size="18"
          />
        </button>
      </div>

      <p
        v-if="pointer"
        class="canvas__readout"
        aria-hidden="true"
      >
        {{ readout }}
      </p>
    </div>

    <AppDialog
      v-model:open="textDialogOpen"
      :title="t('editor.canvas.addTextTitle')"
      :close-on-backdrop="false"
    >
      <form
        class="canvas-text-form"
        @submit.prevent="submitText"
      >
        <div class="field">
          <label
            class="field__label"
            :for="textInputId"
          >
            {{ t('editor.canvas.text') }}
          </label>
          <input
            :id="textInputId"
            v-model="textValue"
            class="field__input"
            type="text"
            name="text"
            maxlength="200"
            autocomplete="off"
            autofocus
            required
          />
        </div>
        <p
          v-if="textError"
          class="form-error"
          role="alert"
        >
          {{ textError }}
        </p>
        <div class="dialog-actions">
          <button
            type="button"
            class="button-link"
            @click="textDialogOpen = false"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="submit"
            class="button-link button-link--primary"
          >
            {{ t('editor.canvas.add') }}
          </button>
        </div>
      </form>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
/**
 * @fileoverview Интерактивный холст редактора: рисование, выделение,
 * перетаскивание, масштаб и панорама.
 */

import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  useId,
  watch,
} from 'vue';
import { useI18n } from 'vue-i18n';

import { getComponentOriginForPin } from '@/entities/component/lib/pin-projection';
import { getComponent } from '@/entities/component/model/registry';
import type { ComponentDefinition } from '@/entities/component/model/types';
import { renderSchematicArtwork } from '@/entities/schematic/lib/render-schematic';
import { getTraceWidthMm } from '@/entities/schematic/model/element-dimensions';
import { detachTraceAttachments } from '@/entities/schematic/model/trace-attachments';
import { findNearestVisibleTracePoint } from '@/entities/schematic/model/trace-connections';
import {
  chamferFromPointer,
  chamferPolyline,
  createJumperLinePoints,
  getTraceCornerHandles,
} from '@/entities/schematic/model/trace-geometry';
import type { TraceCornerHandle } from '@/entities/schematic/model/trace-geometry';
import type {
  ComponentElement,
  DotElement,
  JumperElement,
  PinElement,
  SchematicElement,
  TextElement,
  TraceElement,
} from '@/entities/schematic/model/types';
import { useEditorStore } from '@/features/edit-schematic/model/editor-store';
import {
  collectLineSnapTargets,
  collectSnapTargets,
  getElementAlignmentAnchor,
  getElementBounds,
  hitTestElements,
  setTraceCornerChamfer,
  translateElement,
} from '@/features/edit-schematic/model/element-geometry';
import {
  nearestTarget,
  snapPoint,
  snapToGrid,
} from '@/features/edit-schematic/model/snapping';
import { isModalDialogOpen } from '@/shared/lib/keyboard';
import { distance, roundNumber, samePoint } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';
import { createId } from '@/shared/lib/id';
import AppDialog from '@/shared/ui/AppDialog/AppDialog.vue';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';

interface GuideLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface PanState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startCenterX: number;
  startCenterY: number;
}

interface DragState {
  id: string;
  original: SchematicElement;
  before: SchematicElement[];
  startBoard: Point;
  lastDx: number;
  lastDy: number;
}

interface CornerDragState {
  id: string;
  cornerIndex: number;
  original: TraceElement;
  before: SchematicElement[];
  lastChamfer: number | null;
}

const MIN_SCALE = 0.2;
const MAX_SCALE = 200;
const FIT_PADDING = 28;
const SNAP_THRESHOLD_PX = 8;
const HIT_THRESHOLD_PX = 6;
const CORNER_HANDLE_HIT_PX = 10;
const editor = useEditorStore();
const { t, locale } = useI18n();
const numberFormatter = computed(
  () =>
    new Intl.NumberFormat(locale.value, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
);

const containerRef = ref<HTMLDivElement | null>(null);
const viewportRef = ref<HTMLDivElement | null>(null);
const svgRef = ref<SVGSVGElement | null>(null);
const instructionsId = `canvas-instructions-${useId()}`;
const textInputId = `canvas-text-${useId()}`;

const viewport = reactive({ width: 0, height: 0 });
const viewState = reactive({ centerX: 0, centerY: 0, scale: 4 });

const pointer = ref<Point | null>(null);
const snapCursor = ref<Point | null>(null);
const activeTrace = ref<Point[] | null>(null);
const jumperStart = ref<Point | null>(null);
const spacePressed = ref(false);
const panning = ref(false);
const dragging = ref(false);

const textDialogOpen = ref(false);
const textValue = ref('');
const textError = ref('');
const pendingTextPoint = ref<Point | null>(null);

let panState: PanState | null = null;
let dragState: DragState | null = null;
let cornerDragState: CornerDragState | null = null;
let resizeObserver: ResizeObserver | null = null;
let fittedForId: string | null = null;

const schematic = computed(() => editor.activeSchematic);
const settings = computed(() => schematic.value?.settings ?? null);
const widthMm = computed(() => settings.value?.widthMm ?? 1);
const heightMm = computed(() => settings.value?.heightMm ?? 1);
const gridMm = computed(() => settings.value?.gridMm ?? 1);
const majorGridMm = computed(() => gridMm.value * 5);
const traceWidth = computed(() => settings.value?.traceWidthMm ?? 1);
const silkWidth = computed(() => settings.value?.silkWidthMm ?? 0.2);
const pinDiameter = computed(() => settings.value?.pinDiameterMm ?? 1);

const artwork = computed(() => {
  const current = schematic.value;
  return current ? renderSchematicArtwork(current) : '';
});
const lineSnapTargets = computed(() =>
  schematic.value ? collectLineSnapTargets(schematic.value) : [],
);
const pinSnapTargets = computed(() =>
  schematic.value ? collectSnapTargets(schematic.value) : [],
);

const visibleRect = computed(() => {
  if (viewport.width <= 0 || viewport.height <= 0) {
    return { x: 0, y: 0, width: widthMm.value, height: heightMm.value };
  }
  const visibleWidth = viewport.width / viewState.scale;
  const visibleHeight = viewport.height / viewState.scale;
  return {
    x: viewState.centerX - visibleWidth / 2,
    y: viewState.centerY - visibleHeight / 2,
    width: visibleWidth,
    height: visibleHeight,
  };
});

const viewBox = computed(() => {
  const rect = visibleRect.value;
  return `${roundNumber(rect.x, 4)} ${roundNumber(rect.y, 4)} ${roundNumber(rect.width, 4)} ${roundNumber(rect.height, 4)}`;
});

const gridMinorVisible = computed(() => gridMm.value * viewState.scale >= 4);
const gridMajorVisible = computed(
  () => majorGridMm.value * viewState.scale >= 6,
);
const gridPath = computed(() => `M${gridMm.value} 0 L0 0 L0 ${gridMm.value}`);
const majorGridPath = computed(
  () => `M${majorGridMm.value} 0 L0 0 L0 ${majorGridMm.value}`,
);
const gridStrokeWidth = computed(() => 1 / Math.max(viewState.scale, 0.0001));
const majorGridStrokeWidth = computed(
  () => 1.2 / Math.max(viewState.scale, 0.0001),
);

const selectedBounds = computed(() => {
  const selected = editor.selectedElement;
  const current = schematic.value;
  if (!selected || !current) {
    return null;
  }
  return getElementBounds(selected, current);
});

const selectionRect = computed(() => {
  const bounds = selectedBounds.value;
  if (!bounds) {
    return null;
  }
  const pad = 3 / viewState.scale;
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  return {
    x: bounds.minX - pad,
    y: bounds.minY - pad,
    width: width + pad * 2,
    height: height + pad * 2,
  };
});

const selectedTrace = computed<TraceElement | null>(() => {
  const selected = editor.selectedElement;
  return selected?.kind === 'trace' ? selected : null;
});

const cornerHandles = computed<TraceCornerHandle[]>(() => {
  const trace = selectedTrace.value;
  const current = schematic.value;
  if (!trace || !current || editor.tool !== 'select') {
    return [];
  }
  return getTraceCornerHandles(
    trace.points,
    current.settings.chamferMm,
    trace.cornerChamfers,
  );
});

const cornerHandleRadius = computed(() => 4 / viewState.scale);

const activeTracePath = computed(() => {
  const points = activeTrace.value;
  return points && points.length >= 2 ? pointsToPath(points) : '';
});

const invalidTracePaths = computed(() => {
  const current = schematic.value;
  if (
    !current ||
    !editor.routingChecked ||
    editor.routingIssueTraceIds.size === 0
  ) {
    return [];
  }
  const ids = editor.routingIssueTraceIds;
  return current.elements
    .filter(
      (element): element is TraceElement =>
        element.kind === 'trace' && ids.has(element.id),
    )
    .map(element => {
      const points = chamferPolyline(
        element.points,
        current.settings.chamferMm,
        element.cornerChamfers,
      );
      const width = getTraceWidthMm(element, current.settings);
      const strokeWidth = Math.min(width, Math.max(0.15, width * 0.35));
      const dash = Math.max(1.2, width * 1.5);
      const gap = Math.max(0.8, width);
      return {
        id: element.id,
        d: points.length >= 2 ? pointsToPath(points) : '',
        strokeWidth,
        dashArray: `${dash} ${gap}`,
      };
    })
    .filter(item => item.d.length > 0);
});

const pendingTrace = computed(() => {
  const points = activeTrace.value;
  const cursor = snapCursor.value;
  if (!points || points.length === 0 || !cursor) {
    return null;
  }
  const last = points[points.length - 1];
  if (!last || samePoint(last, cursor)) {
    return null;
  }
  return { from: last, to: cursor };
});

const jumperPreviewPath = computed(() => {
  const start = jumperStart.value;
  const cursor = snapCursor.value;
  if (editor.tool !== 'jumper' || !start || !cursor) {
    return '';
  }
  const points = createJumperLinePoints(start, cursor);
  return points.length >= 2 ? pointsToPath(points) : '';
});

const componentGhost = computed<ComponentDefinition | null>(() => {
  if (editor.tool !== 'component' || !editor.armedComponentId) {
    return null;
  }
  return getComponent(editor.armedComponentId) ?? null;
});

const ghostTransform = computed(() => {
  const cursor = snapCursor.value;
  const definition = componentGhost.value;
  if (!cursor || !definition) {
    return '';
  }
  const firstPin = definition.pins[0];
  const origin = firstPin
    ? getComponentOriginForPin(definition, firstPin, cursor, 0)
    : cursor;
  return `translate(${roundNumber(origin.x)} ${roundNumber(origin.y)})`;
});

const pinPreviewVisible = computed(
  () => editor.tool === 'pin' && snapCursor.value !== null,
);
const dotPreviewVisible = computed(
  () => editor.tool === 'dot' && snapCursor.value !== null,
);
const showSnapMarker = computed(
  () => snapCursor.value !== null && editor.tool !== 'select',
);
const snapMarkerRadius = computed(() => 4 / viewState.scale);

const guideLines = computed<GuideLine[]>(() => {
  const cursor = snapCursor.value;
  if (!cursor || editor.tool === 'select') {
    return [];
  }
  const rect = visibleRect.value;
  const span = Math.max(rect.width, rect.height) * 1.5;
  return [
    { x1: rect.x, y1: cursor.y, x2: rect.x + rect.width, y2: cursor.y },
    { x1: cursor.x, y1: rect.y, x2: cursor.x, y2: rect.y + rect.height },
    {
      x1: cursor.x - span,
      y1: cursor.y - span,
      x2: cursor.x + span,
      y2: cursor.y + span,
    },
    {
      x1: cursor.x - span,
      y1: cursor.y + span,
      x2: cursor.x + span,
      y2: cursor.y - span,
    },
  ];
});

const readout = computed(() => {
  const point = snapCursor.value ?? pointer.value;
  if (!point) {
    return '—';
  }
  return t('editor.canvas.readout', {
    x: numberFormatter.value.format(point.x),
    y: numberFormatter.value.format(point.y),
    unit: t('units.mm'),
  });
});

const canvasClasses = computed(() => ({
  'canvas--select': editor.tool === 'select',
  'canvas--pan-ready': spacePressed.value,
  'canvas--panning': panning.value,
  'canvas--dragging': dragging.value,
}));

function pointsToPath(points: readonly Point[], closed = false): string {
  if (points.length === 0) {
    return '';
  }
  const commands = points.map(
    (point, index) =>
      `${index === 0 ? 'M' : 'L'}${roundNumber(point.x)} ${roundNumber(point.y)}`,
  );
  if (closed) {
    commands.push('Z');
  }
  return commands.join(' ');
}

function clampScale(scale: number): number {
  if (!Number.isFinite(scale) || scale <= 0) {
    return 1;
  }
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

function fit(): void {
  const current = schematic.value;
  if (!current || viewport.width <= 0 || viewport.height <= 0) {
    return;
  }
  const availableWidth = Math.max(1, viewport.width - FIT_PADDING * 2);
  const availableHeight = Math.max(1, viewport.height - FIT_PADDING * 2);
  const scale = Math.min(
    availableWidth / current.settings.widthMm,
    availableHeight / current.settings.heightMm,
  );
  viewState.scale = clampScale(scale);
  viewState.centerX = current.settings.widthMm / 2;
  viewState.centerY = current.settings.heightMm / 2;
}

function ensureFit(): void {
  const current = schematic.value;
  if (
    !current ||
    fittedForId === current.id ||
    viewport.width <= 0 ||
    viewport.height <= 0
  ) {
    return;
  }
  fittedForId = current.id;
  fit();
}

function zoomAt(cursorBoard: Point, nextScale: number): void {
  const clamped = clampScale(nextScale);
  if (clamped === viewState.scale) {
    return;
  }
  const ratio = viewState.scale / clamped;
  viewState.centerX =
    cursorBoard.x - (cursorBoard.x - viewState.centerX) * ratio;
  viewState.centerY =
    cursorBoard.y - (cursorBoard.y - viewState.centerY) * ratio;
  viewState.scale = clamped;
}

function zoomBy(factor: number): void {
  zoomAt(
    { x: viewState.centerX, y: viewState.centerY },
    viewState.scale * factor,
  );
  if (pointer.value && editor.tool !== 'select') {
    snapCursor.value = placementPoint(pointer.value);
  }
}

function toBoard(event: { clientX: number; clientY: number }): Point | null {
  const svg = svgRef.value;
  if (!svg) {
    return null;
  }
  const matrix = svg.getScreenCTM();
  if (!matrix) {
    return null;
  }
  const point = svg.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  const result = point.matrixTransform(matrix.inverse());
  return { x: result.x, y: result.y };
}

function getSnapOptions(): {
  gridMm: number;
  snapToGrid: boolean;
  targets: Point[];
  thresholdMm: number;
} {
  const current = schematic.value;
  return {
    gridMm: current?.settings.gridMm ?? 1,
    snapToGrid: current?.settings.snapToGrid ?? false,
    targets:
      editor.tool === 'trace' ? lineSnapTargets.value : pinSnapTargets.value,
    thresholdMm: SNAP_THRESHOLD_PX / viewState.scale,
  };
}

function placementPoint(raw: Point): Point {
  const current = schematic.value;
  if (!current) {
    return raw;
  }
  const options = getSnapOptions();
  if (editor.tool === 'trace') {
    return snapPoint(raw, options);
  }
  if (editor.tool === 'pin') {
    const pointTarget = nearestTarget(
      raw,
      options.targets,
      options.thresholdMm,
    );
    const linePoint = current
      ? findNearestVisibleTracePoint(
          current.elements,
          current.settings.chamferMm,
          raw,
          options.thresholdMm,
        )
      : null;
    if (pointTarget) {
      return pointTarget;
    }
    if (linePoint) {
      return linePoint;
    }
    return options.snapToGrid ? snapToGrid(raw, options.gridMm) : raw;
  }
  if (
    editor.tool === 'dot' ||
    editor.tool === 'text' ||
    editor.tool === 'jumper' ||
    editor.tool === 'component'
  ) {
    return options.snapToGrid
      ? snapToGrid(raw, options.gridMm)
      : { x: raw.x, y: raw.y };
  }
  return raw;
}

function updateSnapCursor(raw: Point): void {
  if (!schematic.value || editor.tool === 'select') {
    snapCursor.value = null;
    return;
  }
  snapCursor.value = placementPoint(raw);
}

function capturePointer(event: PointerEvent): void {
  const svg = svgRef.value;
  if (svg && typeof svg.setPointerCapture === 'function') {
    try {
      svg.setPointerCapture(event.pointerId);
    } catch {
      // Захват указателя — необязательное улучшение.
    }
  }
}

function releasePointer(event: PointerEvent): void {
  const svg = svgRef.value;
  if (
    svg &&
    typeof svg.hasPointerCapture === 'function' &&
    svg.hasPointerCapture(event.pointerId)
  ) {
    svg.releasePointerCapture(event.pointerId);
  }
}

function startPan(event: PointerEvent): void {
  panState = {
    pointerId: event.pointerId,
    startClientX: event.clientX,
    startClientY: event.clientY,
    startCenterX: viewState.centerX,
    startCenterY: viewState.centerY,
  };
  panning.value = true;
  capturePointer(event);
}

function startSelection(board: Point): void {
  const current = schematic.value;
  if (!current) {
    return;
  }
  const hitId = hitTestElements(
    current,
    board,
    HIT_THRESHOLD_PX / viewState.scale,
  );
  if (!hitId) {
    editor.clearSelection();
    return;
  }
  editor.select(hitId);
  const element = current.elements.find(candidate => candidate.id === hitId);
  if (!element) {
    return;
  }
  dragState = {
    id: hitId,
    original: JSON.parse(JSON.stringify(element)) as SchematicElement,
    before: editor.beginInteraction(),
    startBoard: board,
    lastDx: 0,
    lastDy: 0,
  };
  dragging.value = true;
}

function updateDrag(board: Point): void {
  const state = dragState;
  const current = schematic.value;
  if (!state || !current) {
    return;
  }
  const anchor = getElementAlignmentAnchor(state.original);
  const rawTarget = {
    x: anchor.x + (board.x - state.startBoard.x),
    y: anchor.y + (board.y - state.startBoard.y),
  };
  const target = current.settings.snapToGrid
    ? snapToGrid(rawTarget, current.settings.gridMm)
    : rawTarget;
  const dx = target.x - anchor.x;
  const dy = target.y - anchor.y;
  if (dx === state.lastDx && dy === state.lastDy) {
    return;
  }
  state.lastDx = dx;
  state.lastDy = dy;
  editor.updateElementsLive(elements =>
    elements.map(element => {
      if (element.id !== state.id) {
        return element;
      }
      const moved = translateElement(state.original, dx, dy);
      return moved.kind === 'trace' ? detachTraceAttachments(moved) : moved;
    }),
  );
}

function finishDrag(): void {
  const state = dragState;
  if (!state) {
    return;
  }
  dragState = null;
  dragging.value = false;
  editor.finishInteraction(state.before);
}

function findCornerHandle(board: Point): TraceCornerHandle | null {
  if (editor.tool !== 'select') {
    return null;
  }
  const threshold = CORNER_HANDLE_HIT_PX / viewState.scale;
  let nearest: TraceCornerHandle | null = null;
  let nearestDistance = threshold;
  for (const handle of cornerHandles.value) {
    const currentDistance = distance(board, handle.point);
    if (currentDistance <= nearestDistance) {
      nearest = handle;
      nearestDistance = currentDistance;
    }
  }
  return nearest;
}

function startCornerDrag(handle: TraceCornerHandle): void {
  const selected = selectedTrace.value;
  if (!selected) {
    return;
  }
  cornerDragState = {
    id: selected.id,
    cornerIndex: handle.cornerIndex,
    original: JSON.parse(JSON.stringify(selected)) as TraceElement,
    before: editor.beginInteraction(),
    lastChamfer: handle.chamferMm,
  };
  dragging.value = true;
}

function updateCornerDrag(board: Point): void {
  const state = cornerDragState;
  if (!state) {
    return;
  }
  const chamfer = chamferFromPointer(
    state.original.points,
    state.cornerIndex,
    board,
  );
  if (chamfer === null || chamfer === state.lastChamfer) {
    return;
  }
  state.lastChamfer = chamfer;
  editor.updateElementsLive(elements =>
    elements.map(element =>
      element.id === state.id && element.kind === 'trace'
        ? setTraceCornerChamfer(state.original, state.cornerIndex, chamfer)
        : element,
    ),
  );
}

function finishCornerDrag(): void {
  const state = cornerDragState;
  if (!state) {
    return;
  }
  cornerDragState = null;
  dragging.value = false;
  editor.finishInteraction(state.before);
}

function finishTrace(): void {
  const points = activeTrace.value;
  activeTrace.value = null;
  if (points && points.length >= 2) {
    const trace: TraceElement = {
      kind: 'trace',
      id: createId(),
      points: points.map(point => ({ x: point.x, y: point.y })),
    };
    editor.addConnectedTrace(trace);
  }
  if (pointer.value && editor.tool === 'trace') {
    snapCursor.value = placementPoint(pointer.value);
  }
}

function placePin(point: Point): void {
  const pin: PinElement = {
    kind: 'pin',
    id: createId(),
    x: point.x,
    y: point.y,
  };
  editor.addConnectedPin(pin);
}

function placeDot(point: Point): void {
  const dot: DotElement = {
    kind: 'dot',
    id: createId(),
    x: point.x,
    y: point.y,
  };
  editor.addElement(dot);
}

function placeJumper(point: Point): void {
  const start = jumperStart.value;
  if (!start) {
    jumperStart.value = point;
    snapCursor.value = point;
    return;
  }
  if (distance(start, point) < 0.001) {
    return;
  }
  const jumper: JumperElement = {
    kind: 'jumper',
    id: createId(),
    from: { x: start.x, y: start.y },
    to: { x: point.x, y: point.y },
  };
  editor.addElement(jumper);
  jumperStart.value = null;
  snapCursor.value = point;
}

function placeComponent(point: Point): void {
  const componentId = editor.armedComponentId;
  const definition = componentId ? getComponent(componentId) : undefined;
  if (!componentId || !definition) {
    return;
  }
  const firstPin = definition.pins[0];
  const origin = firstPin
    ? getComponentOriginForPin(definition, firstPin, point, 0)
    : point;
  const component: ComponentElement = {
    kind: 'component',
    id: createId(),
    componentId,
    x: origin.x,
    y: origin.y,
    rotationDeg: 0,
  };
  editor.addConnectedComponent(component);
  editor.setTool('select');
  snapCursor.value = null;
}

function openTextDialog(point: Point, event: PointerEvent): void {
  pendingTextPoint.value = point;
  textValue.value = '';
  textError.value = '';
  releasePointer(event);
  textDialogOpen.value = true;
}

function submitText(): void {
  const text = textValue.value.trim();
  const point = pendingTextPoint.value;
  const current = schematic.value;
  if (!text) {
    textError.value = t('editor.canvas.textRequired');
    return;
  }
  if (!point || !current) {
    textDialogOpen.value = false;
    return;
  }
  const label: TextElement = {
    kind: 'text',
    id: createId(),
    x: point.x,
    y: point.y,
    text,
    sizeMm: current.settings.textSizeMm,
    rotationDeg: 0,
  };
  editor.addElement(label);
  editor.setTool('select');
  textDialogOpen.value = false;
  pendingTextPoint.value = null;
}

function handlePointerDown(event: PointerEvent): void {
  containerRef.value?.focus({ preventScroll: true });
  if (event.button === 2) {
    return;
  }
  const board = toBoard(event);
  if (!board) {
    return;
  }
  pointer.value = board;
  if (
    event.button === 1 ||
    (event.button === 0 &&
      (spacePressed.value || event.metaKey || event.ctrlKey))
  ) {
    event.preventDefault();
    startPan(event);
    return;
  }
  if (event.button !== 0) {
    return;
  }
  const current = schematic.value;
  if (!current) {
    return;
  }
  event.preventDefault();
  capturePointer(event);
  switch (editor.tool) {
    case 'select': {
      const handle = findCornerHandle(board);
      if (handle) {
        startCornerDrag(handle);
      } else {
        startSelection(board);
      }
      break;
    }
    case 'trace': {
      if (!activeTrace.value) {
        const point = placementPoint(board);
        activeTrace.value = [point];
        snapCursor.value = point;
      } else {
        const point = placementPoint(board);
        const last = activeTrace.value[activeTrace.value.length - 1];
        if (last && !samePoint(last, point)) {
          activeTrace.value = [...activeTrace.value, point];
        }
        snapCursor.value = point;
      }
      break;
    }
    case 'pin': {
      const point = placementPoint(board);
      placePin(point);
      snapCursor.value = point;
      break;
    }
    case 'dot': {
      const point = placementPoint(board);
      placeDot(point);
      snapCursor.value = point;
      break;
    }
    case 'text': {
      openTextDialog(placementPoint(board), event);
      break;
    }
    case 'jumper': {
      placeJumper(placementPoint(board));
      break;
    }
    case 'component': {
      placeComponent(placementPoint(board));
      break;
    }
    default: {
      break;
    }
  }
}

function handlePointerMove(event: PointerEvent): void {
  const board = toBoard(event);
  if (!board) {
    return;
  }
  pointer.value = board;
  if (panState) {
    viewState.centerX =
      panState.startCenterX -
      (event.clientX - panState.startClientX) / viewState.scale;
    viewState.centerY =
      panState.startCenterY -
      (event.clientY - panState.startClientY) / viewState.scale;
    return;
  }
  if (cornerDragState) {
    updateCornerDrag(board);
    return;
  }
  if (dragState) {
    updateDrag(board);
    return;
  }
  updateSnapCursor(board);
}

function handlePointerUp(event: PointerEvent): void {
  if (panState) {
    panState = null;
    panning.value = false;
    releasePointer(event);
    return;
  }
  if (cornerDragState) {
    finishCornerDrag();
    releasePointer(event);
    return;
  }
  if (dragState) {
    finishDrag();
    releasePointer(event);
    return;
  }
  releasePointer(event);
}

function handlePointerCancel(event: PointerEvent): void {
  if (panState) {
    panState = null;
    panning.value = false;
  }
  if (cornerDragState) {
    finishCornerDrag();
  }
  if (dragState) {
    finishDrag();
  }
  releasePointer(event);
}

function handlePointerLeave(): void {
  if (panState || dragState || cornerDragState) {
    return;
  }
  pointer.value = null;
  snapCursor.value = null;
}

function handleWheel(event: WheelEvent): void {
  const board = toBoard(event);
  if (!board) {
    return;
  }
  const delta =
    event.deltaMode === 1
      ? event.deltaY * 16
      : event.deltaMode === 2
        ? event.deltaY * viewport.height
        : event.deltaY;
  zoomAt(board, viewState.scale * Math.exp(-delta * 0.0012));
  if (pointer.value && editor.tool !== 'select') {
    snapCursor.value = placementPoint(pointer.value);
  }
}

function centerViewOnElement(elementId: string): void {
  const current = schematic.value;
  if (!current) {
    return;
  }
  const element = current.elements.find(
    candidate => candidate.id === elementId,
  );
  if (!element) {
    return;
  }
  const bounds = getElementBounds(element, current);
  if (!bounds) {
    return;
  }
  viewState.centerX = (bounds.minX + bounds.maxX) / 2;
  viewState.centerY = (bounds.minY + bounds.maxY) / 2;
}

function handleDoubleClick(event: MouseEvent): void {
  if (
    editor.tool === 'trace' &&
    activeTrace.value &&
    activeTrace.value.length >= 2
  ) {
    finishTrace();
    return;
  }
  if (editor.tool !== 'select') {
    return;
  }
  const current = schematic.value;
  const board = toBoard(event);
  if (!current || !board) {
    return;
  }
  const hitId = hitTestElements(
    current,
    board,
    HIT_THRESHOLD_PX / viewState.scale,
  );
  if (!hitId) {
    return;
  }
  editor.select(hitId);
  centerViewOnElement(hitId);
}

function handleContainerKeyDown(event: KeyboardEvent): void {
  const target = event.target;
  if (target !== containerRef.value && target !== svgRef.value) {
    return;
  }
  if (event.key === 'Enter' && editor.tool === 'trace' && activeTrace.value) {
    event.preventDefault();
    finishTrace();
  }
}

function handleContainerBlur(): void {
  spacePressed.value = false;
}

function handleWindowKeyDown(event: KeyboardEvent): void {
  if (event.code !== 'Space' || event.isComposing || isModalDialogOpen()) {
    return;
  }
  const containerFocused =
    document.activeElement === containerRef.value ||
    document.activeElement === svgRef.value;
  const pointerOverCanvas = svgRef.value?.matches(':hover') ?? false;
  if (!containerFocused && !pointerOverCanvas) {
    return;
  }
  event.preventDefault();
  spacePressed.value = true;
}

function handleWindowKeyUp(event: KeyboardEvent): void {
  if (event.code === 'Space') {
    spacePressed.value = false;
  }
}

function handleDragOver(event: DragEvent): void {
  const types = event.dataTransfer?.types;
  if (
    types &&
    (types.includes('application/x-pcb-component') ||
      types.includes('text/plain'))
  ) {
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }
}

function handleDrop(event: DragEvent): void {
  const componentId =
    event.dataTransfer?.getData('application/x-pcb-component') ||
    event.dataTransfer?.getData('text/plain');
  const definition = componentId ? getComponent(componentId) : undefined;
  if (!componentId || !definition) {
    return;
  }
  const board = toBoard(event);
  const current = schematic.value;
  if (!board || !current) {
    return;
  }
  const point = current.settings.snapToGrid
    ? snapToGrid(board, current.settings.gridMm)
    : board;
  const firstPin = definition.pins[0];
  const origin = firstPin
    ? getComponentOriginForPin(definition, firstPin, point, 0)
    : point;
  const component: ComponentElement = {
    kind: 'component',
    id: createId(),
    componentId,
    x: origin.x,
    y: origin.y,
    rotationDeg: 0,
  };
  editor.addConnectedComponent(component);
  editor.setTool('select');
  pointer.value = board;
  snapCursor.value = null;
}

function cancelInteractions(): void {
  panState = null;
  dragState = null;
  cornerDragState = null;
  panning.value = false;
  dragging.value = false;
  spacePressed.value = false;
  pointer.value = null;
  snapCursor.value = null;
  activeTrace.value = null;
  jumperStart.value = null;
  textDialogOpen.value = false;
  pendingTextPoint.value = null;
}

function handleWindowBlur(): void {
  spacePressed.value = false;
}

watch(
  () => schematic.value?.id ?? null,
  (id, previous) => {
    if (id === previous) {
      return;
    }
    cancelInteractions();
    fittedForId = null;
    if (id) {
      ensureFit();
    }
  },
);

watch(
  () => editor.tool,
  tool => {
    if (tool !== 'trace') {
      activeTrace.value = null;
    }
    if (tool !== 'jumper') {
      jumperStart.value = null;
    }
    if (tool === 'select') {
      snapCursor.value = null;
    } else if (pointer.value) {
      snapCursor.value = placementPoint(pointer.value);
    }
  },
);

watch(
  [
    () => schematic.value?.settings.gridMm,
    () => schematic.value?.settings.snapToGrid,
  ],
  () => {
    if (pointer.value && editor.tool !== 'select') {
      snapCursor.value = placementPoint(pointer.value);
    }
  },
);

onMounted(() => {
  if (viewportRef.value) {
    resizeObserver = new ResizeObserver(entries => {
      const entry = entries[0];
      if (!entry) {
        return;
      }
      viewport.width = entry.contentRect.width;
      viewport.height = entry.contentRect.height;
      ensureFit();
    });
    resizeObserver.observe(viewportRef.value);
  }
  window.addEventListener('blur', handleWindowBlur);
  window.addEventListener('keydown', handleWindowKeyDown);
  window.addEventListener('keyup', handleWindowKeyUp);
  ensureFit();
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  window.removeEventListener('blur', handleWindowBlur);
  window.removeEventListener('keydown', handleWindowKeyDown);
  window.removeEventListener('keyup', handleWindowKeyUp);
});
</script>

<style scoped>
.canvas {
  display: flex;
  flex-direction: column;
  block-size: clamp(26rem, 68dvh, 48rem);
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
  background: var(--color-bg);
  user-select: none;
}

.canvas:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}

.canvas__viewport {
  position: relative;
  flex: 1;
  min-block-size: 0;
}

.canvas__svg {
  inline-size: 100%;
  block-size: 100%;
  cursor: crosshair;
  touch-action: none;
}

.canvas--select .canvas__svg {
  cursor: default;
}

.canvas--pan-ready .canvas__svg {
  cursor: grab;
}

.canvas--panning .canvas__svg {
  cursor: grabbing;
}

.canvas--dragging .canvas__svg {
  cursor: move;
}

.canvas__board {
  fill: var(--pcb-board);
}

.canvas__grid {
  pointer-events: none;
}

.canvas__board-outline {
  fill: none;
  stroke: var(--pcb-board-border);
  stroke-width: 1px;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}

.canvas__hit {
  pointer-events: all;
}

.canvas__artwork,
.canvas__overlay,
.canvas__ghost {
  pointer-events: none;
}

.canvas__ghost {
  opacity: 0.55;
}

.canvas__controls {
  position: absolute;
  inset-block-end: 0.75rem;
  inset-inline-end: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.canvas__control {
  border-color: var(--color-border);
  background: var(--color-surface);
  box-shadow: 0 2px 8px rgb(0 0 0 / 12%);
}

.canvas__readout {
  position: absolute;
  inset-block-end: 0.75rem;
  inset-inline-start: 0.75rem;
  margin: 0;
  padding: 0.25rem 0.55rem;
  border: 1px solid var(--color-border);
  border-radius: 0.3rem;
  background: color-mix(in srgb, var(--color-surface) 88%, transparent);
  color: var(--color-muted);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  pointer-events: none;
}

.canvas__hint {
  margin: 0;
  padding: 0.45rem 0.75rem;
  border-block-start: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-muted);
  font-size: 0.75rem;
  line-height: 1.35;
}

.canvas-text-form {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
</style>
