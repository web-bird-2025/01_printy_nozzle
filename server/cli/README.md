# Printynozzle — 3D Print Quote CLI

Price a 3D model from the command line the same way the website does:
**slice it with the real slicer** (Bambu Studio CLI, or PrusaSlicer / OrcaSlicer
fallback), then apply the store's material + print-time rate chart and GST.

This mirrors the "priced by the real slicer" model: the quote comes from the
actual filament grams and print time in the sliced G-code — not a guess.

## Requirements

- Node.js (already required by the server).
- Optional: the free **Bambu Studio** CLI for exact slicer numbers
  (<https://bambulab.com/download>). Make it reachable by putting it on `PATH`
  or setting `BAMBU_STUDIO_BIN` in `server/.env` (see `server/slicer/README.md`).

Without a slicer binary, the CLI falls back to a geometry estimate read from
the mesh (`.STL` / `.OBJ`) using the same shell + infill model as the site.

## Usage

Run from the `server/` folder:

```bash
node cli/printy-quote.js <model.stl|.obj|.3mf|.step> [options]
```

Or via npm scripts:

```bash
npm run quote -- figurine.stl --material petg --infill 30
npm run quote:materials
npm run quote:status
```

### Options

| Option | Description | Default |
| --- | --- | --- |
| `--material <slug>` | `pla`, `pla-plus`, `pla-matte`, `petg`, `petg-hs`, `asa`, `tpu-95a`, `abs` | `pla` |
| `--infill <0-100>` | Infill percentage | `50` |
| `--layer <mm>` | Layer height (`0.12` / `0.16` / `0.20` / `0.28`) | `0.20` |
| `--walls <2\|3\|4>` | Wall loops | `2` |
| `--supports` / `--no-supports` | Enable / disable supports | supports on |
| `--quantity <n>` | Number of copies | `1` |
| `--finish <standard\|smooth>` | Surface finish | `standard` |
| `--gst <percent>` | GST percentage | `18` |
| `--hours-per-gram <n>` | Print hours per gram for the estimate | `0.15` |
| `--smooth-per-gram <n>` | Extra ₹/g for smooth finish | `3` |
| `--color-adjustment <rs>` | Extra colour charge per unit | `0` |
| `--rate <rs/g>` | Override the material ₹/g rate | material default |
| `--density <g/cm3>` | Override the material density | material default |
| `--config <file.json>` | Load custom rates / material overrides | — |
| `--no-slicer` / `--estimate` | Skip the slicer and use the mesh estimate | off |
| `--json` | Print machine-readable JSON | off |
| `--out <file>` | Also write the JSON result to a file | — |
| `--status` | Show slicer availability and profile | — |
| `--materials` | List the material rate chart | — |
| `-h`, `--help` | Show help | — |

### Examples

```bash
# Exact Bambu Studio quote
node cli/printy-quote.js figurine.stl

# Functional part with custom settings
node cli/printy-quote.js bracket.stl --material petg --infill 30 --layer 0.16 --walls 3

# Batch of 10, machine-readable output to a file
node cli/printy-quote.js part.stl --material abs --quantity 10 --out quote.json --json

# Offline estimate without Bambu Studio installed
node cli/printy-quote.js cube.stl --no-slicer
```

## Pricing structure

Final price = **Material charge** + **Printing-time charge** + colour/finish,
with GST handled per component (same as `server/utils/priceCalculator.js`):

```
Material charge  = effective filament grams × ₹/g (material rate, GST-inclusive)
Print-time charge = print time (hours) × hourly slab rate
Colour/finish    = colour adjustment + (smooth finish ₹/g × weight)
GST (18%)        = carved out of the material charge + added on top of the
                   print-time / colour / finish charges
```

- **Exact path (Bambu Studio):** filament grams and print time come straight
  from the sliced G-code (`bambuSlicer.sliceModel`).
- **Estimate path (no slicer):** mesh volume and surface area are read from the
  file, and filament weight uses the shell + infill model in
  `priceCalculator.js` (100%-dense shell scaled by walls, interior by infill).

### Default material rates (₹/gram, GST-inclusive)

| Material | Slug | ₹/g | Density (g/cm³) |
| --- | --- | ---: | ---: |
| PLA | `pla` | 4.50 | 1.24 |
| PLA+ | `pla-plus` | 4.50 | 1.24 |
| PLA Matte | `pla-matte` | 6.00 | 1.24 |
| PETG | `petg` | 5.50 | 1.27 |
| PETG HS | `petg-hs` | 5.50 | 1.27 |
| ASA | `asa` | 8.00 | 1.07 |
| TPU 95A | `tpu-95a` | 10.00 | 1.21 |
| ABS | `abs` | 8.00 | 1.04 |

### Default print-time slabs (₹/hour)

| Hours | ₹/hour |
| --- | ---: |
| 0 – 5 | 50 |
| 5 – 10 | 45 |
| 10 – 20 | 40 |
| 20+ | 35 |

These defaults mirror the rates seeded by `migrate_print_rates.sql` and
`migrate_hourly_rates.sql`. Use `--rate` or a `--config` file to override them
without touching the database.

### `--config` file example

```json
{
  "gst": 18,
  "hoursPerGram": 0.15,
  "smoothPerGram": 3,
  "materials": {
    "pla": { "pricePerGram": 5.0 },
    "petg": { "pricePerGram": 6.0, "density": 1.27 }
  },
  "timeSlabs": [
    { "min": 0, "max": 5, "rate": 50 },
    { "min": 5, "max": 10, "rate": 45 },
    { "min": 10, "max": 20, "rate": 40 },
    { "min": 20, "max": null, "rate": 35 }
  ]
}
```
