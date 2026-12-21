/**
 * Minimal mesh geometry reader for the quote CLI.
 *
 * Reads STL (binary + ASCII) and OBJ files and returns the raw mesh volume and
 * surface area. This is only used as a FALLBACK when Bambu Studio / PrusaSlicer
 * is not installed, so the CLI can still produce a slicer-style estimate using
 * the same shell + infill model as the website (priceCalculator.js).
 *
 * Assumes the model is in millimetres (the 3D-printing standard).
 *
 * Returns { volumeMm3, surfaceAreaMm2, triangles, format }.
 */

const fs = require("fs");
const path = require("path");

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (a) => Math.sqrt(dot(a, a));

/** Signed volume of the tetrahedron (origin, v0, v1, v2). */
const tetraVolume = (v0, v1, v2) => dot(v0, cross(v1, v2)) / 6;

/** Triangle area = ½ · |(v1−v0) × (v2−v0)|. */
const triangleArea = (v0, v1, v2) =>
  0.5 * length(cross(sub(v1, v0), sub(v2, v0)));

class MeshAccumulator {
  constructor() {
    this.volumeMm3 = 0;
    this.surfaceAreaMm2 = 0;
    this.triangles = 0;
  }
  addTriangle(v0, v1, v2) {
    this.volumeMm3 += tetraVolume(v0, v1, v2);
    this.surfaceAreaMm2 += triangleArea(v0, v1, v2);
    this.triangles += 1;
  }
  result(format) {
    return {
      volumeMm3: Math.abs(this.volumeMm3),
      surfaceAreaMm2: this.surfaceAreaMm2,
      triangles: this.triangles,
      format,
    };
  }
}

/* ------------------------------ STL ---------------------------------- */

function parseBinaryStl(buffer, triangleCount) {
  const acc = new MeshAccumulator();
  let off = 84; // 80-byte header + 4-byte count
  for (let i = 0; i < triangleCount; i += 1) {
    // Skip the 3 normal floats (12 bytes), then read 3 vertices (36 bytes).
    const base = off + 12;
    const v0 = [
      buffer.readFloatLE(base),
      buffer.readFloatLE(base + 4),
      buffer.readFloatLE(base + 8),
    ];
    const v1 = [
      buffer.readFloatLE(base + 12),
      buffer.readFloatLE(base + 16),
      buffer.readFloatLE(base + 20),
    ];
    const v2 = [
      buffer.readFloatLE(base + 24),
      buffer.readFloatLE(base + 28),
      buffer.readFloatLE(base + 32),
    ];
    acc.addTriangle(v0, v1, v2);
    off += 50; // 12 floats (48) + 2-byte attribute count
  }
  return acc.result("stl-binary");
}

function parseAsciiStl(text) {
  const acc = new MeshAccumulator();
  const re = /vertex\s+(-?[\d.eE+]+)\s+(-?[\d.eE+]+)\s+(-?[\d.eE+]+)/g;
  const verts = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    verts.push([Number(m[1]), Number(m[2]), Number(m[3])]);
  }
  for (let i = 0; i + 2 < verts.length; i += 3) {
    acc.addTriangle(verts[i], verts[i + 1], verts[i + 2]);
  }
  return acc.result("stl-ascii");
}

function parseStl(buffer) {
  if (buffer.length >= 84) {
    const count = buffer.readUInt32LE(80);
    const expected = 84 + count * 50;
    // Exact size match is a strong binary signal (ASCII STLs never match).
    if (count > 0 && expected === buffer.length) {
      return parseBinaryStl(buffer, count);
    }
  }
  return parseAsciiStl(buffer.toString("utf8"));
}

/* ------------------------------ OBJ ---------------------------------- */

function parseObj(text) {
  const acc = new MeshAccumulator();
  const vertices = [];
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const parts = trimmed.split(/\s+/);
    if (parts[0] === "v" && parts.length >= 4) {
      vertices.push([Number(parts[1]), Number(parts[2]), Number(parts[3])]);
    } else if (parts[0] === "f" && parts.length >= 4) {
      // Face indices are 1-based; may be v, v/vt, v//vn, v/vt/vn.
      const idx = [];
      for (let i = 1; i < parts.length; i += 1) {
        const raw = parts[i].split("/")[0];
        const n = parseInt(raw, 10);
        if (Number.isFinite(n)) {
          idx.push(n > 0 ? n - 1 : vertices.length + n);
        }
      }
      // Fan triangulation for polygons (quads, ngons).
      for (let i = 1; i + 1 < idx.length; i += 1) {
        const a = vertices[idx[0]];
        const b = vertices[idx[i]];
        const c = vertices[idx[i + 1]];
        if (a && b && c) acc.addTriangle(a, b, c);
      }
    }
  }
  return acc.result("obj");
}

/* ------------------------------ API ---------------------------------- */

/**
 * Read a model file and return geometry stats in printer units.
 * @returns {{ volumeCm3:number, surfaceAreaCm2:number, triangles:number, format:string, fileSizeBytes:number }}
 */
function readGeometry(filePath) {
  const buffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  let stats;
  if (ext === ".obj") {
    stats = parseObj(buffer.toString("utf8"));
  } else if (ext === ".stl") {
    stats = parseStl(buffer);
  } else {
    throw new Error(
      `Unsupported model format "${ext}". The offline estimator reads .STL and .OBJ; install Bambu Studio to slice .3MF / .STEP.`
    );
  }
  if (!stats.triangles || stats.volumeMm3 <= 0) {
    throw new Error("Could not read a closed mesh (0 triangles or 0 volume).");
  }
  return {
    volumeCm3: stats.volumeMm3 / 1000,
    surfaceAreaCm2: stats.surfaceAreaMm2 / 100,
    triangles: stats.triangles,
    format: stats.format,
    fileSizeBytes: buffer.length,
  };
}

module.exports = { readGeometry };
