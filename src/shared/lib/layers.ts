/**
 * @fileoverview Состав слоёв, выводимых в SVG и G-code.
 */

export const SCHEMATIC_LAYER_IDS = ['layout', 'silkscreen'] as const;

export type SchematicLayerId = (typeof SCHEMATIC_LAYER_IDS)[number];

export type SchematicLayerVisibility = Record<SchematicLayerId, boolean>;

export const ALL_SCHEMATIC_LAYERS_VISIBLE: Readonly<SchematicLayerVisibility> =
  {
    layout: true,
    silkscreen: true,
  };

export function createDefaultLayerVisibility(): SchematicLayerVisibility {
  return { ...ALL_SCHEMATIC_LAYERS_VISIBLE };
}
