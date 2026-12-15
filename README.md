# 🖊️ PCB Pen Plotter

**Version:** `1.5.1`

PCB Pen Plotter is a local-first PCB layout editor that runs entirely in the
browser. Schematics live in the Origin Private File System (OPFS), and layouts
can be exported as standalone SVG or plotter-ready G-code.

## ✨ What It Does

- 📐 Draw board layouts on a snapping grid; board width and height are set in cells and converted to millimeters.
- 🧵 Add traces at any angle, pins, target dots, silkscreen text and jumpers.
- 🧩 Place components from an extensible local library by click or drag.
- 🖊️ Edit global and per-element widths, chamfer corners, align traces and keep
  trace ends attached to pins and component pads.
- 🔎 Run a routing check; paths with unconnected ends or non-branch crossings
  are highlighted in orange dashes.
- 🎯 Place the whole drawing in the center of the board with one click.
- 🎨 Give pins, dots and traces individual colors from a preset palette with pastel
  tones (black and red included) using a dropdown.
- 🏷️ Organize elements into named, colored groups; drag elements between groups,
  and traces, pins and dots inherit the group color unless they have their own.
- 🗂️ Keep the layout and silkscreen layers separate and toggle them for G-code.
- 📄 Download SVG and G-code, copy G-code to the clipboard, or export all layouts
  as `layouts.zip`.
- 🌍 Use the interface in Russian or English; the language is chosen from the
  browser settings, with Russian as the fallback.
- 📲 Install the app as a PWA, work offline and reload when a new version is
  announced.
- 💾 Save every schematic, its settings and its generated files in OPFS — no
  server or account required.

## 🚀 App

The app is published to GitHub Pages at:

**<https://nionoku.github.io/pcb-pen-plotter/>**

### Deployment

Pushing to `main` or `master`, or running the workflow manually, builds the app
with `BASE_PATH=/pcb-pen-plotter/`, copies `index.html` to `404.html` for
client-side routes and deploys `dist/` to GitHub Pages. Enable **Settings →
Pages → Build and deployment → Source → GitHub Actions** once in the repository.
Deployment is handled by
[`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml).

## 🖊️ Editor and G-code

The editor covers the workflow on a single canvas. Traces can consist of
arbitrary segments; **Align** turns them into horizontal and vertical segments,
and corner handles add individual chamfers. A pin placed on a trace splits it and
attaches both parts; traces follow pins and component pads when they move.
Guides mark horizontal, vertical and diagonal alignments while placing;
snapping works to the grid, trace ends, pins, component pads and target dots.

The G-code page exposes marker width, Z offset, draw and lift Z, draw speed,
Y mirroring and layer visibility. It previews the final drawing, recalculates
the code as settings change and offers statistics, download and copy. The
generator compensates for marker width: strokes are split into a center pass and
offset passes at marker pitch, fills are hatched, and pads become rings while
their holes are preserved. Layout and silkscreen can be enabled independently.

Keyboard: `V` select, `L` line, `P` pin, `D` dot, `T` text, `J` jumper, `R`
rotate, `Esc` cancel, `Delete` remove, `Ctrl/Cmd+Z` undo; pan with the middle
button, `Space` while hovering the canvas, or `Cmd/Ctrl` + drag.

PCB Pen Plotter is a drawing and plotting tool, not a full EDA package: it has
no autorouting, netlist extraction or DRC.

## 🧩 Component Library

Each component is a JSON file in [`lib-components/`](lib-components/) named
`<id>.json`. It contains `id`, `name`, `category`, `description`, `sizeMm`,
`svg`, `pins`, `source` and optional `tags`. The first pin is the placement
anchor. The registry loads files automatically with `import.meta.glob`; text
labels in the component SVG are converted to one-line Hershey paths for both
SVG and G-code.

Bundled components:

- **Axial resistor** — 1/4 W, body 6.3 × 2.4 mm, 10.16 mm pitch;
- **Ceramic capacitor** — 5.08 mm pitch, nominal body outline Ø8 mm;
- **DIP-4** — 2.54 mm pitch, 7.62 mm row spacing;
- **ESP32-C3 Super Mini** — 18 × 22.52 mm, 2 × 8 pins, 2.54 mm pitch.

See [`lib-components/`](lib-components/) for all component definitions.

## 🤖 AI Agent Skill

The repository includes the `create-component` skill for coding agents. It
searches for a component specification, generates a JSON definition with an SVG
footprint and pin list, and validates the result with `npm run components:check`.

See
[`.agents/skills/create-component/SKILL.md`](.agents/skills/create-component/SKILL.md)
for the workflow. The skill is repository-local and is not installed into an
agent's global profile.

## 💻 Run Locally

### Requirements

- Node.js 22 LTS (Vite 8 requires Node.js 20.19+ or 22.12+)
- npm

### Development

```bash
git clone <repository-url>
cd pcb-pen-plotter
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

OPFS requires a secure context. `localhost` works; for a custom host use HTTPS.

### Local Production Build

```bash
npm run build
npm run preview
```

`preview` serves the production build locally, including the service worker and
PWA manifest. For a custom subpath:

```bash
BASE_PATH=/pcb-pen-plotter/ npm run build
BASE_PATH=/pcb-pen-plotter/ npm run preview
```

When hosting `dist/` on another static server, configure an SPA fallback to
`index.html` (or copy `index.html` to `404.html`) so direct document URLs work.

### Checks

```bash
npm test
npm run typecheck
npm run lint:all
npm run format:check
npm run components:check
```

## 📲 PWA and Offline

The production build is an installable PWA. The service worker precaches the
app shell and static assets, so the editor keeps working offline; schematics
remain in OPFS. Use **Menu → Add to Home screen** when the browser offers
installation. When a new version is ready, an in-app banner offers **Reload**
to activate the update.

## 💾 Data and OPFS

Schematic data is stored under `pcb-pen-plotter/schematics/<id>/`:

```text
schematic.json   — source of truth: settings, elements and G-code settings
artwork.svg      — generated SVG
plot.gcode       — generated G-code for the current settings
```

Source writes are debounced; generated files follow after changes settle. OPFS
files are private to the origin, and clearing site data deletes the schematics.

## 📜 Credits

Hershey glyphs live in
[`src/shared/lib/hershey/glyphs.json`](src/shared/lib/hershey/glyphs.json); the
required attributions and distribution limits are in
[`src/shared/lib/hershey/NOTICE.md`](src/shared/lib/hershey/NOTICE.md). Component
dimension sources are recorded in the `source` field of each component JSON file.
