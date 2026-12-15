/**
 * @fileoverview Готовые цвета для пинов, точек и трасс.
 */

export const ELEMENT_COLOR_PRESETS = [
  { id: 'black', value: '#757570' },
  { id: 'red', value: '#f28b82' },
  { id: 'orange', value: '#f6b26b' },
  { id: 'yellow', value: '#f9e79f' },
  { id: 'green', value: '#a8d5a2' },
  { id: 'blue', value: '#a3c9e9' },
  { id: 'purple', value: '#c8b6e8' },
] as const;

export type ElementColor = (typeof ELEMENT_COLOR_PRESETS)[number]['id'];

export function isElementColor(value: unknown): value is ElementColor {
  return (
    typeof value === 'string' &&
    ELEMENT_COLOR_PRESETS.some(preset => preset.id === value)
  );
}

export function elementColorValue(
  color: ElementColor | undefined,
): string | undefined {
  return color
    ? ELEMENT_COLOR_PRESETS.find(preset => preset.id === color)?.value
    : undefined;
}

export function resolveElementColor(
  color: ElementColor | undefined,
  groupId: string | undefined,
  groups: readonly { id: string; color?: ElementColor }[],
): ElementColor | undefined {
  if (color) {
    return color;
  }
  if (!groupId) {
    return undefined;
  }
  return groups.find(group => group.id === groupId)?.color;
}
