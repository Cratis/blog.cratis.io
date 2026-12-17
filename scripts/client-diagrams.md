# Client diagrams

`one-delivery-three-arrivals` and `what-checked-means` each pair a `.diagram.json`
master with a lossless `.background.png`. The background is the original artwork
with only the obsolete client text removed. The label is editable; the rest of
the artwork is not a vector source. The PNG alongside the master is the rendered
image that the blog uses.

The labels follow [Chronicle's client comparison](https://www.cratis.io/chronicle/clients/where-the-clients-differ/):
[delivery identity](https://www.cratis.io/chronicle/clients/where-the-clients-differ/#delivery-identity)
for Part 4 and [expecting no matching event](https://www.cratis.io/chronicle/clients/where-the-clients-differ/#expecting-no-matching-event)
for Part 5. Keep each label and its post's image alt text in sync.

## Render and check

Use Node 22 on Linux x64, the repository lockfile, and the bundled Inter Bold
font ([SIL OFL 1.1](../src/assets/fonts/OFL.txt)). Run from the repository root:

```sh
npm ci
node scripts/render-client-diagrams.mjs --write
node scripts/render-client-diagrams.mjs --check
node --test scripts/render-client-diagrams.test.mjs
```

On a different host, use the same Linux x64 renderer rather than overwriting the
committed pixels with a different font stack:

```sh
docker run --rm --platform linux/amd64 -v "$PWD:/w" -w /w node:22 bash -c \
  'npm ci && node scripts/render-client-diagrams.mjs --write && node scripts/render-client-diagrams.mjs --check && node --test scripts/render-client-diagrams.test.mjs'
```

`--write` reads the two masters, their backgrounds, and the bundled font. It
writes only the two named post images. `--check` makes no writes; it compares
decoded RGBA to a fresh render, rejects any output difference outside the label
rectangle, and checks the corresponding alt text. Neither mode needs history.
These are authoring commands, not site build hooks.

To change a label, measure its natural single-line ink with the pinned renderer,
then record a fixed font size, ink rectangle, and integer placement in its
master. Keep at least 16 source pixels of padding from the chip interior and
70% of the original glyph height. For these two chips, leave at least 40 px on
each side so the labels do not crowd the border. Center the result in the
original chip; never resize the artwork, repaint its border, or expand the
erase mask. If the label cannot fit, revisit the wording or design rather than
forcing a fit.

## Original recovery and calibration

Use these commands only when recovering or auditing the original artwork, in a
checkout with the original commit and blobs recorded in the masters:

```sh
node scripts/render-client-diagrams.mjs --measure
node scripts/render-client-diagrams.mjs --reconstruct-backgrounds
```

`--measure` reports exact decoded geometry and RGBA samples without writes.
`--reconstruct-backgrounds` refuses to overwrite either background. It paints
only the recorded erase rectangle, decodes the resulting PNG to check lossless
encoding, and verifies the frozen background hash before writing. The historical
PNG and reconstructed background have zero differing decoded pixels outside the
erase rectangle. The rendered PNG and its background have zero differing decoded
pixels outside the label rectangle.

All rectangles are half-open `[left, top, width, height]` in the 3200 × 2400
source canvas. The Part 5 erase mask extends one row below the full-width,
corner-free core. It is still inside the chip's actual interior on that row;
checking the per-row edges preserves all corner and border pixels.

| Diagram | Chip | Erase mask | Label rectangle | Inter Bold at 72 dpi | Interior padding (left / right) |
| --- | --- | --- | --- | --- | --- |
| One delivery, three arrivals | `[2200,1280,920,300]` | `[2416,1388,495,79]` | `[2254,1392,812,75]` | 79 pt | 50 / 50 px |
| What checked means | `[1660,1360,1400,180]` | `[1848,1408,1032,97]` | `[1715,1402,1290,96]` | 100 pt | 51 / 51 px |

The bundled-font witness at 80 pt measured 825 × 75 visible pixels; without
`fontfile`, the fallback raster was 1005 × 78.

Authoritative calibration: `node:22`, Node 22.24.0 on Linux x64; Sharp 0.34.5,
libvips 8.17.3, Pango 1.57.0, fontconfig 2.17.1, FreeType 2.14.1, HarfBuzz
12.1.0, FriBidi 1.0.16, Cairo 1.18.4, PNG 1.6.50, and zlib-ng 2.2.5.
The SHA-256 values were:

- `src/assets/fonts/Inter.ttf`: `29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031`
- `package-lock.json`: `de964f630c308fbf721b1541acada71b6e033ecc8c3fb5c2d673f3db75176aec`
