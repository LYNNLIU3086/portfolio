// EstroSculpt core: a line-by-line port of estrosculpt.py (v0.7) — evolution logic,
// influencing factors, units, granules, bonds and the field configuration.
// Coordinates are Blender's (Z up).
(function (root) {
  'use strict';

  // ---------- Python-compatible Mersenne Twister (random.Random) ----------
  class PyRandom {
    constructor(seed) { this.mt = new Uint32Array(624); this.mti = 625; this.gaussNext = null; this.seed(seed); }
    initGenrand(s) {
      const mt = this.mt; mt[0] = s >>> 0;
      for (let i = 1; i < 624; i++) {
        const p = mt[i - 1] ^ (mt[i - 1] >>> 30);
        mt[i] = (Math.imul(1812433253, p) + i) >>> 0;
      }
      this.mti = 624;
    }
    initByArray(key) {
      const mt = this.mt, N = 624, len = key.length;
      this.initGenrand(19650218);
      let i = 1, j = 0;
      for (let k = Math.max(N, len); k; k--) {
        const p = mt[i - 1] ^ (mt[i - 1] >>> 30);
        mt[i] = ((mt[i] ^ Math.imul(p, 1664525)) + key[j] + j) >>> 0;
        i++; j++;
        if (i >= N) { mt[0] = mt[N - 1]; i = 1; }
        if (j >= len) j = 0;
      }
      for (let k = N - 1; k; k--) {
        const p = mt[i - 1] ^ (mt[i - 1] >>> 30);
        mt[i] = ((mt[i] ^ Math.imul(p, 1566083941)) - i) >>> 0;
        i++;
        if (i >= N) { mt[0] = mt[N - 1]; i = 1; }
      }
      mt[0] = 0x80000000;
    }
    seed(n) {
      n = Math.abs(Math.trunc(n));
      const key = [];
      while (n > 0) { key.push(n % 4294967296); n = Math.floor(n / 4294967296); }
      if (!key.length) key.push(0);
      this.initByArray(key);
      this.gaussNext = null;
    }
    genrand() {
      const mt = this.mt;
      if (this.mti >= 624) {
        for (let kk = 0; kk < 624; kk++) {
          const y = (mt[kk] & 0x80000000) | (mt[(kk + 1) % 624] & 0x7fffffff);
          mt[kk] = mt[(kk + 397) % 624] ^ (y >>> 1) ^ ((y & 1) ? 0x9908b0df : 0);
        }
        this.mti = 0;
      }
      let y = mt[this.mti++];
      y ^= y >>> 11;
      y ^= (y << 7) & 0x9d2c5680;
      y ^= (y << 15) & 0xefc60000;
      y ^= y >>> 18;
      return y >>> 0;
    }
    random() { const a = this.genrand() >>> 5, b = this.genrand() >>> 6; return (a * 67108864 + b) / 9007199254740992; }
    getrandbits(k) { return this.genrand() >>> (32 - k); }
    randbelow(n) { const k = Math.floor(Math.log2(n)) + 1; let r = this.getrandbits(k); while (r >= n) r = this.getrandbits(k); return r; }
    randrange(n) { return this.randbelow(n); }
    uniform(a, b) { return a + (b - a) * this.random(); }
    gauss(mu, sigma) {
      let z = this.gaussNext; this.gaussNext = null;
      if (z === null) {
        const x2pi = this.random() * 2 * Math.PI;
        const g2rad = Math.sqrt(-2.0 * Math.log(1.0 - this.random()));
        z = Math.cos(x2pi) * g2rad;
        this.gaussNext = Math.sin(x2pi) * g2rad;
      }
      return mu + z * sigma;
    }
  }

  // ---------- small helpers ----------
  const ss = (a, b, x) => { if (b === a) return x >= b ? 1 : 0; let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  // Python round(): half to even
  const pyRound = (x) => { const f = Math.floor(x), d = x - f; if (d > 0.5) return f + 1; if (d < 0.5) return f; return f % 2 === 0 ? f : f + 1; };
  const len3 = (v) => Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  function randSphere(rng) {
    for (;;) { const v = [rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)]; if (len3(v) <= 1.0) return v; }
  }

  const PHASES = [
    [0.00, '初步孵化', 'Preliminary incubation'],
    [0.20, '原型骨架', 'Prototypical skeleton'],
    [0.45, '固化时刻', 'Moment of solidification'],
    [0.65, '物质化', 'Materialization'],
    [0.85, '二次进化', 'Secondary evolution'],
  ];
  function phaseName(t) { let n = PHASES[0]; for (const p of PHASES) if (t >= p[0]) n = p; return n; }

  //            porosity hole fusion layers flatten linkkeep linkthick node count
  const STRUCTURES = {
    PORE:      [0.85, 1.0, 0.85, 1, 0.0, 0.0, 1.0, 1.0, 1.0],
    LAMELLAR:  [0.35, 0.8, 0.95, 5, 0.85, 0.0, 1.0, 0.9, 1.2],
    RETICULAR: [1.0, 1.35, 0.55, 1, 0.0, 0.9, 2.2, 0.85, 1.0],
    COTTON:    [0.15, 0.6, 1.0, 1, 0.0, 0.0, 0.7, 0.6, 1.8],
    SHARD:     [0.8, 1.0, 0.6, 1, 0.0, 0.0, 1.0, 1.0, 1.0],
  };

  // Lynn's current values in Blender (13 Oct 2026)
  const DEFAULTS = {
    seed: 258, f_body: 0.5, f_env: 0.5, f_diet: 0.5,
    evolution: 0.75, sex: -1.0, structure: 'PORE', expansion: 0.2, collapse: 0.0, mutation: 0.28,
    blend: 0.5, warp: 1.2, texture_scale: 2.58, roughness_amt: 1.0, smoothing: 6,
    count: 571, growth: 1.0, growth_noise: 0.2, spread: 1.78, cluster: 0.4, cluster_count: 3,
    flatten: 0.0, layers: 2, layer_gap: 0.8, node_size: 0.22, fusion: 0.35, porosity: 0.3,
    link_distance: 0.9, max_links: 3, link_thickness: 0.025, link_curl: 0.25,
    dark_ratio: 0.25, crystal_size: 0.12, crystal_cluster: 4, crystal_sharpness: 0.4,
  };

  function factors(p) {
    return { body: (p.f_body - 0.5) * 2, env: (p.f_env - 0.5) * 2, diet: (p.f_diet - 0.5) * 2 };
  }

  function resolve(p) {
    const e = {
      seed: p.seed, count: p.count, growth: p.growth, growth_noise: p.growth_noise,
      spread: p.spread, cluster: p.cluster, cluster_count: p.cluster_count,
      flatten: p.flatten, layers: p.layers, layer_gap: p.layer_gap,
      node_size: p.node_size, fusion: p.fusion, porosity: p.porosity, hole_size: 1.0,
      link_distance: p.link_distance, max_links: p.max_links,
      link_thickness: p.link_thickness, link_curl: p.link_curl,
      dark_ratio: p.dark_ratio, core_bias: 0.0,
      crystal_size: p.crystal_size, crystal_cluster: p.crystal_cluster, crystal_sharpness: p.crystal_sharpness,
      differentiation: 1.0, collapse: 0.0, mutation: 0.0,
    };
    const t = p.evolution, F = factors(p);
    const s = clamp(p.sex * (1.0 - 0.3 * Math.max(F.body, 0.0)) - 0.35 * F.diet, -1.0, 1.0);
    const [st_por, st_hole, st_fus, st_layers, st_flat, st_link_keep, st_link_thick, st_node, st_count] = STRUCTURES[p.structure];
    const solid = ss(0.40, 0.65, t), mat = ss(0.60, 0.80, t), second = ss(0.82, 1.00, t);
    e.count = Math.trunc(p.count * (1.0 + 0.35 * F.diet) * lerp(1.0, st_count, solid));
    e.growth = lerp(0.25, 1.0, ss(0.0, 0.45, t));
    e.spread = p.spread * (1.0 - 0.35 * solid);
    e.cluster = lerp(0.05, 0.7, solid);
    e.flatten = lerp(0.85, 0.0, ss(0.15, 0.45, t));
    e.layers = 1;
    if (st_layers > 1) { e.layers = st_layers; e.flatten = Math.max(e.flatten, st_flat * mat); e.layer_gap = 0.35; }
    const links_on = ss(0.10, 0.28, t);
    const links_keep = lerp(1.0, st_link_keep, ss(0.55, 0.85, t));
    e.link_distance = p.link_distance * 1.2 * links_on * Math.max(links_keep, 0.0);
    e.link_thickness = p.link_thickness * lerp(1.0, st_link_thick, mat);
    e.node_size = p.node_size * lerp(1.1, st_node, solid);
    e.fusion = st_fus * solid;
    e.porosity = st_por * mat;
    e.hole_size = st_hole;
    e.differentiation = mat;
    // female (-1): no black body; mixed: about a quarter; male (+1): black dominates
    const base_dark = Math.max(0.0, 0.28 + 0.44 * s);
    e.crystal_size = p.crystal_size * (1.0 + 0.35 * s);
    const expansion = clamp(p.expansion + 0.2 * F.env);
    e.dark_ratio = Math.max(0.0, Math.min(0.95, base_dark + expansion * second * 0.45));
    e.core_bias = s;
    e.crystal_cluster = Math.max(1, pyRound(p.crystal_cluster * lerp(0.3, 1.0, mat) * (1.0 + expansion * second)));
    e.collapse = clamp(p.collapse + 0.45 * Math.max(0.0, -F.body));
    e.mutation = clamp(p.mutation + 0.3 * F.env + 0.15 * Math.max(0.0, -F.body));
    return e;
  }

  function makeNodes(e, maxCount) {
    const rng = new PyRandom(e.seed);
    const centers = [];
    for (let i = 0; i < 12; i++) { const v = randSphere(rng); centers.push([v[0] * 0.6, v[1] * 0.6, v[2] * 0.6]); }
    let raw = [];
    for (let i = 0; i < maxCount; i++) {
      const loose = randSphere(rng);
      const gauss = [rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1)];
      const ci = rng.randrange(12);
      const r = rng.uniform(0.55, 1.45);
      const dark_roll = rng.random();
      const order_noise = rng.random();
      const jitter = [rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1)];
      const size_jit = rng.gauss(0, 1);
      const collapse_roll = rng.random();
      raw.push({ loose, gauss, ci, r, dark_roll, order_noise, jitter, size_jit, collapse_roll, idx: i });
    }
    raw = raw.slice(0, e.count);
    let nodes = [];
    const ncl = Math.max(1, e.cluster_count);
    for (const u of raw) {
      const c = centers[u.ci % ncl];
      const co = [0, 0, 0];
      for (let a = 0; a < 3; a++) {
        const loose = u.loose[a] * e.spread;
        const tight = (c[a] + u.gauss[a] * 0.18) * e.spread;
        co[a] = loose + (tight - loose) * e.cluster;
        co[a] += u.jitter[a] * e.mutation * e.spread * 0.25;
      }
      if (e.flatten > 0) {
        let target = 0.0;
        if (e.layers > 1) {
          const h = e.spread * e.layer_gap;
          let best = Infinity;
          for (let k = 0; k < e.layers; k++) {
            const lv = (k - (e.layers - 1) / 2) * h;
            if (Math.abs(lv - co[2]) < best) { best = Math.abs(lv - co[2]); target = lv; }
          }
        }
        co[2] = lerp(co[2], target, e.flatten);
      }
      const r = Math.max(0.25, u.r * (1.0 + u.size_jit * e.mutation * 0.5));
      nodes.push({ co, r, u });
    }
    for (const n of nodes) n.order = len3(n.co) / Math.max(e.spread, 1e-6) + n.u.order_noise * e.growth_noise;
    nodes.sort((a, b) => a.order - b.order);
    nodes = nodes.slice(0, pyRound(nodes.length * e.growth));
    if (nodes.length) {
      let rmax = 0; for (const n of nodes) rmax = Math.max(rmax, len3(n.co)); if (!rmax) rmax = 1.0;
      for (const n of nodes) {
        const rn = len3(n.co) / rmax;
        // core bias kept, but softened so a male black core still reaches the surface
        const w = 1.0 + e.core_bias * (1.0 - 2.0 * rn) * 0.35;
        n.dark = n.u.dark_roll < e.dark_ratio * Math.max(0.0, w);
      }
    }
    if (e.collapse > 0) {
      const floor = -e.spread * 1.05, kept = [];
      for (const n of nodes) {
        if (n.u.collapse_roll < e.collapse * 0.55) continue;
        const co = n.co;
        co[2] = lerp(co[2], floor + (co[2] - floor) * 0.35, e.collapse * 0.8);
        co[0] *= 1.0 + e.collapse * 0.35;
        co[1] *= 1.0 + e.collapse * 0.35;
        kept.push(n);
      }
      nodes = kept;
    }
    return nodes;
  }

  const C_GRAN_SPREAD = 0.45;
  const unitRng = (e, n, salt) => new PyRandom(e.seed * 1000003 + n.u.idx * 7919 + salt);

  // points fed to the field: units + cauliflower granules around black units
  function buildPoints(e, nodes) {
    const pts = [], rad = [], dark = [], unit = [];
    const scale = 0.6 + e.fusion * 1.0, split = e.differentiation >= 0.5;
    for (const n of nodes) {
      const R = e.node_size * n.r * scale;
      const isDark = split && n.dark ? 1 : 0;
      pts.push(n.co[0], n.co[1], n.co[2]); rad.push(R); dark.push(isDark); unit.push(1);
      if (isDark) {
        const rng = unitRng(e, n, 41);
        for (let g = 0; g < 14; g++) {
          const gx = rng.gauss(0, 1), gy = rng.gauss(0, 1), gz = rng.gauss(0, 1);
          // granules stay close to their black unit so black does not overgrow white neighbours
          pts.push(n.co[0] + gx * R * C_GRAN_SPREAD, n.co[1] + gy * R * C_GRAN_SPREAD, n.co[2] + gz * R * C_GRAN_SPREAD);
          rad.push(R * rng.uniform(0.2, 0.45)); dark.push(1); unit.push(0);
        }
      }
    }
    return { pts: Float64Array.from(pts), rad: Float64Array.from(rad), dark: Float32Array.from(dark), unit: Float32Array.from(unit) };
  }

  // curved bonds (quadratic Bézier = order-3 NURBS through its end points)
  function buildLinks(e, nodes) {
    const out = [];
    const maxd = e.link_distance;
    if (!(maxd > 0.01 && nodes.length > 1 && e.max_links > 0)) return out;
    const pts = nodes.map(n => n.co);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], near = [];
      for (let j = 0; j < pts.length; j++) {
        const b = pts[j];
        const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        if (d <= maxd) near.push([d, j]);
      }
      near.sort((x, y) => x[0] - y[0]);
      let made = 0;
      for (const [d, j] of near) {
        if (j <= i) continue;
        if (made >= e.max_links) break;
        const b = pts[j];
        const ia = nodes[i].u.idx, ib = nodes[j].u.idx;
        const rng = new PyRandom(e.seed * 31 + Math.min(ia, ib) * 100003 + Math.max(ia, ib));
        const rs = randSphere(rng);
        const mid = [(a[0] + b[0]) / 2 + rs[0] * d * e.link_curl, (a[1] + b[1]) / 2 + rs[1] * d * e.link_curl, (a[2] + b[2]) / 2 + rs[2] * d * e.link_curl];
        out.push([a, mid, b]);
        made++;
      }
    }
    return out;
  }

  const DF_DEFAULTS = {
    mass: 1.0, noiseAmp: 0.08, noiseScale: 3.0, grainAmp: 0.02, grainScale: 25.0,
    poreAmount: 0.6, poreScale: 4.0, poreSize: 0.35, webAmount: 0.0, webScale: 3.0, webThickness: 0.08,
    sheetAmount: 0.0, sheetScale: 6.0, sheetThickness: 0.12, warp: 1.2, darkPresent: 0.0, darkFalloff: 0.35, darkGrain: 0.15,
  };
  const FIELD_CFG = {
    PORE:      { mass: 2.2, poreAmount: 1.0, poreScale: 4.5, poreSize: 0.45, noiseAmp: 0.3, noiseScale: 1.8 },
    RETICULAR: { mass: 2.4, poreAmount: 0.8, poreScale: 7.0, poreSize: 0.28, webAmount: 1.0, webScale: 4.0, webThickness: 0.07, noiseAmp: 0.3, noiseScale: 1.8 },
    LAMELLAR:  { mass: 2.4, poreAmount: 0.3, poreScale: 6.0, poreSize: 0.3, sheetAmount: 1.0, sheetScale: 2.5, sheetThickness: 0.2, noiseAmp: 0.3, noiseScale: 1.8 },
    SHARD:     { mass: 2.8, poreAmount: 0.5, poreScale: 1.6, poreSize: 0.36, webAmount: 1.0, webScale: 0.55, webThickness: 0.045, noiseAmp: 0.25, noiseScale: 1.2, grainAmp: 0.01 },
    COTTON:    { mass: 2.2, poreAmount: 0.15, poreScale: 6.0, poreSize: 0.3, noiseAmp: 0.25, noiseScale: 6.0, grainAmp: 0.05 },
  };

  function fieldConfig(p, e, nodes) {
    const solid = e.fusion / Math.max(STRUCTURES[p.structure][2], 1e-6);
    const amt = e.differentiation;
    const Fx = factors(p);
    const ts = p.texture_scale * (1.0 + 0.3 * Fx.env);
    const rough = p.roughness_amt * (1.0 - 0.4 * Fx.body) * (1.0 + 0.5 * Fx.env);
    const warp = p.warp * (1.0 + 0.7 * Fx.env);
    const blend = clamp(p.blend * (1.0 - 0.4 * Fx.body));
    const smoothing = Math.max(0, pyRound(p.smoothing * (1.0 + 0.8 * Fx.body)));
    const base = FIELD_CFG[p.structure];
    const cfg = Object.assign({}, base);
    cfg.mass = (1.0 + (cfg.mass - 1.0) * Math.min(1.0, solid)) * (1.0 + 0.15 * Fx.diet);
    for (const k of ['poreAmount', 'webAmount', 'sheetAmount']) if (k in cfg) cfg[k] = Math.min(1.0, cfg[k] * amt);
    if ('poreAmount' in cfg) cfg.poreAmount = clamp(cfg.poreAmount * (1.0 - 0.4 * Fx.diet));
    for (const k of ['poreScale', 'webScale', 'sheetScale', 'noiseScale']) if (k in cfg) cfg[k] = cfg[k] * ts;
    cfg.noiseAmp = ('noiseAmp' in base ? cfg.noiseAmp : 0.1) * rough;
    const out = Object.assign({}, DF_DEFAULTS, cfg);
    const hasDark = nodes.some(n => n.dark) && e.differentiation >= 0.5;
    out.darkPresent = hasDark ? 1.0 : 0.0;
    // male: the black body spreads further over the surface
    out.darkFalloff = 0.08 + 0.35 * blend;
    out.darkGrain = 0.06 * rough;
    out.grainAmp = ('grainAmp' in base ? base.grainAmp : 0.02) * rough;
    out.warp = warp;
    out.granuleK = p.granule_k ?? 1.0;
    return { cfg: out, smoothing };
  }

  // everything the page needs for one build
  function build(p) {
    const e = resolve(p);
    const nodes = makeNodes(e, Math.max(e.count, p.count * 2));
    const points = buildPoints(e, nodes);
    const links = e.differentiation > 0.5 ? [] : buildLinks(e, nodes);
    const { cfg, smoothing } = fieldConfig(p, e, nodes);
    return { e, nodes, points, links, cfg, smoothing };
  }

  root.EstroSculptCore = { PyRandom, resolve, makeNodes, buildPoints, buildLinks, fieldConfig, build, factors, phaseName, PHASES, DEFAULTS, STRUCTURES };
})(typeof window !== 'undefined' ? window : globalThis);
