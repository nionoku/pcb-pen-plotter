/**
 * @fileoverview OPFS-репозиторий схем.
 *
 * Структура:
 *   pcb-pen-plotter/schematics/<id>/schematic.json  — источник истины
 *   pcb-pen-plotter/schematics/<id>/artwork.svg     — производный SVG
 *   pcb-pen-plotter/schematics/<id>/plot.gcode      — производный G-code
 */

import { translate } from '@/shared/lib/i18n';

import { isSafeSchematicId, parseSchematic } from '../model/schema';
import type { Schematic } from '../model/types';
import {
  getDirectory,
  getDirectoryIfExists,
  getFileIfExists,
  getStorageRoot,
  isNotFoundError,
  isTypeMismatchError,
  readFileText,
  removeDirectory,
  removeFile,
  writeFileText,
} from './opfs';

export const STORAGE_ROOT = 'pcb-pen-plotter';
export const SCHEMATICS_DIRECTORY = 'schematics';
export const SOURCE_FILE = 'schematic.json';
export const ARTWORK_FILE = 'artwork.svg';
export const GCODE_FILE = 'plot.gcode';

export interface SchematicArtifacts {
  svg: string | null;
  gcode: string | null;
}

export interface SchematicListResult {
  schematics: Schematic[];
  warnings: string[];
}

type RootProvider = () => Promise<FileSystemDirectoryHandle>;

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return translate('errors.unknownStorage');
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function assertSafeId(id: string): void {
  if (!isSafeSchematicId(id)) {
    throw new Error(translate('errors.invalidSchematicId', { id }));
  }
}

export class SchematicRepository {
  private readonly rootProvider: RootProvider;

  constructor(rootProvider?: RootProvider) {
    this.rootProvider = rootProvider ?? getStorageRoot;
  }

  private async getAppDirectory(
    create: boolean,
  ): Promise<FileSystemDirectoryHandle | null> {
    const root = await this.rootProvider();
    if (create) {
      return getDirectory(root, [STORAGE_ROOT], true);
    }
    try {
      return await root.getDirectoryHandle(STORAGE_ROOT);
    } catch (error) {
      if (isNotFoundError(error) || isTypeMismatchError(error)) {
        return null;
      }
      throw error;
    }
  }

  private async getSchematicsDirectory(
    create: boolean,
  ): Promise<FileSystemDirectoryHandle | null> {
    const appDirectory = await this.getAppDirectory(create);
    if (!appDirectory) {
      return null;
    }
    if (create) {
      return appDirectory.getDirectoryHandle(SCHEMATICS_DIRECTORY, {
        create: true,
      });
    }
    return getDirectoryIfExists(appDirectory, SCHEMATICS_DIRECTORY);
  }

  async list(): Promise<SchematicListResult> {
    const directory = await this.getSchematicsDirectory(false);
    if (!directory) {
      return { schematics: [], warnings: [] };
    }
    const schematics: Schematic[] = [];
    const warnings: string[] = [];
    for await (const [name, handle] of directory.entries()) {
      if (handle.kind !== 'directory') {
        continue;
      }
      if (!isSafeSchematicId(name)) {
        warnings.push(translate('errors.skippedInvalidFolder', { name }));
        continue;
      }
      try {
        const source = await getFileIfExists(
          handle as FileSystemDirectoryHandle,
          SOURCE_FILE,
        );
        if (!source) {
          warnings.push(
            translate('errors.skippedFolderWithoutSource', {
              sourceFile: SOURCE_FILE,
              name,
            }),
          );
          continue;
        }
        const raw = parseJson(await readFileText(source));
        const parsed = parseSchematic(raw, { fallbackId: name });
        if (!parsed) {
          warnings.push(translate('errors.failedToParseSchematic', { name }));
          continue;
        }
        schematics.push({ ...parsed, id: name });
      } catch (error) {
        warnings.push(
          translate('errors.failedToReadSchematic', {
            name,
            error: describeError(error),
          }),
        );
      }
    }
    return { schematics, warnings };
  }

  async load(id: string): Promise<Schematic | null> {
    if (!isSafeSchematicId(id)) {
      return null;
    }
    const directory = await this.getSchematicsDirectory(false);
    if (!directory) {
      return null;
    }
    const schematicDirectory = await getDirectoryIfExists(directory, id);
    if (!schematicDirectory) {
      return null;
    }
    const source = await getFileIfExists(schematicDirectory, SOURCE_FILE);
    if (!source) {
      return null;
    }
    try {
      const raw = parseJson(await readFileText(source));
      const parsed = parseSchematic(raw, { fallbackId: id });
      return parsed ? { ...parsed, id } : null;
    } catch {
      return null;
    }
  }

  async saveSource(schematic: Schematic): Promise<void> {
    assertSafeId(schematic.id);
    const directory = await this.getSchematicsDirectory(true);
    if (!directory) {
      throw new Error(translate('errors.failedToGetSchematicsDirectory'));
    }
    const schematicDirectory = await directory.getDirectoryHandle(
      schematic.id,
      { create: true },
    );
    const file = await schematicDirectory.getFileHandle(SOURCE_FILE, {
      create: true,
    });
    await writeFileText(file, `${JSON.stringify(schematic, null, 2)}\n`);
  }

  async saveArtifacts(
    id: string,
    artifacts: SchematicArtifacts,
  ): Promise<void> {
    assertSafeId(id);
    const directory = await this.getSchematicsDirectory(false);
    if (!directory) {
      throw new Error(translate('errors.schematicsDirectoryNotFound'));
    }
    const schematicDirectory = await getDirectoryIfExists(directory, id);
    if (!schematicDirectory) {
      throw new Error(translate('errors.schematicNotFound'));
    }
    await this.writeOrRemove(schematicDirectory, ARTWORK_FILE, artifacts.svg);
    await this.writeOrRemove(schematicDirectory, GCODE_FILE, artifacts.gcode);
  }

  private async writeOrRemove(
    directory: FileSystemDirectoryHandle,
    name: string,
    content: string | null,
  ): Promise<void> {
    if (content === null) {
      await removeFile(directory, name);
      return;
    }
    const file = await directory.getFileHandle(name, { create: true });
    await writeFileText(file, content);
  }

  async remove(id: string): Promise<void> {
    assertSafeId(id);
    const directory = await this.getSchematicsDirectory(false);
    if (!directory) {
      return;
    }
    await removeDirectory(directory, id);
  }
}

export const schematicRepository = new SchematicRepository();
