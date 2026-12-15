import { describe, expect, it } from 'vitest';

import { extractGcodeLines, GcodeSendError, sendGcode } from './gcode-sender';
import type { SendGcodeOptions, SerialTransport } from './gcode-sender';

class FakeTransport implements SerialTransport {
  readonly written: string[] = [];
  private readonly listeners = new Set<(line: string) => void>();
  private readonly autoAck: boolean;
  responder: ((line: string) => string | null) | null = null;

  constructor(autoAck = true) {
    this.autoAck = autoAck;
  }

  onLine(listener: (line: string) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async write(text: string): Promise<void> {
    const line = text.trim();
    this.written.push(line);
    const response = this.responder
      ? this.responder(line)
      : this.autoAck
        ? 'ok'
        : null;
    if (response) {
      this.emit(response);
    }
  }

  emit(line: string): void {
    for (const listener of [...this.listeners]) {
      listener(line);
    }
  }
}

const CODE = [
  '; comment',
  '',
  'G21',
  '  G90  ',
  'G0 X0 Y0',
  '; another',
  'G1 X10 Y0',
].join('\n');

describe('extractGcodeLines', () => {
  it('убирает пустые строки и комментарии', () => {
    expect(extractGcodeLines(CODE)).toEqual([
      'G21',
      'G90',
      'G0 X0 Y0',
      'G1 X10 Y0',
    ]);
  });
});

describe('sendGcode', () => {
  it('отправляет строки по одной и ждёт ok', async () => {
    const transport = new FakeTransport(true);
    const progress: number[] = [];
    const options: SendGcodeOptions = {
      onProgress: (sent, total) => {
        progress.push(sent);
        expect(total).toBe(4);
      },
    };
    const result = await sendGcode(transport, CODE, options);
    expect(result).toEqual({ sent: 4, total: 4 });
    expect(transport.written).toEqual(['G21', 'G90', 'G0 X0 Y0', 'G1 X10 Y0']);
    expect(progress).toEqual([0, 1, 2, 3, 4]);
  });

  it('останавливается при ответе error', async () => {
    const transport = new FakeTransport(false);
    let call = 0;
    transport.responder = () => {
      call += 1;
      return call === 2 ? 'error:9' : 'ok';
    };
    await expect(sendGcode(transport, CODE)).rejects.toThrow('error:9');
    expect(transport.written).toEqual(['G21', 'G90']);
  });

  it('отклоняет отправку при ошибке, пришедшей до ожидания', async () => {
    const transport = new FakeTransport(false);
    transport.responder = line => {
      if (line === 'G21') {
        queueMicrotask(() => transport.emit('ALARM:1'));
      }
      return 'ok';
    };
    await expect(sendGcode(transport, CODE)).rejects.toThrow('ALARM:1');
  });

  it('без ожидания ok отправляет все строки', async () => {
    const transport = new FakeTransport(false);
    const result = await sendGcode(transport, CODE, {
      waitForOk: false,
      lineDelayMs: 0,
    });
    expect(result.sent).toBe(4);
    expect(transport.written).toEqual(['G21', 'G90', 'G0 X0 Y0', 'G1 X10 Y0']);
  });

  it('не начинает отправку после отмены', async () => {
    const transport = new FakeTransport(true);
    const controller = new AbortController();
    controller.abort();
    const promise = sendGcode(transport, CODE, { signal: controller.signal });
    await expect(promise).rejects.toBeInstanceOf(GcodeSendError);
    expect(transport.written).toEqual([]);
  });

  it('сообщает о таймауте ожидания ответа', async () => {
    const transport = new FakeTransport(false);
    await expect(
      sendGcode(transport, 'G21', { ackTimeoutMs: 5 }),
    ).rejects.toThrow(/Таймаут/);
    expect(transport.written).toEqual(['G21']);
  });

  it('не отправляет пустой G-code', async () => {
    const transport = new FakeTransport(true);
    const result = await sendGcode(transport, '; only comments\n');
    expect(result).toEqual({ sent: 0, total: 0 });
    expect(transport.written).toEqual([]);
  });
});
