/**
 * @fileoverview Реализация SerialTransport поверх Web Serial API.
 */

import type { SerialTransport } from './gcode-sender';

export class WebSerialTransport implements SerialTransport {
  private readonly port: SerialPort;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private readTask: Promise<void> | null = null;
  private readonly decoder = new TextDecoder();
  private readonly encoder = new TextEncoder();
  private readonly lineListeners = new Set<(line: string) => void>();
  private readonly closeListeners = new Set<() => void>();
  private buffer = '';
  private closing = false;
  private closed = false;
  private closeNotified = false;

  private constructor(port: SerialPort) {
    this.port = port;
  }

  static async open(
    port: SerialPort,
    baudRate: number,
  ): Promise<WebSerialTransport> {
    const transport = new WebSerialTransport(port);
    await transport.start(baudRate);
    return transport;
  }

  private async start(baudRate: number): Promise<void> {
    await this.port.open({ baudRate });
    const readable = this.port.readable;
    const writable = this.port.writable;
    if (!readable || !writable) {
      await this.port.close();
      throw new Error('Порт не поддерживает чтение или запись.');
    }
    this.reader = readable.getReader();
    this.writer = writable.getWriter();
    this.readTask = this.readLoop();
  }

  private async readLoop(): Promise<void> {
    try {
      while (this.reader) {
        const { value, done } = await this.reader.read();
        if (done) {
          break;
        }
        if (value) {
          this.consume(value);
        }
      }
    } catch {
      // Отмена чтения при закрытии порта — штатная ситуация.
    } finally {
      if (!this.closing) {
        this.notifyClosed();
      }
    }
  }

  private consume(chunk: Uint8Array): void {
    this.buffer += this.decoder.decode(chunk, { stream: true });
    let newlineIndex = this.buffer.indexOf('\n');
    while (newlineIndex >= 0) {
      let line = this.buffer.slice(0, newlineIndex);
      if (line.endsWith('\r')) {
        line = line.slice(0, -1);
      }
      this.buffer = this.buffer.slice(newlineIndex + 1);
      this.notifyLine(line);
      newlineIndex = this.buffer.indexOf('\n');
    }
  }

  private notifyLine(line: string): void {
    for (const listener of [...this.lineListeners]) {
      listener(line);
    }
  }

  private notifyClosed(): void {
    if (this.closeNotified) {
      return;
    }
    this.closeNotified = true;
    for (const listener of [...this.closeListeners]) {
      listener();
    }
  }

  async write(text: string): Promise<void> {
    if (!this.writer) {
      throw new Error('Порт не открыт для записи.');
    }
    await this.writer.write(this.encoder.encode(text));
  }

  onLine(listener: (line: string) => void): () => void {
    this.lineListeners.add(listener);
    return () => {
      this.lineListeners.delete(listener);
    };
  }

  onClose(listener: () => void): () => void {
    this.closeListeners.add(listener);
    return () => {
      this.closeListeners.delete(listener);
    };
  }

  async close(): Promise<void> {
    if (this.closed) {
      return;
    }
    this.closed = true;
    this.closing = true;
    try {
      await this.reader?.cancel();
    } catch {
      // Поток чтения мог уже завершиться.
    }
    try {
      await this.readTask;
    } catch {
      // Ошибки чтения при закрытии не важны.
    }
    try {
      this.reader?.releaseLock();
    } catch {
      // Блокировка могла быть уже снята.
    }
    this.reader = null;
    try {
      this.writer?.releaseLock();
    } catch {
      // Блокировка могла быть уже снята.
    }
    this.writer = null;
    try {
      await this.port.close();
    } catch {
      // Порт мог быть уже закрыт устройством.
    }
  }
}
