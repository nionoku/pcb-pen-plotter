<template>
  <div class="gcode-workspace">
    <div class="gcode-layout">
      <section
        class="editor-panel"
        :aria-labelledby="settingsTitleId"
      >
        <h2 :id="settingsTitleId">Настройки</h2>
        <form
          class="gcode-settings"
          @submit.prevent
        >
          <fieldset class="gcode-fieldset">
            <legend>Маркер</legend>
            <NumberField
              :model-value="schematic.gcode.penWidthMm"
              label="Ширина маркера, мм"
              :min="0.05"
              :max="20"
              :step="0.05"
              :precision="MM_PRECISION"
              @update:model-value="updateGcode({ penWidthMm: $event })"
            />
          </fieldset>
          <fieldset class="gcode-fieldset">
            <legend>Движение</legend>
            <NumberField
              :model-value="schematic.gcode.zOffsetMm"
              label="Z-смещение, мм"
              :step="0.05"
              :precision="MM_PRECISION"
              hint="Прибавляется ко всем Z-перемещениям."
              @update:model-value="updateGcode({ zOffsetMm: $event })"
            />
            <NumberField
              :model-value="schematic.gcode.penDownZMm"
              label="Z рисования, мм"
              :step="0.05"
              :precision="MM_PRECISION"
              @update:model-value="updateGcode({ penDownZMm: $event })"
            />
            <NumberField
              :model-value="schematic.gcode.penUpZMm"
              label="Z подъёма, мм"
              :step="0.05"
              :precision="MM_PRECISION"
              @update:model-value="updateGcode({ penUpZMm: $event })"
            />
            <NumberField
              :model-value="schematic.gcode.drawFeedMmMin"
              label="Скорость рисования, мм/мин"
              :min="1"
              :max="100000"
              :step="10"
              @update:model-value="updateGcode({ drawFeedMmMin: $event })"
            />
            <div class="field">
              <label class="checkbox">
                <input
                  type="checkbox"
                  :checked="schematic.gcode.invertY"
                  @change="onInvertYChange"
                />
                <span>Отражать по Y (SVG → станок)</span>
              </label>
              <p class="field__hint">
                Сохраняет ориентацию макета на станке с осью Y вверх.
              </p>
            </div>
          </fieldset>
          <fieldset
            class="gcode-fieldset"
            :aria-describedby="layersHintId"
          >
            <legend>Слои</legend>
            <label
              v-for="layer in LAYER_OPTIONS"
              :key="layer.id"
              :for="`${layerInputPrefix}-${layer.id}`"
              class="checkbox gcode-layer-option"
            >
              <input
                :id="`${layerInputPrefix}-${layer.id}`"
                type="checkbox"
                :checked="schematic.gcode.layers[layer.id]"
                @change="onLayerChange(layer.id, $event)"
              />
              <span>{{ layer.label }}</span>
            </label>
            <p
              :id="layersHintId"
              class="field__hint"
            >
              Отключённые слои не попадут в G-code и предпросмотр.
            </p>
          </fieldset>
        </form>

        <div
          v-if="warnings.length > 0"
          class="notice notice--warning gcode-notice"
          role="status"
        >
          <ul>
            <li
              v-for="(warning, index) in warnings"
              :key="index"
            >
              {{ warning }}
            </li>
          </ul>
        </div>

        <dl
          v-if="stats"
          class="gcode-stats"
        >
          <dt>Проходов</dt>
          <dd>{{ stats.passes }}</dd>
          <dt>Длина рисования</dt>
          <dd>{{ formatLength(stats.drawLengthMm) }}</dd>
          <dt>Длина перемещений</dt>
          <dd>{{ formatLength(stats.travelLengthMm) }}</dd>
          <dt>Оценка времени</dt>
          <dd>{{ formatDuration(stats.estimatedDrawSeconds) }}</dd>
          <dt>Строк</dt>
          <dd>{{ stats.lines }}</dd>
        </dl>
      </section>

      <section
        class="editor-panel gcode-panel"
        :aria-labelledby="outputTitleId"
      >
        <div class="gcode-panel__header">
          <h2 :id="outputTitleId">G-code</h2>
          <div class="gcode-panel__actions">
            <button
              type="button"
              class="button-link"
              :disabled="!canDownload"
              @click="downloadCode"
            >
              <AppIcon
                name="download"
                :size="16"
              />
              Скачать .gcode
            </button>
            <button
              type="button"
              class="button-link"
              :disabled="!canDownload"
              @click="copyCode"
            >
              <AppIcon
                name="copy"
                :size="16"
              />
              Копировать
            </button>
          </div>
        </div>

        <GcodePreview
          :schematic="schematic"
          :layers="schematic.gcode.layers"
        />

        <div
          v-if="generationError"
          class="notice notice--error"
          role="alert"
        >
          <div>
            <h3>Не удалось сгенерировать G-code</h3>
            <p>{{ generationError }}</p>
          </div>
        </div>
        <template v-else>
          <p
            v-if="stats && stats.passes === 0"
            class="notice gcode-notice"
          >
            В выбранных слоях нет элементов для печати. Файл будет содержать
            только заголовок.
          </p>
          <pre
            class="gcode-panel__code"
            tabindex="0"
            aria-label="Сгенерированный G-code"
          ><code>{{ code }}</code></pre>
        </template>
        <p
          v-if="copyMessage"
          class="form-status"
          role="status"
          aria-live="polite"
        >
          {{ copyMessage }}
        </p>
      </section>
    </div>

    <PrinterPanel
      :code="code"
      :can-send="canSend"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * @fileoverview Настройки G-code, его отображение и действия с файлом.
 */

import { computed, ref, useId } from 'vue';

import { generateGcode } from '@/entities/gcode/lib/generate-gcode';
import { validateGcodeSettings } from '@/entities/gcode/model/defaults';
import type { GcodeSettings } from '@/entities/gcode/model/types';
import { renderSchematicSvg } from '@/entities/schematic/lib/render-schematic';
import { useSchematicsStore } from '@/entities/schematic/model/store';
import { downloadGcode } from '@/features/export-schematic/model/download-schematic';
import PrinterPanel from '@/features/send-gcode/ui/PrinterPanel/PrinterPanel.vue';
import { copyText } from '@/shared/lib/clipboard';
import { MM_PRECISION } from '@/shared/lib/geometry';
import type { SchematicLayerId } from '@/shared/lib/layers';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import NumberField from '@/shared/ui/NumberField/NumberField.vue';
import GcodePreview from './GcodePreview.vue';

import type { GcodeWorkspaceProps } from './props';

const LENGTH_FORMATTER = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 2,
});

const props = defineProps<GcodeWorkspaceProps>();
const schematicsStore = useSchematicsStore();
const settingsTitleId = `gcode-settings-${useId()}`;
const outputTitleId = `gcode-output-${useId()}`;
const layersHintId = `gcode-layers-${useId()}`;
const layerInputPrefix = `gcode-layer-${useId()}`;
const copyMessage = ref('');
const LAYER_OPTIONS: ReadonlyArray<{
  id: SchematicLayerId;
  label: string;
}> = [
  { id: 'layout', label: 'Макет' },
  { id: 'silkscreen', label: 'Шелкография' },
];

const validation = computed(() => validateGcodeSettings(props.schematic.gcode));

interface GenerationOutcome {
  result: ReturnType<typeof generateGcode> | null;
  error: string | null;
}

const generation = computed<GenerationOutcome>(() => {
  if (validation.value.errors.length > 0) {
    return { result: null, error: validation.value.errors.join(' ') };
  }
  try {
    return {
      result: generateGcode(
        renderSchematicSvg(props.schematic, props.schematic.gcode.layers),
        props.schematic.gcode,
      ),
      error: null,
    };
  } catch (error) {
    return {
      result: null,
      error:
        error instanceof Error
          ? error.message
          : 'Неизвестная ошибка генерации.',
    };
  }
});

const generationError = computed(() => generation.value.error);
const stats = computed(() => generation.value.result?.stats ?? null);
const code = computed(() => generation.value.result?.code ?? '');
const warnings = computed(() => [
  ...validation.value.warnings,
  ...(generation.value.result?.warnings ?? []),
]);
const canDownload = computed(
  () => generation.value.error === null && validation.value.errors.length === 0,
);
const canSend = computed(
  () =>
    generation.value.error === null &&
    validation.value.errors.length === 0 &&
    (stats.value?.passes ?? 0) > 0,
);

function updateGcode(patch: Partial<GcodeSettings>): void {
  schematicsStore.applyChange(props.schematic.id, doc => {
    Object.assign(doc.gcode, patch);
  });
}

function onInvertYChange(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLInputElement) {
    updateGcode({ invertY: target.checked });
  }
}

function onLayerChange(layer: SchematicLayerId, event: Event): void {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) {
    return;
  }
  updateGcode({
    layers: {
      ...props.schematic.gcode.layers,
      [layer]: target.checked,
    },
  });
}

function formatLength(value: number): string {
  return `${LENGTH_FORMATTER.format(value)} мм`;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${LENGTH_FORMATTER.format(seconds)} с`;
  }
  const totalSeconds = Math.round(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainder = totalSeconds % 60;
  return `${minutes} мин ${remainder} с`;
}

function downloadCode(): void {
  if (!canDownload.value) {
    return;
  }
  downloadGcode(props.schematic.name, code.value);
}

async function copyCode(): Promise<void> {
  if (!canDownload.value) {
    return;
  }
  const copied = await copyText(code.value);
  copyMessage.value = copied
    ? 'G-code скопирован в буфер обмена.'
    : 'Не удалось скопировать G-code.';
}
</script>

<style scoped>
.gcode-workspace {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.gcode-layout {
  display: grid;
  grid-template-columns: minmax(0, 16rem) minmax(0, 1fr);
  align-items: start;
  gap: 1rem;
}

.gcode-settings {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.gcode-fieldset {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.gcode-fieldset legend {
  margin-block-end: 0.4rem;
  padding: 0;
  color: var(--color-muted);
  font-size: 0.75rem;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.gcode-layer-option {
  min-block-size: 44px;
  cursor: pointer;
}

.gcode-notice {
  margin-block: 0.75rem;
  font-size: 0.8125rem;
}

.gcode-stats {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.25rem 0.75rem;
  margin-block-start: 0.9rem;
  padding-block-start: 0.75rem;
  border-block-start: 1px solid var(--color-border);
  font-size: 0.8125rem;
}

.gcode-stats dt {
  color: var(--color-muted);
}

.gcode-stats dd {
  margin: 0;
  text-align: end;
}

.gcode-panel__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-block-end: 0.75rem;
}

.gcode-panel__header h2 {
  margin: 0;
  font-size: 1rem;
}

.gcode-panel__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.gcode-panel__code {
  max-block-size: 36rem;
  margin: 0;
  padding: 0.75rem;
  overflow: auto;
  border: 1px solid var(--color-border);
  border-radius: 0.375rem;
  background: var(--color-bg);
  font-size: 0.75rem;
  line-height: 1.45;
  white-space: pre;
  tab-size: 2;
}

.gcode-panel .notice h3 {
  margin: 0 0 0.25rem;
  font-size: 0.9375rem;
  text-transform: none;
  letter-spacing: 0;
}

@media (width <= 52rem) {
  .gcode-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
