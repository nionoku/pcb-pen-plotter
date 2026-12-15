---
name: create-component
description: Research an electronic component's specification online and add or update its SVG footprint in the PCB Pen Plotter component library. Use when the user asks to add a resistor, capacitor, DIP, IC, module, connector, or another component to the library.
---

# Add a component to the library

The component library is a folder of SVG groups measured in millimetres. Every file in `src/entities/component/lib/catalog/` is registered automatically, and the same markup is used by the palette, the editor canvas, the exported SVG, and the G-code generator.

## 1. Research the specification

- Identify the exact part and package. Use web search to find the manufacturer's datasheet or a reliable mechanical drawing. Do not rely on memory for dimensions.
- Extract and record:
  - PCB or module width and height;
  - pin count, pitch, and row spacing;
  - pad outer diameter and hole diameter;
  - pin-1, polarity, or notch position;
  - connector or antenna position when relevant.
- Prefer the manufacturer's PDF. Save the source title and URL for the `source` field.
- If sources disagree, choose the value that best matches the package and state the assumption in `description`. Never silently invent dimensions.

## 2. Create the catalog file

Create one file:

`src/entities/component/lib/catalog/<kebab-case-id>.ts`

Use this shape (the example is valid):

```ts
import {
  padRingMarkup,
  silkRectMarkup,
  silkTextMarkup,
} from '@/shared/lib/pcb-markup';
import type { ComponentDefinition } from '../../model/types';

const example: ComponentDefinition = {
  id: 'example-2-pin',
  name: 'Example 2-pin',
  category: 'passive',
  description: 'Шаг выводов 5,08 мм, корпус 6 × 3 мм, площадки Ø1,6/0,8 мм.',
  sizeMm: { widthMm: 7, heightMm: 4 },
  svg: `<g>
    ${padRingMarkup(0.8, 2, 1.6, 0.8)}
    ${padRingMarkup(6.2, 2, 1.6, 0.8)}
    ${silkRectMarkup(1.6, 0.9, 3.8, 2.2, 0.18, 0.2)}
    ${silkTextMarkup('EX', { x: 3.5, y: 2, sizeMm: 1.2, strokeWidthMm: 0.16 })}
  </g>`,
  source: {
    title: 'Manufacturer datasheet — package drawing',
    url: 'https://example.com/datasheet.pdf',
  },
  tags: ['through-hole'],
};

export default example;
```

- `id` is unique kebab-case and matches the filename. `category` is one of `passive`, `ic`, `module`, `connector`, `other`.
- `name` is the short display name. The UI is Russian; part numbers such as `DIP-4` stay as-is.
- `description` states the key dimensions and any assumptions.
- `source` is required. Record the real title and URL you used for the research.
- `sizeMm` must cover the whole group. The validation tests check that geometry stays inside `[0, width] × [0, height]`.
- `svg` is one `<g>` in millimetres, with the origin at the top-left. The renderer adds placement and rotation transforms. Do not include `<svg>`, `<style>`, IDs, `<text>`, `<image>`, `<use>`, gradients, clip paths, or embedded CSS.
- Use helpers from `src/shared/lib/pcb-markup.ts`:
  - `padRingMarkup(cx, cy, outerDiameter, holeDiameter)` for copper pads and rings;
  - `silkRectMarkup`, `silkCircleMarkup`, `silkLineMarkup`, `silkPathMarkup`, `silkDotMarkup` for silkscreen;
  - `silkTextMarkup(text, { x, y, sizeMm, strokeWidthMm, anchor, rotationDeg })` for labels. It converts text to single-stroke Hershey paths, so text matches the G-code.
- Allowed SVG elements and attributes: `g`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `path` (M/L/H/V/C/S/Q/T/A/Z), `transform` with translate/scale/rotate/matrix, and `fill-rule` nonzero/evenodd. Explicit paint modes are required (`fill="none"` for strokes or `fill="currentColor"` for fills), as produced by the helpers.

## 3. Registration and verification

- Do not edit a registry. `src/entities/component/model/registry.ts` imports every file in `catalog/` with `import.meta.glob`.
- Validate with:

  ```bash
  npm run components:check
  npm test
  npm run lint
  npm run build
  ```

- If possible, run the app and check the palette preview, placement on the canvas, and the generated G-code.
- When updating an existing component, keep its `id` so placed instances keep working. Report any dimension change.

## Existing examples

- `resistor-axial.ts` — 1/4 W axial resistor;
- `capacitor-ceramic.ts` — ceramic disc capacitor;
- `dip-4.ts` — DIP-4 package;
- `esp32-c3-super-mini.ts` — ESP32-C3 Super Mini module.

Finish by reporting the new file, the source URL, the dimensions used, and any assumptions.
