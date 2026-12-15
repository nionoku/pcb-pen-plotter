---
name: create-component
description: Research an electronic component's specification online and add or update its JSON component definition and SVG footprint in the PCB Pen Plotter library. Use when the user asks to add a resistor, capacitor, DIP, IC, module, connector, or another component to the library.
---

# Add a component to the library

The component library is a folder of JSON component definitions at the project root: `lib-components/`. Each `<id>.json` file contains pin metadata and a ready-to-use SVG group measured in millimetres. The registry loads every JSON file automatically, and the same markup and pin metadata are used by the palette, the editor canvas, the exported SVG, and the G-code generator.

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

## 2. Create the component JSON file

Create one file:

`lib-components/<kebab-case-id>.json`

The example below is a valid component definition. The pad rings are already present in `svg`; when authoring a real component, generate that markup with the repository helpers and paste it into the JSON string. Its `<text>` element is a label that the registry converts to a single-stroke path at load.

```json
{
  "id": "example-2-pin",
  "name": "Example 2-pin",
  "category": "passive",
  "description": "Шаг выводов 5,4 мм, корпус 6 × 3 мм, площадки Ø1,6/0,8 мм.",
  "sizeMm": {
    "widthMm": 7,
    "heightMm": 4
  },
  "svg": "<g>\n    <circle class=\"pcb-layer-layout\" cx=\"0.8\" cy=\"2\" r=\"0.6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"0.4\"/>\n    <circle class=\"pcb-layer-layout\" cx=\"6.2\" cy=\"2\" r=\"0.6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"0.4\"/>\n    <rect class=\"pcb-layer-silk\" x=\"1.6\" y=\"0.9\" width=\"3.8\" height=\"2.2\" rx=\"0.2\" ry=\"0.2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"0.18\"/>\n    <text class=\"pcb-layer-silk\" x=\"3.5\" y=\"2.6\" font-size=\"1.2\" text-anchor=\"middle\" stroke-width=\"0.16\" fill=\"none\" stroke=\"currentColor\">EX</text>\n  </g>",
  "pins": [
    {
      "id": "1",
      "x": 0.8,
      "y": 2,
      "padDiameterMm": 1.6,
      "holeDiameterMm": 0.8
    },
    {
      "id": "2",
      "x": 6.2,
      "y": 2,
      "padDiameterMm": 1.6,
      "holeDiameterMm": 0.8
    }
  ],
  "source": {
    "title": "Manufacturer datasheet — package drawing",
    "url": "https://example.com/datasheet.pdf"
  },
  "tags": ["through-hole"]
}
```

- `id` is unique kebab-case and must equal the filename without `.json`. `category` is one of `passive`, `ic`, `module`, `connector`, `other`.
- `name` is the short display name. The UI is Russian; part numbers such as `DIP-4` stay as-is.
- `description` states the key dimensions and any assumptions.
- `source` is required and its URL must be `http(s)`. Record the real title and URL you used for the research.
- `sizeMm` must cover the whole group. The validation tests check that geometry stays inside `[0, width] × [0, height]`.
- `svg` is a JSON string containing one `<g>` in millimetres, with the origin at the top-left. It must already include the pad rings for `pins`. It may contain simple `<text>` elements for silkscreen labels; the registry converts them to single-stroke Hershey paths at load. Text uses `x`, `y` (SVG baseline in mm), `font-size` (cap height for the single-stroke conversion), `text-anchor` (`start`, `middle`, or `end`), and optional `stroke-width` (default 0.2). `transform`, `dx`/`dy`, `tspan`, and baseline shifts on text are not supported; `fill`/`stroke` styling on `<text>` is ignored because the result is always a silk stroke. The renderer adds placement and rotation transforms. Do not include `<svg>`, `<style>`, IDs, `<image>`, `<use>`, gradients, clip paths, or embedded CSS. Newlines and quotes inside the string are JSON-escaped, as in the example.
- `tags` is optional; when present it is an array of strings.

### Pin metadata

Every connectable pad must be listed in `pins`:

- `x`/`y` — pad centre in the component's local millimetres;
- `padDiameterMm` — outer pad diameter;
- `holeDiameterMm` — drill diameter, or `0` for a solid surface-mount pad;
- `id` — unique string within the component.

The array is used for line snapping, trace attachment and trace clipping. A trace snaps to each pin centre, and its centreline is trimmed at `holeDiameterMm / 2`: the line meets the drill hole with a flat end, overlaps the pad ring and does not cover the hole. A trace end that lands on a pin centre is bound to that pin, so moving or rotating the component drags the connected trace with it; a line crossing a pin centre is split there. The app validates this array at load, but it does not rebuild pad markup from it. The stored `svg` must already contain matching pad rings; when authoring, generate them with `pinsMarkup(pins)` and keep both representations in sync.

The **first pin in the array is the placement anchor**: clicking or dropping a component puts that pin under the pointer and snaps it to the grid when Snap to grid is enabled. Order the array with the desired origin pin first (normally pin 1).

The markup helpers live in `src/shared/lib/pcb-markup.ts` and `src/entities/component/lib/pins-markup.ts`. Pads are rings in the layout colour produced by `pinsMarkup`; silkscreen outlines, polarity marks, and other non-text shapes use `silkRectMarkup`, `silkCircleMarkup`, `silkLineMarkup`, `silkPathMarkup`, and `silkDotMarkup`. Text is stored as `<text>` and converted to single-stroke Hershey paths when the component is loaded. You can run the shape helpers in a temporary script or test and paste the generated markup into the JSON; only the JSON file belongs in the library.

Allowed SVG elements: `g`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `path` (M/L/H/V/C/S/Q/T/A/Z), and simple `text` as described above. Shape `transform` supports translate/scale/rotate/matrix; `fill-rule` is nonzero/evenodd. Explicit paint modes are required (`fill="none"` for strokes or `fill="currentColor"` for fills), as produced by the helpers.

## 3. Registration and verification

- Do not edit a registry. `src/entities/component/model/registry.ts` loads every `lib-components/*.json` with `import.meta.glob`, validates the fields on load, and converts simple `<text>` labels to Hershey paths. The filename without `.json` must equal `id`.
- Validate with:

  ```bash
  npm run components:check
  npm test
  npm run lint
  npm run build
  ```

- If possible, run the app and check the palette preview, placement on the canvas, snapping a trace to a component pin, moving the component to confirm the trace follows, and the generated G-code.
- When updating an existing component, keep its `id` so placed instances keep working. Report any dimension change.

## Existing examples

- `lib-components/resistor-axial.json` — 1/4 W axial resistor;
- `lib-components/capacitor-ceramic.json` — ceramic disc capacitor;
- `lib-components/dip-4.json` — DIP-4 package;
- `lib-components/esp32-c3-super-mini.json` — ESP32-C3 Super Mini module.

Finish by reporting the new JSON file, the source URL, the dimensions used, the pin count, and any assumptions.
