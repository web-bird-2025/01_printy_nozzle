#!/usr/bin/env node
"use strict";

/**
 * Printynozzle 3D print quote CLI
 * ===============================
 *
 * Price a 3D model from the command line the same way the storefront does:
 * slice it with the free Bambu Studio CLI (or PrusaSlicer/OrcaSlicer), then
 * apply the store's material + print-time rate chart and GST.
 *
 * If no slicer binary is installed, the CLI falls back to a slicer-style
 * estimate computed from the mesh geometry (.STL / .OBJ) using the same
 * shell + infill weight model as the website.
 *
 * Usage:
 *   node cli/printy-quote.js <model.stl> [options]
 *
 * Examples:
 *   node cli/printy-quote.js figurine.stl
 *   node cli/printy-quote.js part.stl --material petg --infill 30 --layer 0.16
 *   node cli/printy-quote.js bracket.stl --material abs --walls 3 --quantity 10 --json
 *   node cli/printy-quote.js --materials
 *   node cli/printy-quote.js --status
 */

const fs = require("fs");
const path = require("path");

const {
  getSlicerStatus,
  sliceModel,
  BAMBU_PRINTER_LABEL,
  DEFAULT_PROCESS_LABEL,
} = require("../utils/bambuSlicer");
const {
  calculatePrintPrice,
  calculatePrintPriceFromSlicer,
} = require("../utils/priceCalculator");
const {
  MATERIALS,
  DEFAULT_TIME_SLABS,
  DEFAULT_HOURS_PER_GRAM,
  DEFAULT_GST_RATE,
  DEFAULT_SMOOTH_PER_GRAM,
  resolveMaterial,
  mergeMaterials,
} = require("./lib/materials");
const { readGeometry } = require("./lib/geometry");

const APP = "Printynozzle";

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                 */
/* ------------------------------------------------------------------ */

const money = (n) =>
  `Rs. ${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const num = (n, digits = 2) => Number(Number(n || 0).toFixed(digits));

const hoursToHM = (hours) => {
  const h = Number(hours) || 0;
  const whole = Math.floor(h);
  const mins = Math.round((h - whole) * 60);
  if (whole === 0 && mins === 0) return "0 m";
  return `${whole} h ${mins} m`;
};

const humanBytes = (bytes) => {
  const b = Number(bytes) || 0;
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${b} B`;
};

const pad = (label, width = 22) => {
  const s = String(label);
  return s.length >= width ? `${s} ` : s.padEnd(width, " ");
};

const line = (char = "-", width = 64) => char.repeat(width);

/* ------------------------------------------------------------------ */
/* Argument parsing                                                   */
/* ------------------------------------------------------------------ */

const VALUE_FLAGS = {
  material: "material",
  infill: "infill",
  layer: "layer",
  "layer-height": "layer",
  walls: "walls",
  "wall-loops": "walls",
  quantity: "quantity",
  qty: "quantity",
  finish: "finish",
  "surface-finish": "finish",
  gst: "gst",
  "hours-per-gram": "hoursPerGram",
  "smooth-per-gram": "smoothPerGram",
  "color-adjustment": "colorAdjustment",
  rate: "rate",
  density: "density",
  config: "config",
  out: "out",
};

const BOOL_FLAGS = {
  json: "json",
  status: "status",
  materials: "materials",
  help: "help",
  h: "help",
  supports: "supportsOn",
  "no-supports": "supportsOff",
  "no-slicer": "noSlicer",
  estimate: "noSlicer",
  verbose: "verbose",
  v: "verbose",
};

function parseArgs(argv) {
  const opts = {
    file: null,
    material: "pla",
    infill: 50,
    layer: 0.2,
    walls: 2,
    supports: true,
    quantity: 1,
    finish: "standard",
    gst: null,
    hoursPerGram: null,
    smoothPerGram: null,
    colorAdjustment: 0,
    rate: null,
    density: null,
    config: null,
    out: null,
    json: false,
    status: false,
    materials: false,
    help: false,
    noSlicer: false,
    verbose: false,
  };

  const positional = [];

  for (let i = 0; i < argv.length; i += 1) {
    const raw = argv[i];
    if (!raw.startsWith("-")) {
      positional.push(raw);
      continue;
    }

    let key;
    let inlineValue;
    if (raw.startsWith("--")) {
      const body = raw.slice(2);
      const eq = body.indexOf("=");
      key = eq >= 0 ? body.slice(0, eq) : body;
      inlineValue = eq >= 0 ? body.slice(eq + 1) : undefined;
    } else {
      // short flag like -h / -v
      key = raw.slice(1);
    }

    if (BOOL_FLAGS[key]) {
      opts[BOOL_FLAGS[key]] = true;
      continue;
    }

    if (VALUE_FLAGS[key]) {
      let value = inlineValue;
      if (value === undefined) {
        value = argv[i + 1];
        i += 1;
      }
      if (value === undefined) {
        throw new Error(`Missing value for --${key}`);
      }
      opts[VALUE_FLAGS[key]] = value;
      continue;
    }

    throw new Error(`Unknown option: ${raw}`);
  }

  // Normalize booleans / numbers.
  opts.supports = opts.supportsOff ? false : true;
  opts.infill = clamp(parseFloat(opts.infill), 0, 100, 50);
  opts.layer = parseFloat(opts.layer) > 0 ? parseFloat(opts.layer) : 0.2;
  opts.walls = [2, 3, 4].includes(Number(opts.walls)) ? Number(opts.walls) : 2;
  opts.quantity = Math.max(1, parseInt(opts.quantity, 10) || 1);
  opts.finish = opts.finish === "smooth" ? "smooth" : "standard";
  opts.gst = opts.gst !== null ? parseFloat(opts.gst) : null;
  opts.hoursPerGram =
    opts.hoursPerGram !== null ? parseFloat(opts.hoursPerGram) : null;
  opts.smoothPerGram =
    opts.smoothPerGram !== null ? parseFloat(opts.smoothPerGram) : null;
  opts.colorAdjustment = parseFloat(opts.colorAdjustment) || 0;
  opts.rate = opts.rate !== null ? parseFloat(opts.rate) : null;
  opts.density = opts.density !== null ? parseFloat(opts.density) : null;

  opts.file = positional[0] || null;
  return opts;
}

function clamp(value, min, max, fallback) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function loadConfig(configPath) {
  if (!configPath) return null;
  const abs = path.resolve(configPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Config file not found: ${abs}`);
  }
  const raw = fs.readFileSync(abs, "utf8");
  return JSON.parse(raw);
}

/* ------------------------------------------------------------------ */
/* Help / listings                                                    */
/* ------------------------------------------------------------------ */

function printHelp() {
  console.log(`
${APP} · 3D print quote CLI (priced by the real slicer)
${line("=")}

Usage:
  node cli/printy-quote.js <model.stl|.obj|.3mf|.step> [options]
  node cli/printy-quote.js --materials
  node cli/printy-quote.js --status

Options:
  --material <slug>        Material: ${Object.keys(MATERIALS).join(", ")}
                           (default: pla)
  --infill <0-100>         Infill percentage (default: 50)
  --layer <mm>             Layer height, e.g. 0.12 / 0.16 / 0.20 / 0.28 (default: 0.20)
  --walls <2|3|4>          Wall loops (default: 2)
  --supports               Enable supports (default)
  --no-supports            Disable supports
  --quantity <n>           Number of copies (default: 1)
  --finish <standard|smooth>  Surface finish (default: standard)
  --gst <percent>          GST percentage (default: 18)
  --hours-per-gram <n>     Print hours per gram for the estimate (default: 0.15)
  --smooth-per-gram <n>    Extra Rs./g for smooth finish (default: 3)
  --color-adjustment <rs>  Extra colour charge per unit (default: 0)
  --rate <rs/g>            Override the material Rs./g rate
  --density <g/cm3>        Override the material density
  --config <file.json>     Load custom rates (materials / timeSlabs / gst ...)
  --no-slicer, --estimate  Skip Bambu Studio and use the geometry estimate
  --json                   Print machine-readable JSON
  --out <file>             Also write the JSON result to a file
  --status                 Show slicer availability and profile
  --materials              List the material rate chart
  -h, --help               Show this help

How pricing works:
  Material charge  = exact filament grams (from Bambu G-code) x Rs./g
  Print-time charge = exact print hours x hourly slab rate
  GST is added on top of the print-time / colour / finish charges.
  Material rates already include GST.

Install the free slicer for exact numbers (like the website):
  https://bambulab.com/download  (or PrusaSlicer / OrcaSlicer)
  Then set BAMBU_STUDIO_BIN or put it on PATH.
Without a slicer, the CLI still quotes from the mesh geometry (.STL / .OBJ).
`);
}

function printMaterials(opts) {
  const materialsMap = opts.config
    ? mergeMaterials(opts.config.materials)
    : MATERIALS;
  console.log(`
${APP} · Material rate chart (Rs./gram, GST-inclusive)
${line("=")}
${pad("Material", 16)}${pad("Slug", 14)}${pad("Rs./g", 10)}Density  Best for
${line("-")}`);
  for (const [slug, m] of Object.entries(materialsMap)) {
    console.log(
      `${pad(m.label || slug, 16)}${pad(slug, 14)}${pad(
        Number(m.pricePerGram).toFixed(2),
        10
      )}${pad(String(m.density), 9)}${m.bestFor || ""}`
    );
  }
  console.log(`
Time slabs (Rs./hour):
${DEFAULT_TIME_SLABS.map(
  (s) =>
    `  ${s.min}-${s.max === null ? "+" : s.max} h  →  Rs. ${s.rate}/h`
).join("\n")}
`);
}

async function printStatus() {
  const status = await getSlicerStatus();
  console.log(`
${APP} · Slicer status
${line("=")}
${pad("Available")}: ${status.available ? "yes" : "no"}
${pad("Engine")}: ${status.engine || "-"}
${pad("Binary")}: ${status.binary || "-"}
${pad("Version")}: ${status.version || "-"}
${pad("Printer")}: ${status.printer || BAMBU_PRINTER_LABEL}
${pad("Profile")}: ${status.profile || DEFAULT_PROCESS_LABEL}
${status.message ? `\n${status.message}` : ""}
`);
}

/* ------------------------------------------------------------------ */
/* Quote                                                              */
/* ------------------------------------------------------------------ */

async function buildQuote(opts, config) {
  const materialsMap = config?.materials
    ? mergeMaterials(config.materials)
    : MATERIALS;

  const material = resolveMaterial(
    opts.material,
    { pricePerGram: opts.rate, density: opts.density },
    materialsMap
  );

  const gstRate =
    opts.gst ?? (config?.gst !== undefined ? Number(config.gst) : DEFAULT_GST_RATE);
  const hoursPerGram =
    opts.hoursPerGram ??
    (config?.hoursPerGram !== undefined
      ? Number(config.hoursPerGram)
      : DEFAULT_HOURS_PER_GRAM);
  const smoothPerGram =
    opts.smoothPerGram ??
    (config?.smoothPerGram !== undefined
      ? Number(config.smoothPerGram)
      : DEFAULT_SMOOTH_PER_GRAM);
  const timeSlabs = config?.timeSlabs || DEFAULT_TIME_SLABS;

  const settings = {
    material: material.key,
    materialLabel: material.label,
    pricePerGram: material.pricePerGram,
    density: material.density,
    infillDensity: opts.infill,
    layerHeight: opts.layer,
    wallLoops: opts.walls,
    supports: opts.supports,
    quantity: opts.quantity,
    surfaceFinish: opts.finish,
    gstRate,
    hoursPerGram,
    smoothPerGram,
    colorAdjustment: opts.colorAdjustment,
    timeSlabs,
  };

  let slicerInfo = null;
  let sliced = null;
  let slicerReason = null;

  if (!opts.noSlicer) {
    const status = await getSlicerStatus();
    if (!status.available) {
      slicerReason = status.message || "No slicer CLI installed.";
    } else {
      sliced = await sliceModel({
        inputPath: opts.file,
        material: material.key,
        density: material.density,
        infillDensity: opts.infill,
        supports: opts.supports,
        layerHeight: opts.layer,
        wallLoops: opts.walls,
      });
      if (sliced.ok) {
        slicerInfo = {
          source: "bambu",
          engine: sliced.engine,
          printer: sliced.printer || BAMBU_PRINTER_LABEL,
          profile: sliced.profile || DEFAULT_PROCESS_LABEL,
          filamentGrams: sliced.filamentGrams,
          printTimeHours: sliced.printTimeHours,
          supportGrams: opts.supports ? sliced.supportGrams : 0,
          cached: !!sliced.cached,
        };
      } else {
        slicerReason = sliced.error || "Slicer failed.";
      }
    }
  } else {
    slicerReason = "Slicing skipped (--estimate).";
  }

  let pricing;
  let estimate = null;
  let source;

  if (slicerInfo) {
    source = "bambu";
    pricing = calculatePrintPriceFromSlicer({
      filamentGrams: slicerInfo.filamentGrams,
      printTimeHours: slicerInfo.printTimeHours,
      supportGrams: slicerInfo.supportGrams,
      pricePerGram: material.pricePerGram,
      surfaceFinish: opts.finish,
      smoothFinishPerGram: smoothPerGram,
      colorAdjustment: opts.colorAdjustment,
      quantity: opts.quantity,
      gstRate,
      timeSlabs,
      infillDensity: opts.infill,
    });
  } else {
    // Fallback: read the mesh and price with the shell + infill estimator.
    const geometry = readGeometry(opts.file);
    const solidWeight = geometry.volumeCm3 * material.density;
    source = "estimate";
    estimate = {
      format: geometry.format,
      volumeCm3: num(geometry.volumeCm3, 2),
      surfaceAreaCm2: num(geometry.surfaceAreaCm2, 2),
      triangles: geometry.triangles,
      solidWeightGrams: num(solidWeight, 2),
      fileSizeBytes: geometry.fileSizeBytes,
      reason: slicerReason,
    };
    pricing = calculatePrintPrice({
      estimatedWeight: solidWeight,
      pricePerGram: material.pricePerGram,
      infillDensity: opts.infill,
      layerHeightMm: opts.layer,
      wallLoops: opts.walls,
      surfaceFinish: opts.finish,
      smoothFinishPerGram: smoothPerGram,
      colorAdjustment: opts.colorAdjustment,
      quantity: opts.quantity,
      gstRate,
      hoursPerGram,
      timeSlabs,
      density: material.density,
      surfaceAreaCm2: geometry.surfaceAreaCm2,
    });
  }

  return {
    ok: true,
    source,
    file: {
      path: path.resolve(opts.file),
      name: path.basename(opts.file),
    },
    settings,
    slicer: slicerInfo,
    estimate,
    pricing,
  };
}

/* ------------------------------------------------------------------ */
/* Output                                                             */
/* ------------------------------------------------------------------ */

function printQuote(result) {
  const { source, file, settings, slicer, estimate, pricing } = result;
  const perUnitTax = pricing.taxAmount / settings.quantity;
  const unitTotal = pricing.perUnitCost + perUnitTax;

  console.log(`
${APP} · 3D Print Quote
${line("=")}
${pad("File")}: ${file.name}
${pad("Material")}: ${settings.materialLabel} (Rs. ${settings.pricePerGram.toFixed(
    2
  )}/g) · density ${settings.density} g/cm3
${pad("Infill / walls")}: ${settings.infillDensity}% · ${settings.wallLoops} walls
${pad("Layer height")}: ${settings.layerHeight} mm
${pad("Supports")}: ${settings.supports ? "yes" : "no"}
${pad("Finish")}: ${settings.surfaceFinish}
${pad("Quantity")}: ${settings.quantity}
`);

  if (slicer) {
    console.log(`${line("-")}
Slicer · Bambu Studio (exact)
${line("-")}
${pad("Engine")}: ${slicer.engine}${slicer.cached ? " (cached)" : ""}
${pad("Printer")}: ${slicer.printer}
${pad("Profile")}: ${slicer.profile}
${pad("Filament used")}: ${num(slicer.filamentGrams)} g
${pad("Supports")}: ${num(slicer.supportGrams)} g
${pad("Print time")}: ${hoursToHM(slicer.printTimeHours)} (${num(
      slicer.printTimeHours
    )} h)
`);
  } else {
    console.log(`${line("-")}
Estimator · from mesh geometry (no slicer installed)
${line("-")}
${pad("Format")}: ${estimate.format}
${pad("Mesh volume")}: ${estimate.volumeCm3} cm3
${pad("Surface area")}: ${estimate.surfaceAreaCm2} cm2
${pad("Triangles")}: ${estimate.triangles}
${pad("Solid weight")}: ${estimate.solidWeightGrams} g
${pad("Effective filament")}: ${num(pricing.effectiveWeight)} g
${pad("Print time (est.)")}: ${hoursToHM(pricing.printTimeHours)}
${estimate.reason ? `\nNote: ${estimate.reason}` : ""}
`);
  }

  console.log(`${line("-")}
Price breakdown (per unit)
${line("-")}
${pad("Material (incl. GST)")}: ${money(pricing.materialCost)}
${pad(`Print time (${num(pricing.printTimeHours)} h @ Rs.${num(
    pricing.timeRate
  )}/h)`)}: ${money(pricing.timeCost)}
${pad("Colour / finish")}: ${money(pricing.colorCost + pricing.finishCost)}
${pad("Taxable value")}: ${money(pricing.perUnitCost)}
${pad(`GST (${settings.gstRate}%)`)}: ${money(perUnitTax)}
${pad("Unit total (incl. GST)")}: ${money(unitTotal)}
`);

  if (settings.quantity > 1) {
    console.log(`${line("-")}
Order total (x${settings.quantity})
${line("-")}
${pad("Subtotal (pre-GST)")}: ${money(pricing.subtotal)}
${pad("GST")}: ${money(pricing.taxAmount)}
${pad("Grand total (incl. GST)")}: ${money(pricing.totalAmount)}
`);
  } else {
    console.log(`${line("=")}
TOTAL: ${money(pricing.totalAmount)} (GST included)
`);
  }

  console.log(
    `Pricing source: ${
      source === "bambu"
        ? "Bambu Studio slice (exact filament + time)"
        : "geometry estimate (install Bambu Studio for exact numbers)"
    }\n`
  );
}

/* ------------------------------------------------------------------ */
/* Main                                                               */
/* ------------------------------------------------------------------ */

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}\n`);
    printHelp();
    process.exitCode = 1;
    return;
  }

  if (opts.help) {
    printHelp();
    return;
  }

  let config = null;
  try {
    config = loadConfig(opts.config);
  } catch (err) {
    console.error(`Config error: ${err.message}`);
    process.exitCode = 1;
    return;
  }

  if (opts.status) {
    await printStatus();
    return;
  }

  if (opts.materials) {
    printMaterials(opts);
    return;
  }

  if (!opts.file) {
    console.error("Error: no model file provided.\n");
    printHelp();
    process.exitCode = 1;
    return;
  }

  if (!fs.existsSync(opts.file)) {
    console.error(`Error: file not found: ${path.resolve(opts.file)}`);
    process.exitCode = 1;
    return;
  }

  try {
    const result = await buildQuote(opts, config);

    if (opts.json || opts.out) {
      const json = JSON.stringify(result, null, 2);
      if (opts.out) {
        fs.writeFileSync(path.resolve(opts.out), json, "utf8");
        if (!opts.json) {
          console.error(`JSON written to ${path.resolve(opts.out)}`);
        }
      }
      if (opts.json) {
        console.log(json);
      }
    }

    if (!opts.json) {
      printQuote(result);
    }
  } catch (err) {
    console.error(`Quote failed: ${err.message}`);
    process.exitCode = 1;
  }
}

main();
