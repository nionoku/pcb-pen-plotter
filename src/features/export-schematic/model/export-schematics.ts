/**
 * @fileoverview Формирование ZIP-архива со всеми макетами схем.
 */

import { strToU8, zipSync } from 'fflate';

import { renderSchematicSvg } from '@/entities/schematic/lib/render-schematic';
import type { Schematic } from '@/entities/schematic/model/types';
import { sanitizeFileName } from '@/shared/lib/download';
import { translate } from '@/shared/lib/i18n';

export interface SchematicsArchive {
  fileName: string;
  bytes: Uint8Array;
}

const ARCHIVE_FILE_NAME = 'layouts.zip';

function uniqueFileName(schematic: Schematic, usedNames: Set<string>): string {
  const base = sanitizeFileName(schematic.name).replace(/\.svg$/i, '');
  let candidate = `${base}.svg`;
  let suffix = 2;
  while (usedNames.has(candidate.toLocaleLowerCase('ru'))) {
    candidate = `${base}-${suffix}.svg`;
    suffix += 1;
  }
  usedNames.add(candidate.toLocaleLowerCase('ru'));
  return candidate;
}

export function buildSchematicsArchive(
  schematics: readonly Schematic[],
): SchematicsArchive {
  if (schematics.length === 0) {
    throw new Error(translate('errors.noSchematicsForExport'));
  }
  const files: Record<string, Uint8Array> = {};
  const usedNames = new Set<string>();
  for (const schematic of schematics) {
    files[uniqueFileName(schematic, usedNames)] = strToU8(
      renderSchematicSvg(schematic),
    );
  }
  return {
    fileName: ARCHIVE_FILE_NAME,
    bytes: zipSync(files, { level: 6 }),
  };
}
