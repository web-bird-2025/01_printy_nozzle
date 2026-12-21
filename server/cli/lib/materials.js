/**
 * Material rate table for the Printynozzle quote CLI.
 *
 * Mirrors the storefront selling rates seeded by migrate_print_rates.sql so a
 * CLI quote matches what the website would charge. Prices are ₹ per gram
 * (GST-inclusive selling rate) and can be overridden per run with
 * `--rate` / `--density`, or wholesale via a `--config` JSON file.
 */

const MATERIALS = {
  pla: {
    label: "PLA",
    pricePerGram: 4.5,
    density: 1.24,
    bestFor: "Prototypes, Decor, Toys",
  },
  "pla-plus": {
    label: "PLA+",
    pricePerGram: 4.5,
    density: 1.24,
    bestFor: "Functional prototypes, Toys",
  },
  "pla-matte": {
    label: "PLA Matte",
    pricePerGram: 6.0,
    density: 1.24,
    bestFor: "Display models, Decor",
  },
  petg: {
    label: "PETG",
    pricePerGram: 5.5,
    density: 1.27,
    bestFor: "Functional parts, Enclosures",
  },
  "petg-hs": {
    label: "PETG HS",
    pricePerGram: 5.5,
    density: 1.27,
    bestFor: "Functional parts, Fast prints",
  },
  asa: {
    label: "ASA",
    pricePerGram: 8.0,
    density: 1.07,
    bestFor: "Outdoor parts, Automotive",
  },
  "tpu-95a": {
    label: "TPU 95A",
    pricePerGram: 10.0,
    density: 1.21,
    bestFor: "Wearables, Gaskets, Flexible parts",
  },
  abs: {
    label: "ABS",
    pricePerGram: 8.0,
    density: 1.04,
    bestFor: "Mechanical parts, Tools",
  },
};

/* Default print-time slabs (₹/hour) — same as site_settings.print_time_slabs. */
const DEFAULT_TIME_SLABS = [
  { min: 0, max: 5, rate: 50 },
  { min: 5, max: 10, rate: 45 },
  { min: 10, max: 20, rate: 40 },
  { min: 20, max: null, rate: 35 },
];

const DEFAULT_HOURS_PER_GRAM = 0.15;
const DEFAULT_GST_RATE = 18;
const DEFAULT_SMOOTH_PER_GRAM = 3;

const normalizeMaterialKey = (key) => {
  const k = String(key || "pla").trim().toLowerCase();
  if (MATERIALS[k]) return k;
  // Accept a few friendly aliases.
  const aliases = {
    "pla+": "pla-plus",
    plamatte: "pla-matte",
    "pla-matte": "pla-matte",
    tpu: "tpu-95a",
    "tpu95a": "tpu-95a",
    "tpu-95a": "tpu-95a",
    petghs: "petg-hs",
    "petg-hs": "petg-hs",
  };
  return aliases[k] || k;
};

/** Merge per-material overrides from a --config file onto the defaults. */
const mergeMaterials = (overrides = {}) => {
  const merged = {};
  for (const [key, base] of Object.entries(MATERIALS)) {
    merged[key] = { ...base, ...(overrides[key] || {}) };
  }
  // Allow config to add entirely new materials too.
  for (const [key, extra] of Object.entries(overrides)) {
    if (!merged[key]) {
      merged[key] = {
        label: key,
        pricePerGram: 0,
        density: 1.24,
        bestFor: "",
        ...extra,
      };
    }
  }
  return merged;
};

const resolveMaterial = (key, overrides = {}, materialsMap = MATERIALS) => {
  const k = normalizeMaterialKey(key);
  const base = materialsMap[k];
  if (!base) {
    throw new Error(
      `Unknown material "${key}". Available: ${Object.keys(materialsMap).join(", ")}`
    );
  }
  const pricePerGram =
    overrides.pricePerGram !== undefined && overrides.pricePerGram !== null
      ? Number(overrides.pricePerGram)
      : base.pricePerGram;
  const density =
    overrides.density !== undefined && overrides.density !== null
      ? Number(overrides.density)
      : base.density;
  return { key: k, ...base, pricePerGram, density };
};

module.exports = {
  MATERIALS,
  DEFAULT_TIME_SLABS,
  DEFAULT_HOURS_PER_GRAM,
  DEFAULT_GST_RATE,
  DEFAULT_SMOOTH_PER_GRAM,
  resolveMaterial,
  normalizeMaterialKey,
  mergeMaterials,
};
