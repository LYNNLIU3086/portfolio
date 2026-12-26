// EstroSculpt field worker: evaluates the density field (port of the Blender node group
// "EstroSculpt_Field") on a slab of the grid, and per-vertex darkness + cavity occlusion.
// Coordinates are Blender's (Z up).

// ---------- Perlin noise (improved), fixed permutation ----------
const PERM = new Uint8Array(512);
(function () {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let s = 1234567;
  for (let i = 255; i > 0; i--) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const j = s % (i + 1);
    const t = p[i]; p[i] = p[j]; p[j] = t;
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
})();
function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
function grad(h, x, y, z) {
  const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z);
  return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
}
function pnoise(x, y, z) {
  const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
  const X = fx & 255, Y = fy & 255, Z = fz & 255;
  x -= fx; y -= fy; z -= fz;
  const u = fade(x), v = fade(y), w = fade(z);
  const A = PERM[X] + Y, AA = PERM[A] + Z, AB = PERM[A + 1] + Z;
  const B = PERM[X + 1] + Y, BA = PERM[B] + Z, BB = PERM[B + 1] + Z;
  const l = (a, b, t) => a + t * (b - a);
  return l(l(l(grad(PERM[AA] & 15, x, y, z), grad(PERM[BA] & 15, x - 1, y, z), u),
             l(grad(PERM[AB] & 15, x, y - 1, z), grad(PERM[BB] & 15, x - 1, y - 1, z), u), v),
           l(l(grad(PERM[AA + 1] & 15, x, y, z - 1), grad(PERM[BA + 1] & 15, x - 1, y, z - 1), u),
             l(grad(PERM[AB + 1] & 15, x, y - 1, z - 1), grad(PERM[BB + 1] & 15, x - 1, y - 1, z - 1), u), v), w);
}
// Blender-style fractal noise, returns ~[-1,1]
function fbm(x, y, z, detail, rough) {
  let sum = 0, amp = 1, maxamp = 0, f = 1;
  const n = Math.floor(detail);
  for (let i = 0; i <= n; i++) {
    sum += amp * pnoise(x * f, y * f, z * f);
    maxamp += amp; amp *= rough; f *= 2;
  }
  const rmd = detail - n;
  if (rmd > 0.001) {
    const s2 = sum + amp * pnoise(x * f, y * f, z * f);
    return (1 - rmd) * (sum / maxamp) + rmd * (s2 / (maxamp + amp));
  }
  return sum / maxamp;
}
// Noise Texture: Factor (0..1) and Color (3 channels)
const OFF1 = [17.3, 41.9, 5.7], OFF2 = [63.1, 9.4, 28.6], DOFF = [101.7, 33.3, 71.9];
function noiseFac(x, y, z, scale, detail, rough, distortion) {
  x *= scale; y *= scale; z *= scale;
  if (distortion > 0) {
    const dx = pnoise(x + DOFF[0], y, z) * distortion, dy = pnoise(x, y + DOFF[1], z) * distortion, dz = pnoise(x, y, z + DOFF[2]) * distortion;
    x += dx; y += dy; z += dz;
  }
  return 0.5 + 0.5 * fbm(x, y, z, detail, rough);
}
function noiseColor(out, x, y, z, scale, detail, rough, distortion) {
  x *= scale; y *= scale; z *= scale;
  if (distortion > 0) {
    const dx = pnoise(x + DOFF[0], y, z) * distortion, dy = pnoise(x, y + DOFF[1], z) * distortion, dz = pnoise(x, y, z + DOFF[2]) * distortion;
    x += dx; y += dy; z += dz;
  }
  out[0] = 0.5 + 0.5 * fbm(x, y, z, detail, rough);
  out[1] = 0.5 + 0.5 * fbm(x + OFF1[0], y + OFF1[1], z + OFF1[2], detail, rough);
  out[2] = 0.5 + 0.5 * fbm(x + OFF2[0], y + OFF2[1], z + OFF2[2], detail, rough);
  return out;
}

// ---------- Voronoi ----------
function hash3(i, j, k, out) {
  let h = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  out[0] = (h >>> 0) / 4294967296;
  h = Math.imul(h ^ 0x9e3779b9, 2246822519); h ^= h >>> 15;
  out[1] = (h >>> 0) / 4294967296;
  h = Math.imul(h ^ 0x85ebca6b, 3266489917); h ^= h >>> 16;
  out[2] = (h >>> 0) / 4294967296;
  return out;
}
const HB = [0, 0, 0];
function voronoiF1(x, y, z) {
  const cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z);
  let best = 1e9;
  for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    hash3(cx + i, cy + j, cz + k, HB);
    const dx = cx + i + HB[0] - x, dy = cy + j + HB[1] - y, dz = cz + k + HB[2] - z;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}
const VX = new Float64Array(27 * 3);
function voronoiEdge(x, y, z) {
  const cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z);
  let best = 1e9, bi = 0, n = 0;
  for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    hash3(cx + i, cy + j, cz + k, HB);
    const dx = cx + i + HB[0] - x, dy = cy + j + HB[1] - y, dz = cz + k + HB[2] - z;
    VX[n * 3] = dx; VX[n * 3 + 1] = dy; VX[n * 3 + 2] = dz;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < best) { best = d; bi = n; }
    n++;
  }
  const ax = VX[bi * 3], ay = VX[bi * 3 + 1], az = VX[bi * 3 + 2];
  let minD = 8;
  for (let m = 0; m < 27; m++) {
    if (m === bi) continue;
    const bx = VX[m * 3], by = VX[m * 3 + 1], bz = VX[m * 3 + 2];
    let px = bx - ax, py = by - ay, pz = bz - az;
    const l2 = px * px + py * py + pz * pz;
    if (l2 < 1e-4) continue;
    const il = 1 / Math.sqrt(l2); px *= il; py *= il; pz *= il;
    const d = ((ax + bx) * 0.5) * px + ((ay + by) * 0.5) * py + ((az + bz) * 0.5) * pz;
    if (d < minD) minD = d;
  }
  return minD;
}
function waveBandsZ(x, y, z, distortion, detail) {
  let n = z * 20;
  if (distortion !== 0) n += distortion * fbm(x, y, z, detail, 0.5);
  return 0.5 + 0.5 * Math.sin(n - Math.PI / 2);
}

// ---------- nearest-point grid ----------
function buildGrid(pts, rad, cell) {
  const n = rad.length;
  let mnx = 1e9, mny = 1e9, mnz = 1e9, mxx = -1e9, mxy = -1e9, mxz = -1e9;
  for (let i = 0; i < n; i++) {
    const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2];
    if (x < mnx) mnx = x; if (y < mny) mny = y; if (z < mnz) mnz = z;
    if (x > mxx) mxx = x; if (y > mxy) mxy = y; if (z > mxz) mxz = z;
  }
  if (!n) return null;
  const gx = Math.max(1, Math.ceil((mxx - mnx) / cell) + 1), gy = Math.max(1, Math.ceil((mxy - mny) / cell) + 1), gz = Math.max(1, Math.ceil((mxz - mnz) / cell) + 1);
  const counts = new Int32Array(gx * gy * gz + 1);
  const cid = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor((pts[i * 3] - mnx) / cell), b = Math.floor((pts[i * 3 + 1] - mny) / cell), c = Math.floor((pts[i * 3 + 2] - mnz) / cell);
    cid[i] = (c * gy + b) * gx + a; counts[cid[i] + 1]++;
  }
  for (let i = 1; i < counts.length; i++) counts[i] += counts[i - 1];
  const items = new Int32Array(n), fill = counts.slice();
  for (let i = 0; i < n; i++) items[fill[cid[i]]++] = i;
  return { pts, rad, cell, mnx, mny, mnz, gx, gy, gz, start: counts, items };
}
// returns index of nearest point within maxDist, or -1. Writes squared distance into NEAR[0]
const NEAR = [0];
function nearest(G, x, y, z, maxDist) {
  if (!G) return -1;
  const c = G.cell;
  const ca = Math.floor((x - G.mnx) / c), cb = Math.floor((y - G.mny) / c), cc = Math.floor((z - G.mnz) / c);
  let best = maxDist * maxDist, bi = -1;
  const maxRing = Math.ceil(maxDist / c) + 1;
  for (let r = 0; r <= maxRing; r++) {
    for (let k = cc - r; k <= cc + r; k++) {
      if (k < 0 || k >= G.gz) continue;
      for (let j = cb - r; j <= cb + r; j++) {
        if (j < 0 || j >= G.gy) continue;
        const onShellKJ = (k === cc - r || k === cc + r || j === cb - r || j === cb + r);
        for (let i = ca - r; i <= ca + r; i++) {
          if (i < 0 || i >= G.gx) continue;
          if (!onShellKJ && i !== ca - r && i !== ca + r) continue;
          const id = (k * G.gy + j) * G.gx + i;
          for (let q = G.start[id]; q < G.start[id + 1]; q++) {
            const p = G.items[q];
            const dx = G.pts[p * 3] - x, dy = G.pts[p * 3 + 1] - y, dz = G.pts[p * 3 + 2] - z;
            const d = dx * dx + dy * dy + dz * dz;
            if (d < best) { best = d; bi = p; }
          }
        }
      }
    }
    if (bi >= 0 && Math.sqrt(best) <= r * c) break;
  }
  NEAR[0] = best;
  return bi;
}

// weighted share of black among units around a point: w = (reach - distance)^2
function blackShare(G, x, y, z, reach) {
  if (!G) return 0;
  const c = G.cell, r = Math.ceil(reach / c);
  const ca = Math.floor((x - G.mnx) / c), cb = Math.floor((y - G.mny) / c), cc = Math.floor((z - G.mnz) / c);
  let sw = 0, sd = 0;
  for (let k = Math.max(0, cc - r); k <= Math.min(G.gz - 1, cc + r); k++)
    for (let j = Math.max(0, cb - r); j <= Math.min(G.gy - 1, cb + r); j++)
      for (let i = Math.max(0, ca - r); i <= Math.min(G.gx - 1, ca + r); i++) {
        const id = (k * G.gy + j) * G.gx + i;
        for (let q = G.start[id]; q < G.start[id + 1]; q++) {
          const p = G.items[q];
          const dx = G.pts[p * 3] - x, dy = G.pts[p * 3 + 1] - y, dz = G.pts[p * 3 + 2] - z;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d >= reach) continue;
          const wgt = (reach - d) * (reach - d);
          sw += wgt; if (G.dk[p] > 0.5) sd += wgt;
        }
      }
  return sw > 0 ? sd / sw : 0;
}

// ---------- the field ----------
let S = null; // state per job: grids, cfg
function setup(msg) {
  const { pts, rad, dark, unit, cfg } = msg;
  const n = rad.length;
  let maxR = 0;
  for (let i = 0; i < n; i++) if (rad[i] > maxR) maxR = rad[i];
  const all = buildGrid(pts, rad, 0.3);
  // dark subset
  let nd = 0;
  // darkness is measured from black units themselves, not their small granules
  const isD = (i) => dark[i] > 0.5 && (!unit || unit[i] > 0.5);
  for (let i = 0; i < n; i++) if (isD(i)) nd++;
  const dp = new Float64Array(nd * 3), dr = new Float64Array(nd);
  for (let i = 0, m = 0; i < n; i++) if (isD(i)) { dp[m * 3] = pts[i * 3]; dp[m * 3 + 1] = pts[i * 3 + 1]; dp[m * 3 + 2] = pts[i * 3 + 2]; dr[m] = rad[i]; m++; }
  const dg = nd ? buildGrid(dp, dr, 0.3) : null;
  // granules (the cauliflower grit of the black body) get their own grid
  let ng = 0;
  for (let i = 0; i < n; i++) if (dark[i] > 0.5 && unit && unit[i] < 0.5) ng++;
  const gp = new Float64Array(ng * 3), gr2 = new Float64Array(ng);
  for (let i = 0, m = 0; i < n; i++) if (dark[i] > 0.5 && unit && unit[i] < 0.5) { gp[m * 3] = pts[i * 3]; gp[m * 3 + 1] = pts[i * 3 + 1]; gp[m * 3 + 2] = pts[i * 3 + 2]; gr2[m] = rad[i]; m++; }
  const gg = ng ? buildGrid(gp, gr2, 0.2) : null;
  // white units: ownership of the surface is decided black vs white
  let nw = 0;
  for (let i = 0; i < n; i++) if (dark[i] < 0.5) nw++;
  const wp = new Float64Array(nw * 3), wr = new Float64Array(nw);
  for (let i = 0, m = 0; i < n; i++) if (dark[i] < 0.5) { wp[m * 3] = pts[i * 3]; wp[m * 3 + 1] = pts[i * 3 + 1]; wp[m * 3 + 2] = pts[i * 3 + 2]; wr[m] = rad[i]; m++; }
  const wg = nw ? buildGrid(wp, wr, 0.3) : null;
  // units only (no granules), for the black/white vote
  let nu = 0;
  for (let i = 0; i < n; i++) if (!unit || unit[i] > 0.5) nu++;
  const up = new Float64Array(nu * 3), ur = new Float64Array(nu), ud = new Float32Array(nu);
  for (let i = 0, m = 0; i < n; i++) if (!unit || unit[i] > 0.5) { up[m * 3] = pts[i * 3]; up[m * 3 + 1] = pts[i * 3 + 1]; up[m * 3 + 2] = pts[i * 3 + 2]; ur[m] = rad[i]; ud[m] = dark[i]; m++; }
  const ug = nu ? buildGrid(up, ur, 0.3) : null; if (ug) ug.dk = ud;
  const C = cfg;
  const amps = 0.5 * C.noiseAmp + 0.5 * C.grainAmp + 0.5 * C.darkGrain + 0.02;
  S = { all, dg, gg, wg, ug, C, maxR, searchAll: maxR * C.mass + 1.0 + amps, searchDark: maxR * C.mass + C.darkFalloff * 2.5 + 0.5, amps };
}
const BIG = [0, 0, 0], NZ = [0, 0, 0];
// returns D; if wantDark, writes darkness to DARKOUT[0]
const DARKOUT = [0];
function field(x, y, z, wantDark) {
  const C = S.C;
  // big warp
  noiseColor(BIG, x, y, z, 0.7, 4, 0.55, 0);
  const mx = x + (BIG[0] - 0.5) * C.warp, my = y + (BIG[1] - 0.5) * C.warp, mz = z + (BIG[2] - 0.5) * C.warp;
  const ni = nearest(S.all, mx, my, mz, S.searchAll);
  let mass;
  if (ni < 0) mass = -S.searchAll + S.maxR * C.mass;
  else mass = S.all.rad[ni] * C.mass - Math.sqrt(NEAR[0]);
  if (!wantDark && mass < -S.amps - 0.05) return mass;
  noiseColor(NZ, x, y, z, C.noiseScale, 6, 0.6, 0.4);
  const gr = noiseFac(x, y, z, C.grainScale, 3, 0.5, 0);
  let D = mass + (NZ[0] - 0.5) * C.noiseAmp + (gr - 0.5) * C.grainAmp;
  // darkness
  let darkf = 0;
  if (C.darkPresent > 0 && S.ug) {
    // share of black among the units that built this part of the body (vote, not nearest point)
    const jit = 0.5 * C.darkFalloff;
    const wx = mx + (NZ[0] - 0.5) * jit, wy = my + (NZ[1] - 0.5) * jit, wz = mz + (NZ[2] - 0.5) * jit;
    const reach = S.maxR * C.mass * 0.5 + C.darkFalloff * 0.5;
    const share = blackShare(S.ug, wx, wy, wz, reach);
    // blend sets how soft the edge between a black and a white region is
    const F = 0.12 + 0.6 * C.darkFalloff;
    let t = (share - 0.45 + F * 0.5) / F; t = t < 0 ? 0 : t > 1 ? 1 : t;
    darkf = t * t * (3 - 2 * t) * C.darkPresent;
  }
  DARKOUT[0] = darkf;
  D += (gr - 0.5) * C.darkGrain * darkf;
  const wx = x + NZ[0] * 0.25, wy = y + NZ[1] * 0.25, wz = z + NZ[2] * 0.25;
  if (C.poreAmount > 0) {
    const vp = voronoiF1(wx * C.poreScale, wy * C.poreScale, wz * C.poreScale);
    const hole = (vp - C.poreSize) / C.poreScale;
    D = D + (Math.min(D, hole) - D) * C.poreAmount;
  }
  if (C.webAmount > 0) {
    const ve = voronoiEdge(wx * C.webScale, wy * C.webScale, wz * C.webScale);
    const wall = (C.webThickness - ve) / C.webScale;
    D = D + (Math.min(D, wall) - D) * C.webAmount;
  }
  if (C.sheetAmount > 0) {
    const s = C.sheetScale;
    const wv = waveBandsZ(wx * s, wy * s, wz * s, 2.0, 2.0);
    const sheet = (C.sheetThickness - Math.abs(wv - 0.5)) / s;
    D = D + (Math.min(D, sheet) - D) * C.sheetAmount;
  }
  return D;
}


// ---------- surface nets + Laplacian smoothing (moved off the main thread) ----------
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
function surfaceNets(D, nx, ny, nz, ox, oy, oz, h) {
  const cx = nx - 1, cy = ny - 1, cz = nz - 1;
  const cellIdx = new Int32Array(cx * cy * cz).fill(-1);
  let verts = new Float64Array(1 << 16), nv = 0;
  const val = new Float32Array(8);
  const at = (i, j, k) => D[(k * ny + j) * nx + i];
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { const v = at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1)); val[c] = v; if (v > 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let e = 0; e < 12; e++) {
      const a = EDGES[e][0], b = EDGES[e][1], va = val[a], vb = val[b];
      if ((va > 0) === (vb > 0)) continue;
      const t = va / (va - vb);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t;
      sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
      n++;
    }
    if (nv * 3 + 3 > verts.length) { const g = new Float64Array(verts.length * 2); g.set(verts); verts = g; }
    cellIdx[(k * cy + j) * cx + i] = nv;
    verts[nv * 3] = ox + (i + sx / n) * h; verts[nv * 3 + 1] = oy + (j + sy / n) * h; verts[nv * 3 + 2] = oz + (k + sz / n) * h; nv++;
  }
  let idx = new Uint32Array(1 << 17), ni = 0;
  const push6 = (a, b, c, d, e, f) => { if (ni + 6 > idx.length) { const g = new Uint32Array(idx.length * 2); g.set(idx); idx = g; } idx[ni++] = a; idx[ni++] = b; idx[ni++] = c; idx[ni++] = d; idx[ni++] = e; idx[ni++] = f; };
  const Cc = (i, j, k) => cellIdx[(k * cy + j) * cx + i];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) push6(a, c, b, a, d, c); else push6(a, b, c, a, c, d); };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v0 = at(i, j, k) > 0;
    if (i < cx && j > 0 && k > 0 && j < cy && k < cz && v0 !== (at(i + 1, j, k) > 0)) quad(Cc(i, j - 1, k - 1), Cc(i, j, k - 1), Cc(i, j, k), Cc(i, j - 1, k), !v0);
    if (j < cy && i > 0 && k > 0 && i < cx && k < cz && v0 !== (at(i, j + 1, k) > 0)) quad(Cc(i - 1, j, k - 1), Cc(i - 1, j, k), Cc(i, j, k), Cc(i, j, k - 1), !v0);
    if (k < cz && i > 0 && j > 0 && i < cx && j < cy && v0 !== (at(i, j, k + 1) > 0)) quad(Cc(i - 1, j - 1, k), Cc(i, j - 1, k), Cc(i, j, k), Cc(i - 1, j, k), !v0);
  }
  return { pos: verts.subarray(0, nv * 3), idx: idx.slice(0, ni) };
}
function smoothMesh(pos, idx, iterations, factor) {
  const n = pos.length / 3;
  if (!iterations || !n) return pos;
  const deg = new Int32Array(n + 1);
  for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) deg[idx[t + e] + 1] += 2;
  for (let i = 1; i <= n; i++) deg[i] += deg[i - 1];
  const nb = new Int32Array(deg[n]), fillp = deg.slice();
  for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = idx[t + e]; nb[fillp[a]++] = idx[t + (e + 1) % 3]; nb[fillp[a]++] = idx[t + (e + 2) % 3];
  }
  let cur = Float64Array.from(pos), nxt = new Float64Array(pos.length);
  for (let it = 0; it < iterations; it++) {
    for (let v = 0; v < n; v++) {
      const s = deg[v], e = deg[v + 1], m = e - s;
      if (!m) { nxt[v * 3] = cur[v * 3]; nxt[v * 3 + 1] = cur[v * 3 + 1]; nxt[v * 3 + 2] = cur[v * 3 + 2]; continue; }
      let ax = 0, ay = 0, az = 0;
      for (let q = s; q < e; q++) { const u = nb[q]; ax += cur[u * 3]; ay += cur[u * 3 + 1]; az += cur[u * 3 + 2]; }
      nxt[v * 3] = cur[v * 3] + (ax / m - cur[v * 3]) * factor;
      nxt[v * 3 + 1] = cur[v * 3 + 1] + (ay / m - cur[v * 3 + 1]) * factor;
      nxt[v * 3 + 2] = cur[v * 3 + 2] + (az / m - cur[v * 3 + 2]) * factor;
    }
    const t = cur; cur = nxt; nxt = t;
  }
  return cur;
}

self.onmessage = (ev) => {
  const msg = ev.data;
  if (msg.type === 'density') {
    setup(msg);
    const { nx, ny, z0, z1, ox, oy, oz, h, jobId } = msg;
    const out = new Float32Array(nx * ny * (z1 - z0));
    let q = 0;
    for (let k = z0; k < z1; k++) {
      const z = oz + k * h;
      for (let j = 0; j < ny; j++) {
        const y = oy + j * h;
        for (let i = 0; i < nx; i++) out[q++] = field(ox + i * h, y, z, false);
      }
    }
    self.postMessage({ type: 'density', jobId, z0, z1, data: out }, [out.buffer]);
  } else if (msg.type === 'mesh') {
    const { D, nx, ny, nz, ox, oy, oz, h, smoothing, jobId } = msg;
    const sn = surfaceNets(D, nx, ny, nz, ox, oy, oz, h);
    const sm = smoothMesh(sn.pos, sn.idx, smoothing, 0.7);
    const nv = sm.length / 3;
    const tp = new Float32Array(nv * 3), bp = new Float64Array(nv * 3);
    for (let v = 0; v < nv; v++) {
      bp[v * 3] = sm[v * 3]; bp[v * 3 + 1] = sm[v * 3 + 1]; bp[v * 3 + 2] = sm[v * 3 + 2];
      tp[v * 3] = sm[v * 3]; tp[v * 3 + 1] = sm[v * 3 + 2]; tp[v * 3 + 2] = -sm[v * 3 + 1];
    }
    self.postMessage({ type: 'mesh', jobId, tpos: tp, bpos: bp, idx: sn.idx }, [tp.buffer, bp.buffer, sn.idx.buffer]);
  } else if (msg.type === 'verts') {
    setup(msg);
    const { pos, nrm, jobId, start } = msg; // Blender coords
    const n = pos.length / 3;
    const dark = new Float32Array(n), ao = new Float32Array(n);
    for (let v = 0; v < n; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      field(x, y, z, true);
      dark[v] = DARKOUT[0];
      const ux = nrm[v * 3], uy = nrm[v * 3 + 1], uz = nrm[v * 3 + 2];
      let occ = 0;
      const dists = [0.12, 0.25, 0.45], wts = [0.4, 0.35, 0.25];
      for (let s = 0; s < 3; s++) {
        const d = dists[s];
        const D = field(x + ux * d, y + uy * d, z + uz * d, false);
        let o = (D + d) / d; o = o < 0 ? 0 : o > 1 ? 1 : o;
        occ += o * wts[s];
      }
      ao[v] = 1 - Math.min(1, occ * 1.1) * 0.85;
    }
    self.postMessage({ type: 'verts', jobId, start, dark, ao }, [dark.buffer, ao.buffer]);
  }
};
