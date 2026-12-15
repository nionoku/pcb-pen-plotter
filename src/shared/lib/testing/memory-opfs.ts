/**
 * @fileoverview Минимальная in-memory замена OPFS для unit-тестов.
 */

export type MemoryEntry = MemoryFile | MemoryDirectory;

function notFound(): DOMException {
  return new DOMException('Запись не найдена.', 'NotFoundError');
}

function typeMismatch(): DOMException {
  return new DOMException('Несовпадение типа записи.', 'TypeMismatchError');
}

export class MemoryFile {
  readonly kind = 'file' as const;
  private content: string;

  constructor(content = '') {
    this.content = content;
  }

  async getFile(): Promise<{ text(): Promise<string> }> {
    const content = this.content;
    return { text: async () => content };
  }

  async createWritable(): Promise<{
    write(data: string): Promise<void>;
    close(): Promise<void>;
  }> {
    let pending = this.content;
    return {
      write: async (data: string) => {
        pending += data;
      },
      close: async () => {
        this.content = pending;
      },
    };
  }

  readText(): string {
    return this.content;
  }
}

export class MemoryDirectory {
  readonly kind = 'directory' as const;
  private readonly children = new Map<string, MemoryEntry>();

  async getDirectoryHandle(
    name: string,
    options: { create?: boolean } = {},
  ): Promise<MemoryDirectory> {
    const existing = this.children.get(name);
    if (existing) {
      if (existing.kind !== 'directory') {
        throw typeMismatch();
      }
      return existing;
    }
    if (!options.create) {
      throw notFound();
    }
    const directory = new MemoryDirectory();
    this.children.set(name, directory);
    return directory;
  }

  async getFileHandle(
    name: string,
    options: { create?: boolean } = {},
  ): Promise<MemoryFile> {
    const existing = this.children.get(name);
    if (existing) {
      if (existing.kind !== 'file') {
        throw typeMismatch();
      }
      return existing;
    }
    if (!options.create) {
      throw notFound();
    }
    const file = new MemoryFile();
    this.children.set(name, file);
    return file;
  }

  async removeEntry(
    name: string,
    options: { recursive?: boolean } = {},
  ): Promise<void> {
    const existing = this.children.get(name);
    if (!existing) {
      throw notFound();
    }
    if (
      existing.kind === 'directory' &&
      existing.size > 0 &&
      !options.recursive
    ) {
      throw new DOMException('Каталог не пуст.', 'InvalidModificationError');
    }
    this.children.delete(name);
  }

  async *entries(): AsyncGenerator<[string, MemoryEntry]> {
    for (const entry of this.children.entries()) {
      yield entry;
    }
  }

  list(): string[] {
    return [...this.children.keys()];
  }

  get size(): number {
    return this.children.size;
  }

  getChild(name: string): MemoryEntry | undefined {
    return this.children.get(name);
  }
}
