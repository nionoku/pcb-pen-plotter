/**
 * @fileoverview Генерация web app manifest для vite-plugin-pwa.
 */

import type { ManifestOptions } from 'vite-plugin-pwa';

type ManifestIcon = NonNullable<ManifestOptions['icons']>[number];

interface LocalizedManifest extends Partial<ManifestOptions> {
  description_localized?: Record<string, string>;
}

export function createManifest(base: string): LocalizedManifest {
  const icon = (
    src: string,
    size: string,
    purpose?: ManifestIcon['purpose'],
  ): ManifestIcon => ({
    src,
    sizes: size,
    type: 'image/png',
    ...(purpose ? { purpose } : {}),
  });

  return {
    id: base,
    name: 'PCB Pen Plotter',
    short_name: 'PCB Plotter',
    description: 'A local-first PCB layout editor with SVG and G-code export.',
    lang: 'en',
    dir: 'ltr',
    // Chrome/Edge 148+ resolve *_localized fields; other browsers use the base values.
    description_localized: {
      ru: 'Локальный редактор макета печатной платы с экспортом в SVG и G-code.',
    },
    start_url: base,
    scope: base,
    display: 'standalone',
    background_color: '#f8f9fa',
    theme_color: '#f8f9fa',
    icons: [
      icon('pwa-192x192.png', '192x192'),
      icon('pwa-512x512.png', '512x512'),
      icon('pwa-512x512.png', '512x512', 'maskable'),
      icon('pwa-monochrome-192x192.png', '192x192', 'monochrome'),
      icon('pwa-monochrome-512x512.png', '512x512', 'monochrome'),
    ],
  };
}
