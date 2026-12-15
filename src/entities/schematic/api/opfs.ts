/**
 * @fileoverview Низкоуровневые операции с Origin Private File System.
 */

export class OpfsUnsupportedError extends Error {
  override name = 'OpfsUnsupportedError';

  constructor() {
    super(
      'Браузер не поддерживает Origin Private File System (нужен защищённый контекст).',
    );
  }
}

let rootPromise: Promise<FileSystemDirectoryHandle> | null = null;

export function isOpfsSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'storage' in navigator &&
    typeof navigator.storage.getDirectory === 'function'
  );
}

export async function getStorageRoot(): Promise<FileSystemDirectoryHandle> {
  if (!isOpfsSupported()) {
    throw new OpfsUnsupportedError();
  }
  rootPromise ??= navigator.storage.getDirectory();
  try {
    return await rootPromise;
  } catch (error) {
    rootPromise = null;
    throw error;
  }
}

export function isNotFoundError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'NotFoundError';
}

export function isTypeMismatchError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'TypeMismatchError';
}

export async function getDirectory(
  parent: FileSystemDirectoryHandle,
  segments: readonly string[],
  create: boolean,
): Promise<FileSystemDirectoryHandle> {
  let current = parent;
  for (const segment of segments) {
    current = await current.getDirectoryHandle(segment, { create });
  }
  return current;
}

export async function getDirectoryIfExists(
  parent: FileSystemDirectoryHandle,
  name: string,
): Promise<FileSystemDirectoryHandle | null> {
  try {
    return await parent.getDirectoryHandle(name);
  } catch (error) {
    if (isNotFoundError(error) || isTypeMismatchError(error)) {
      return null;
    }
    throw error;
  }
}

export async function getFileIfExists(
  parent: FileSystemDirectoryHandle,
  name: string,
): Promise<FileSystemFileHandle | null> {
  try {
    return await parent.getFileHandle(name);
  } catch (error) {
    if (isNotFoundError(error) || isTypeMismatchError(error)) {
      return null;
    }
    throw error;
  }
}

export async function readFileText(
  fileHandle: FileSystemFileHandle,
): Promise<string> {
  const file = await fileHandle.getFile();
  return file.text();
}

export async function writeFileText(
  fileHandle: FileSystemFileHandle,
  text: string,
): Promise<void> {
  const writable = await fileHandle.createWritable();
  try {
    await writable.write(text);
  } finally {
    await writable.close();
  }
}

export async function removeFile(
  parent: FileSystemDirectoryHandle,
  name: string,
): Promise<void> {
  try {
    await parent.removeEntry(name);
  } catch (error) {
    if (!isNotFoundError(error)) {
      throw error;
    }
  }
}

export async function removeDirectory(
  parent: FileSystemDirectoryHandle,
  name: string,
): Promise<void> {
  try {
    await parent.removeEntry(name, { recursive: true });
  } catch (error) {
    if (!isNotFoundError(error)) {
      throw error;
    }
  }
}
