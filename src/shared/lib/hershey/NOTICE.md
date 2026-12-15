# Hershey font data

`glyphs.json` contains normalised stroke glyphs derived from the Hershey Fonts.

The Hershey Fonts were originally created by Dr. A. V. Hershey while working at the
U.S. National Bureau of Standards. The format of the font data was originally created
by James Hurt, Cognition, Inc., 900 Technology Park Drive, Billerica, MA 01821.

The data in this project was assembled from:

- the Latin single-stroke `futural` glyphs from
  [tinkerator/hershey](https://github.com/tinkerator/hershey), which redistributes the
  Hershey fonts from the original distribution at
  <https://emergent.unpythonic.net/software/hershey>;
- the Cyrillic glyph set and its U+0410-based ordering from KiCad's
  [`HersheyCyrillic.h`](https://gitlab.com/kicad/code/kicad/-/blob/cffe0cfcaa0270c13d5f9e2678863c2f32804238/include/HersheyCyrillic.h).

Modifications made for this application: coordinates were normalised to the height of
the capital letter, glyphs were converted to JSON polylines, and `Ё`/`ё` were composed
from the `Е`/`е` glyphs with dots.

The original Hershey font distribution carries the following use restriction:

1. The Hershey Fonts were originally created by Dr. A. V. Hershey while working at the
   U.S. National Bureau of Standards.
2. The format of the Font data in this distribution was originally created by James
   Hurt, Cognition, Inc., 900 Technology Park Drive, Billerica, MA 01821.

The data is not distributed in the NTIS format.
