<template>
  <section
    class="editor-panel printer-panel"
    :aria-labelledby="titleId"
  >
    <h2 :id="titleId">Отправка на принтер</h2>
    <p
      v-if="!serialSupported"
      class="hint"
    >
      Web Serial доступен в Chromium-браузерах (Chrome, Edge) по HTTPS или на
      localhost. Можно скачать файл .gcode и отправить его другой программой.
    </p>
    <template v-else>
      <div class="printer-panel__controls">
        <div class="field">
          <label
            class="field__label"
            :for="baudId"
          >
            Скорость порта, бод
          </label>
          <select
            :id="baudId"
            v-model.number="baudRate"
            class="field__input"
            :disabled="connected || connecting || sending"
          >
            <option
              v-for="rate in BAUD_RATES"
              :key="rate"
              :value="rate"
            >
              {{ rate }}
            </option>
          </select>
        </div>
        <label class="checkbox">
          <input
            v-model="waitForOk"
            type="checkbox"
            :disabled="connected || connecting || sending"
          />
          <span>Ждать ответ «ok» после каждой строки (GRBL/Marlin)</span>
        </label>
      </div>

      <p
        v-if="portInfo"
        class="hint"
      >
        {{ portInfo }}
      </p>

      <div class="printer-panel__actions">
        <button
          v-if="!connected"
          type="button"
          class="button-link button-link--primary"
          :disabled="connecting || sending"
          @click="connect"
        >
          <AppIcon
            name="plug"
            :size="17"
          />
          {{ connecting ? 'Подключение…' : 'Подключить принтер' }}
        </button>
        <button
          v-else
          type="button"
          class="button-link"
          :disabled="sending"
          @click="disconnect"
        >
          Отключить
        </button>
        <button
          type="button"
          class="button-link button-link--primary"
          :disabled="!canSend || sending || !connected"
          @click="send"
        >
          <AppIcon
            name="send"
            :size="17"
          />
          {{ sending ? 'Отправка…' : 'Отправить' }}
        </button>
        <button
          type="button"
          class="button-link button-link--danger"
          :disabled="!sending"
          @click="stop"
        >
          <AppIcon
            name="stop"
            :size="17"
          />
          Остановить
        </button>
        <button
          type="button"
          class="button-link"
          :disabled="!connected || sending"
          @click="resetGrbl"
        >
          <AppIcon
            name="reset"
            :size="17"
          />
          Сброс GRBL
        </button>
      </div>

      <progress
        v-if="sending || progress.total > 0"
        class="printer-panel__progress"
        aria-label="Прогресс отправки"
        :max="Math.max(progress.total, 1)"
        :value="progress.sent"
      >
        Отправлено {{ progress.sent }} из {{ progress.total }} строк
      </progress>

      <p
        v-if="statusMessage"
        class="form-status"
        role="status"
        aria-live="polite"
      >
        {{ statusMessage }}
      </p>
      <p
        v-if="errorMessage"
        class="form-error"
        role="alert"
      >
        {{ errorMessage }}
      </p>
    </template>
  </section>
</template>

<script setup lang="ts">
/**
 * @fileoverview Подключение Web Serial и отправка G-code на плоттер.
 */

import { computed, onBeforeUnmount, reactive, ref, useId } from 'vue';

import {
  GcodeSendError,
  sendGcode,
} from '@/features/send-gcode/model/gcode-sender';
import { WebSerialTransport } from '@/features/send-gcode/model/web-serial-transport';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';

import type { PrinterPanelProps } from './props';

interface PortInfo {
  usbVendorId?: number;
  usbProductId?: number;
}

const BAUD_RATES = [9600, 19200, 38400, 57600, 115200, 230400, 250000];

const props = defineProps<PrinterPanelProps>();
const titleId = `printer-panel-${useId()}`;
const baudId = `printer-baud-${useId()}`;

const serialSupported =
  typeof navigator !== 'undefined' && 'serial' in navigator;

const baudRate = ref(115200);
const waitForOk = ref(true);
const connecting = ref(false);
const connected = ref(false);
const sending = ref(false);
const portInfo = ref('');
const statusMessage = ref('');
const errorMessage = ref('');
const progress = reactive({ sent: 0, total: 0 });

let transport: WebSerialTransport | null = null;
let abortController: AbortController | null = null;

const canSend = computed(
  () => props.canSend && props.code.trim().length > 0 && !sending.value,
);

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Неизвестная ошибка.';
}

function formatPortInfo(info: PortInfo): string {
  const vendor = info.usbVendorId;
  const product = info.usbProductId;
  if (vendor === undefined && product === undefined) {
    return 'Последовательный порт подключён.';
  }
  const vendorText =
    vendor !== undefined ? `VID 0x${vendor.toString(16).padStart(4, '0')}` : '';
  const productText =
    product !== undefined
      ? `PID 0x${product.toString(16).padStart(4, '0')}`
      : '';
  return `USB-порт: ${[vendorText, productText].filter(Boolean).join(' · ')}`;
}

function handleTransportClosed(): void {
  const current = transport;
  transport = null;
  connected.value = false;
  abortController?.abort();
  statusMessage.value = 'Соединение с принтером потеряно.';
  errorMessage.value = 'Порт закрылся неожиданно.';
  progress.sent = 0;
  progress.total = 0;
  if (current) {
    void current.close();
  }
}

async function connect(): Promise<void> {
  if (connecting.value || sending.value || connected.value) {
    return;
  }
  const serial = navigator.serial;
  if (!serial) {
    errorMessage.value = 'Web Serial недоступен в этом браузере.';
    return;
  }
  errorMessage.value = '';
  statusMessage.value = 'Выберите USB-порт…';
  connecting.value = true;
  try {
    const port = await serial.requestPort();
    const opened = await WebSerialTransport.open(port, baudRate.value);
    transport = opened;
    opened.onClose(handleTransportClosed);
    portInfo.value = formatPortInfo(port.getInfo());
    connected.value = true;
    statusMessage.value = 'Порт открыт.';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') {
      statusMessage.value = 'Выбор порта отменён.';
    } else {
      statusMessage.value = 'Не удалось подключиться.';
      errorMessage.value = describeError(error);
    }
  } finally {
    connecting.value = false;
  }
}

async function disconnect(): Promise<void> {
  abortController?.abort();
  const current = transport;
  transport = null;
  connected.value = false;
  portInfo.value = '';
  progress.sent = 0;
  progress.total = 0;
  if (current) {
    try {
      await current.close();
    } catch (error) {
      errorMessage.value = describeError(error);
    }
  }
  statusMessage.value = 'Отключено.';
}

async function send(): Promise<void> {
  if (!transport || sending.value || !canSend.value) {
    return;
  }
  const controller = new AbortController();
  abortController = controller;
  sending.value = true;
  errorMessage.value = '';
  progress.sent = 0;
  progress.total = 0;
  statusMessage.value = 'Отправка G-code…';
  const snapshot = props.code;
  try {
    const result = await sendGcode(transport, snapshot, {
      waitForOk: waitForOk.value,
      signal: controller.signal,
      onProgress: (sent, total) => {
        progress.sent = sent;
        progress.total = total;
      },
    });
    statusMessage.value = `Готово: отправлено ${result.sent} строк из ${result.total}.`;
  } catch (error) {
    if (error instanceof GcodeSendError && /остановлена/i.test(error.message)) {
      statusMessage.value = 'Отправка остановлена.';
    } else {
      statusMessage.value = 'Отправка прервана.';
      errorMessage.value = describeError(error);
    }
  } finally {
    sending.value = false;
    abortController = null;
  }
}

function stop(): void {
  abortController?.abort();
}

async function resetGrbl(): Promise<void> {
  const current = transport;
  if (!current || !connected.value) {
    return;
  }
  try {
    await current.write('\u0018');
    statusMessage.value = 'Отправлен сброс GRBL (Ctrl-X).';
  } catch (error) {
    errorMessage.value = describeError(error);
  }
}

onBeforeUnmount(() => {
  abortController?.abort();
  const current = transport;
  transport = null;
  if (current) {
    void current.close();
  }
});
</script>

<style scoped>
.printer-panel__controls {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  max-inline-size: 28rem;
}

.printer-panel__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-block-start: 0.75rem;
}

.printer-panel__progress {
  inline-size: 100%;
  margin-block-start: 0.75rem;
  accent-color: var(--color-accent);
}

.printer-panel .form-status {
  margin-block-start: 0.6rem;
}

.printer-panel .form-error {
  margin-block-start: 0.6rem;
}
</style>
