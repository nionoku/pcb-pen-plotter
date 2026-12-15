/**
 * @fileoverview Скачивание файлов средствами браузера.
 */

const INVALID_FILE_NAME = /[\\/:*?"<>|]+/g;

export function sanitizeFileName(name: string): string {
  const sanitized = name
    .trim()
    .replace(INVALID_FILE_NAME, '_')
    .replace(/[. ]+$/g, '');
  return sanitized.length > 0 ? sanitized.slice(0, 80) : 'schematic';
}

export function downloadBlobFile(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(
  fileName: string,
  content: string,
  mimeType: string,
): void {
  downloadBlobFile(
    fileName,
    new Blob([content], { type: `${mimeType};charset=utf-8` }),
  );
}
