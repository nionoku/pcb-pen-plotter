/**
 * @fileoverview Отправка G-code через абстрактный последовательный транспорт.
 *
 * Транспорт отвечает за физическую запись и разбор входящих строк. Здесь
 * реализованы очередь строк, ожидание ответов «ok», таймауты и отмена.
 */

export class GcodeSendError extends Error {
  override name = 'GcodeSendError';
}

export interface SerialTransport {
  write(text: string): Promise<void>;
  onLine(listener: (line: string) => void): () => void;
}

export interface SendGcodeOptions {
  waitForOk?: boolean;
  lineDelayMs?: number;
  ackTimeoutMs?: number;
  signal?: AbortSignal;
  onProgress?: (sent: number, total: number) => void;
}

export interface SendGcodeResult {
  sent: number;
  total: number;
}

const DEFAULT_ACK_TIMEOUT_MS = 15000;
const DEFAULT_LINE_DELAY_MS = 10;
const OK_PATTERN = /^ok(?:\s.*)?$/i;
const ERROR_PATTERN = /^(?:error|alarm|!!)/i;

export function extractGcodeLines(code: string): string[] {
  return code
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line.length > 0 && !line.startsWith(';'));
}

function abortError(): GcodeSendError {
  return new GcodeSendError('Отправка остановлена.');
}

function delay(milliseconds: number, signal?: AbortSignal): Promise<void> {
  if (milliseconds <= 0) {
    return signal?.aborted ? Promise.reject(abortError()) : Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', handleAbort);
      resolve();
    }, milliseconds);
    const handleAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    if (signal?.aborted) {
      clearTimeout(timer);
      reject(abortError());
      return;
    }
    signal?.addEventListener('abort', handleAbort, { once: true });
  });
}

interface PendingAck {
  resolve: () => void;
  reject: (error: Error) => void;
}

class AckTracker {
  private readonly bufferAcks: boolean;
  private pending: PendingAck | null = null;
  private acknowledged = 0;
  private failure: GcodeSendError | null = null;

  constructor(bufferAcks: boolean) {
    this.bufferAcks = bufferAcks;
  }

  get error(): GcodeSendError | null {
    return this.failure;
  }

  handleLine(rawLine: string): void {
    const line = rawLine.trim();
    if (line.length === 0) {
      return;
    }
    if (OK_PATTERN.test(line)) {
      if (this.pending) {
        this.pending.resolve();
      } else if (this.bufferAcks) {
        this.acknowledged += 1;
      }
      return;
    }
    if (ERROR_PATTERN.test(line)) {
      const error = new GcodeSendError(line);
      this.failure = error;
      this.pending?.reject(error);
    }
  }

  wait(
    signal: AbortSignal | undefined,
    timeoutMs: number,
    label: string,
  ): Promise<void> {
    if (this.failure) {
      return Promise.reject(this.failure);
    }
    if (this.acknowledged > 0) {
      this.acknowledged -= 1;
      return Promise.resolve();
    }
    if (signal?.aborted) {
      return Promise.reject(abortError());
    }
    return new Promise<void>((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const cleanup = (): void => {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        signal?.removeEventListener('abort', handleAbort);
        if (this.pending === waiter) {
          this.pending = null;
        }
      };
      const waiter: PendingAck = {
        resolve: () => {
          cleanup();
          resolve();
        },
        reject: (error: Error) => {
          cleanup();
          reject(error);
        },
      };
      const handleAbort = (): void => {
        waiter.reject(abortError());
      };
      this.pending = waiter;
      timer = setTimeout(() => {
        waiter.reject(
          new GcodeSendError(`Таймаут ответа на строку «${label}».`),
        );
      }, timeoutMs);
      signal?.addEventListener('abort', handleAbort, { once: true });
      if (signal?.aborted) {
        waiter.reject(abortError());
      }
    });
  }
}

export async function sendGcode(
  transport: SerialTransport,
  code: string,
  options: SendGcodeOptions = {},
): Promise<SendGcodeResult> {
  const waitForOk = options.waitForOk ?? true;
  const lineDelayMs = options.lineDelayMs ?? DEFAULT_LINE_DELAY_MS;
  const ackTimeoutMs = options.ackTimeoutMs ?? DEFAULT_ACK_TIMEOUT_MS;
  const signal = options.signal;
  const lines = extractGcodeLines(code);
  options.onProgress?.(0, lines.length);
  if (lines.length === 0) {
    return { sent: 0, total: 0 };
  }

  const tracker = new AckTracker(waitForOk);
  const unsubscribe = transport.onLine(line => tracker.handleLine(line));
  let sent = 0;
  try {
    for (const line of lines) {
      if (signal?.aborted) {
        throw abortError();
      }
      if (tracker.error) {
        throw tracker.error;
      }
      await transport.write(`${line}\n`);
      if (waitForOk) {
        await tracker.wait(signal, ackTimeoutMs, line);
      } else {
        await delay(lineDelayMs, signal);
        if (tracker.error) {
          throw tracker.error;
        }
      }
      sent += 1;
      options.onProgress?.(sent, lines.length);
    }
    return { sent, total: lines.length };
  } finally {
    unsubscribe();
  }
}
