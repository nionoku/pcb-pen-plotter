/**
 * @fileoverview Состояние схем и OPFS-синхронизация.
 *
 * Значимые изменения сразу попадают в состояние Pinia, исходный JSON
 * сохраняется в OPFS с небольшой задержкой, производные artwork.svg и
 * plot.gcode — после стабилизации документа. Записи одного документа
 * выполняются последовательно, чтобы не перезаписывать друг друга.
 */

import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

import { generateGcode } from '@/entities/gcode/lib/generate-gcode';
import { translate } from '@/shared/lib/i18n';
import { createId } from '@/shared/lib/id';

import { schematicRepository } from '../api/schematic-repository';
import { renderSchematicSvg } from '../lib/render-schematic';
import { cloneSchematic, createSchematic } from './defaults';
import { resolveAttachedTraces } from './trace-attachments';
import { connectSchematicTraces } from './trace-connections';
import type { Schematic } from './types';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';
export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const SOURCE_SAVE_DELAY_MS = 250;
const ARTIFACT_SAVE_DELAY_MS = 700;

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return translate('common.unknownError');
}

export const useSchematicsStore = defineStore('schematics', () => {
  const schematics = ref<Schematic[]>([]);
  const status = ref<LoadStatus>('idle');
  const loadError = ref<string | null>(null);
  const loadWarnings = ref<string[]>([]);
  const saveState = ref<SaveState>('idle');
  const saveError = ref<string | null>(null);

  const sortedSchematics = computed(() =>
    [...schematics.value].sort((first, second) => {
      const byDate =
        (Date.parse(second.updatedAt) || 0) -
        (Date.parse(first.updatedAt) || 0);
      if (byDate !== 0) {
        return byDate;
      }
      return first.name.localeCompare(second.name, 'ru');
    }),
  );

  const isEmpty = computed(
    () => status.value === 'ready' && schematics.value.length === 0,
  );

  let loadPromise: Promise<void> | null = null;
  const sourceTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const artifactTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const queues = new Map<string, Promise<void>>();
  const removingIds = new Set<string>();
  let sourceError: string | null = null;
  let artifactError: string | null = null;

  function refreshSaveError(): void {
    saveError.value = sourceError ?? artifactError;
    saveState.value = saveError.value ? 'error' : 'saved';
  }

  function getById(id: string): Schematic | undefined {
    return schematics.value.find(schematic => schematic.id === id);
  }

  function clearTimers(id: string): void {
    const sourceTimer = sourceTimers.get(id);
    if (sourceTimer !== undefined) {
      clearTimeout(sourceTimer);
      sourceTimers.delete(id);
    }
    const artifactTimer = artifactTimers.get(id);
    if (artifactTimer !== undefined) {
      clearTimeout(artifactTimer);
      artifactTimers.delete(id);
    }
  }

  function enqueue(id: string, task: () => Promise<void>): Promise<void> {
    const previous = queues.get(id) ?? Promise.resolve();
    const next = previous
      .catch(() => undefined)
      .then(task)
      .catch(error => {
        saveState.value = 'error';
        saveError.value = describeError(error);
      });
    queues.set(id, next);
    void next.finally(() => {
      if (queues.get(id) === next) {
        queues.delete(id);
      }
    });
    return next;
  }

  async function performSourceSave(id: string): Promise<void> {
    const schematic = getById(id);
    if (!schematic || removingIds.has(id)) {
      return;
    }
    saveState.value = 'saving';
    try {
      await schematicRepository.saveSource(schematic);
      sourceError = null;
    } catch (error) {
      sourceError = translate('errors.saveSchematic', {
        error: describeError(error),
      });
    }
    refreshSaveError();
  }

  async function performArtifactSave(id: string): Promise<void> {
    const schematic = getById(id);
    if (!schematic || removingIds.has(id)) {
      return;
    }
    saveState.value = 'saving';
    let svg: string | null = null;
    let gcode: string | null = null;
    let generationError: string | null = null;
    try {
      svg = renderSchematicSvg(schematic);
      try {
        gcode = generateGcode(
          renderSchematicSvg(schematic, schematic.gcode.layers, {
            repeatPinRings: schematic.gcode.doublePinCircles,
          }),
          schematic.gcode,
        ).code;
      } catch (error) {
        generationError = translate('errors.generateGcode', {
          error: describeError(error),
        });
      }
    } catch (error) {
      generationError = translate('errors.prepareSvg', {
        error: describeError(error),
      });
    }
    try {
      await schematicRepository.saveArtifacts(id, { svg, gcode });
    } catch (error) {
      artifactError = translate('errors.saveFiles', {
        error: describeError(error),
      });
      refreshSaveError();
      return;
    }
    artifactError = generationError;
    refreshSaveError();
  }

  function scheduleSourceSave(id: string): void {
    if (removingIds.has(id)) {
      return;
    }
    const existing = sourceTimers.get(id);
    if (existing !== undefined) {
      clearTimeout(existing);
    }
    const timer = setTimeout(() => {
      sourceTimers.delete(id);
      void enqueue(id, () => performSourceSave(id));
    }, SOURCE_SAVE_DELAY_MS);
    sourceTimers.set(id, timer);
  }

  function scheduleArtifactSave(id: string): void {
    if (removingIds.has(id)) {
      return;
    }
    const existing = artifactTimers.get(id);
    if (existing !== undefined) {
      clearTimeout(existing);
    }
    const timer = setTimeout(() => {
      artifactTimers.delete(id);
      void enqueue(id, () => performArtifactSave(id));
    }, ARTIFACT_SAVE_DELAY_MS);
    artifactTimers.set(id, timer);
  }

  function scheduleSave(id: string): void {
    scheduleSourceSave(id);
    scheduleArtifactSave(id);
  }

  async function loadAll(force = false): Promise<void> {
    if (!force && status.value === 'ready') {
      return;
    }
    if (loadPromise) {
      return loadPromise;
    }
    status.value = 'loading';
    loadError.value = null;
    loadPromise = (async () => {
      try {
        const result = await schematicRepository.list();
        schematics.value = result.schematics;
        for (const schematic of schematics.value) {
          const migrated = connectSchematicTraces(
            schematic.elements,
            schematic.settings.chamferMm,
          );
          if (migrated !== schematic.elements) {
            schematic.elements = migrated;
            scheduleSave(schematic.id);
          }
        }
        loadWarnings.value = result.warnings;
        status.value = 'ready';
      } catch (error) {
        status.value = 'error';
        loadError.value = describeError(error);
      } finally {
        loadPromise = null;
      }
    })();
    return loadPromise;
  }

  async function createNewSchematic(name?: string): Promise<Schematic> {
    const schematic = createSchematic(name);
    schematics.value.push(schematic);
    await enqueue(schematic.id, async () => {
      await performSourceSave(schematic.id);
      await performArtifactSave(schematic.id);
    });
    return schematic;
  }

  function applyChange(
    id: string,
    mutate: (schematic: Schematic) => void,
  ): void {
    if (removingIds.has(id)) {
      return;
    }
    const schematic = getById(id);
    if (!schematic) {
      return;
    }
    mutate(schematic);
    const resolved = resolveAttachedTraces(schematic.elements);
    if (resolved !== schematic.elements) {
      schematic.elements = resolved;
    }
    schematic.updatedAt = new Date().toISOString();
    scheduleSave(id);
  }

  function renameSchematic(id: string, name: string): void {
    const trimmed = name.trim();
    applyChange(id, schematic => {
      schematic.name =
        trimmed.length > 0
          ? trimmed.slice(0, 120)
          : translate('schematics.untitled');
    });
  }

  async function duplicateSchematic(id: string): Promise<Schematic | null> {
    const source = getById(id);
    if (!source) {
      return null;
    }
    const now = new Date().toISOString();
    const copy = cloneSchematic(source);
    copy.id = createId();
    copy.name = `${source.name.slice(0, 110)}${translate(
      'schematics.copySuffix',
    )}`;
    copy.createdAt = now;
    copy.updatedAt = now;
    schematics.value.push(copy);
    await enqueue(copy.id, async () => {
      await performSourceSave(copy.id);
      await performArtifactSave(copy.id);
    });
    return copy;
  }

  async function removeSchematic(id: string): Promise<void> {
    if (removingIds.has(id)) {
      return;
    }
    removingIds.add(id);
    clearTimers(id);
    try {
      await (queues.get(id) ?? Promise.resolve());
      await schematicRepository.remove(id);
      const index = schematics.value.findIndex(
        schematic => schematic.id === id,
      );
      if (index >= 0) {
        schematics.value.splice(index, 1);
      }
    } catch (error) {
      saveError.value = translate('errors.deleteSchematic', {
        error: describeError(error),
      });
      throw error;
    } finally {
      removingIds.delete(id);
    }
  }

  async function flushSaves(): Promise<void> {
    const ids = new Set([...sourceTimers.keys(), ...artifactTimers.keys()]);
    for (const id of ids) {
      clearTimers(id);
    }
    const tasks = [...ids].map(id =>
      enqueue(id, async () => {
        await performSourceSave(id);
        await performArtifactSave(id);
      }),
    );
    await Promise.all(tasks);
  }

  return {
    schematics,
    sortedSchematics,
    status,
    loadError,
    loadWarnings,
    saveState,
    saveError,
    isEmpty,
    getById,
    loadAll,
    createNewSchematic,
    applyChange,
    renameSchematic,
    duplicateSchematic,
    removeSchematic,
    flushSaves,
  };
});
