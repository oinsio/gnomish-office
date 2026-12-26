// Одноразовая проба. Клетки пола, поиск пути A* со спрямлением и ширина проходов.
import type { Point, ProbePlan, Rect } from "./probe-plan.ts";

export const cell = 0.2;

export type Grid = {
  minX: number;
  minZ: number;
  w: number;
  h: number;
  /** Расстояние от середины клетки до ближайшего предмета или стены, метры. */
  clearance: Float32Array;
};

const distToRect = (x: number, z: number, [a, b, c, d]: Rect) => {
  const dx = Math.max(a - x, 0, x - c);
  const dz = Math.max(b - z, 0, z - d);
  return Math.hypot(dx, dz);
};

const reach = 2.5;

export function buildGrid(p: ProbePlan): Grid {
  const [minX, minZ, maxX, maxZ] = p.bounds;
  const w = Math.ceil((maxX - minX) / cell);
  const h = Math.ceil((maxZ - minZ) / cell);
  const clearance = new Float32Array(w * h).fill(reach);
  // Край области пробы тоже считается стеной.
  for (let r = 0; r < h; r++)
    for (let c = 0; c < w; c++) {
      const x = minX + (c + 0.5) * cell;
      const z = minZ + (r + 0.5) * cell;
      clearance[r * w + c] = Math.min(reach, x - minX, maxX - x, z - minZ, maxZ - z);
    }
  for (const rect of p.obstacles) {
    const c0 = Math.max(0, Math.floor((rect[0] - reach - minX) / cell));
    const c1 = Math.min(w - 1, Math.ceil((rect[2] + reach - minX) / cell));
    const r0 = Math.max(0, Math.floor((rect[1] - reach - minZ) / cell));
    const r1 = Math.min(h - 1, Math.ceil((rect[3] + reach - minZ) / cell));
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const i = r * w + c;
        const d = distToRect(minX + (c + 0.5) * cell, minZ + (r + 0.5) * cell, rect);
        if (d < clearance[i]) clearance[i] = d;
      }
  }
  return { minX, minZ, w, h, clearance };
}

export const cellOf = (g: Grid, x: number, z: number) => {
  const c = Math.max(0, Math.min(g.w - 1, Math.floor((x - g.minX) / cell)));
  const r = Math.max(0, Math.min(g.h - 1, Math.floor((z - g.minZ) / cell)));
  return r * g.w + c;
};
export const centerOf = (g: Grid, i: number): Point => ({
  x: g.minX + ((i % g.w) + 0.5) * cell,
  z: g.minZ + (Math.floor(i / g.w) + 0.5) * cell,
});

/** Круг, в который середине гнома нельзя заходить: другой гном. */
export type Disk = { x: number; z: number; r: number };

const insideDisk = (x: number, z: number, disks: Disk[]) => disks.some((d) => Math.hypot(x - d.x, z - d.z) < d.r);

export type Finder = ReturnType<typeof createFinder>;

/** body — сколько свободного пола нужно середине гнома до предмета. */
export function createFinder(g: Grid, body: number) {
  const n = g.w * g.h;
  const G = new Float64Array(n);
  const parent = new Int32Array(n);
  const seen = new Uint32Array(n);
  const closedMark = new Uint32Array(n);
  const dynamic = new Uint32Array(n);
  let stamp = 0;
  const free = (i: number) => g.clearance[i] >= body;

  /** Ближайшая свободная клетка к точке. */
  function nearestFree(x: number, z: number): number {
    const s = cellOf(g, x, z);
    if (free(s)) return s;
    const c0 = s % g.w;
    const r0 = Math.floor(s / g.w);
    let best = -1;
    let bd = Infinity;
    for (let r = Math.max(0, r0 - 5); r <= Math.min(g.h - 1, r0 + 5); r++)
      for (let c = Math.max(0, c0 - 5); c <= Math.min(g.w - 1, c0 + 5); c++) {
        const i = r * g.w + c;
        if (!free(i)) continue;
        const p = centerOf(g, i);
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
    return best;
  }

  /** Видно ли от a до b по свободному полу: точки отрезка через 0,1 м. */
  function sees(a: Point, b: Point, disks: Disk[]): boolean {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(len / 0.1));
    for (let k = 1; k < steps; k++) {
      const x = a.x + ((b.x - a.x) * k) / steps;
      const z = a.z + ((b.z - a.z) * k) / steps;
      if (g.clearance[cellOf(g, x, z)] < body - 0.06) return false;
      if (disks.length && insideDisk(x, z, disks)) return false;
    }
    return true;
  }

  /** Кратчайший путь от from до to по свободному полу, не заходя в круги disks. null, если пути нет. */
  function path(from: Point, to: Point, disks: Disk[] = []): Point[] | null {
    // Если гном уже внутри круга, круг сжимается до гнома: подходить ближе нельзя, отходить можно.
    const active = disks
      .map((d) => ({ ...d, r: Math.min(d.r, Math.hypot(from.x - d.x, from.z - d.z) - 0.001) }))
      .filter((d) => d.r > 0.05);
    if (insideDisk(to.x, to.z, active)) return null;
    const s = nearestFree(from.x, from.z);
    const t = nearestFree(to.x, to.z);
    if (s < 0 || t < 0) return null;
    stamp++;
    for (const d of active) {
      const c0 = Math.floor((d.x - d.r - g.minX) / cell);
      const c1 = Math.ceil((d.x + d.r - g.minX) / cell);
      const r0 = Math.floor((d.z - d.r - g.minZ) / cell);
      const r1 = Math.ceil((d.z + d.r - g.minZ) / cell);
      for (let r = Math.max(0, r0); r <= Math.min(g.h - 1, r1); r++)
        for (let c = Math.max(0, c0); c <= Math.min(g.w - 1, c1); c++) {
          const p = centerOf(g, r * g.w + c);
          if (Math.hypot(p.x - d.x, p.z - d.z) < d.r) dynamic[r * g.w + c] = stamp;
        }
    }
    const blocked = (i: number) => !free(i) || dynamic[i] === stamp;
    const tc = t % g.w;
    const tr = Math.floor(t / g.w);
    const H = (i: number) => {
      const dx = Math.abs((i % g.w) - tc);
      const dz = Math.abs(Math.floor(i / g.w) - tr);
      return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
    };
    // Двоичная куча на массивах.
    const heapF: number[] = [];
    const heapI: number[] = [];
    const push = (f: number, i: number) => {
      let k = heapF.length;
      heapF.push(f);
      heapI.push(i);
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (heapF[p] <= heapF[k]) break;
        [heapF[p], heapF[k]] = [heapF[k], heapF[p]];
        [heapI[p], heapI[k]] = [heapI[k], heapI[p]];
        k = p;
      }
    };
    const pop = () => {
      const top = heapI[0];
      const lf = heapF.pop() as number;
      const li = heapI.pop() as number;
      if (heapF.length) {
        heapF[0] = lf;
        heapI[0] = li;
        let k = 0;
        for (;;) {
          let m = k;
          for (const c of [2 * k + 1, 2 * k + 2]) if (c < heapF.length && heapF[c] < heapF[m]) m = c;
          if (m === k) break;
          [heapF[m], heapF[k]] = [heapF[k], heapF[m]];
          [heapI[m], heapI[k]] = [heapI[k], heapI[m]];
          k = m;
        }
      }
      return top;
    };
    seen[s] = stamp;
    G[s] = 0;
    parent[s] = -1;
    push(H(s), s);
    let found = false;
    while (heapF.length) {
      const i = pop();
      if (i === t) {
        found = true;
        break;
      }
      if (closedMark[i] === stamp) continue;
      closedMark[i] = stamp;
      const c = i % g.w;
      const r = Math.floor(i / g.w);
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          if ((!a && !b) || c + a < 0 || c + a >= g.w || r + b < 0 || r + b >= g.h) continue;
          const j = i + a + b * g.w;
          if (blocked(j) || (a && b && (blocked(i + a) || blocked(i + b * g.w)))) continue;
          const cost = G[i] + (a && b ? Math.SQRT2 : 1);
          if (seen[j] !== stamp || cost < G[j]) {
            seen[j] = stamp;
            G[j] = cost;
            parent[j] = i;
            push(cost + H(j), j);
          }
        }
    }
    if (!found) return null;
    const raw: Point[] = [];
    for (let i = t; i !== -1; i = parent[i]) raw.unshift(centerOf(g, i));
    // Середина первой клетки может лежать ближе к другому гному, чем сам гном, поэтому путь идёт от гнома.
    const all = [from, ...(raw.length > 1 ? raw.slice(1) : raw), to];
    // Спрямление: из каждой точки идём к самой дальней видимой.
    const out: Point[] = [];
    let k = 0;
    while (k < all.length - 1) {
      let m = all.length - 1;
      while (m > k + 1 && !sees(all[k], all[m], active)) m--;
      out.push(all[m]);
      k = m;
    }
    return out;
  }
  return { path, sees, nearestFree };
}

export const pathLength = (from: Point, pts: Point[]) => {
  let len = 0;
  let a = from;
  for (const b of pts) {
    len += Math.hypot(b.x - a.x, b.z - a.z);
    a = b;
  }
  return len;
};

/**
 * Ширина самого узкого места на лучшем пути от точки до каждой клетки: путь, у которого самое узкое
 * место шире всего. Возвращает для каждой клетки половину ширины (наименьший запас до предмета).
 */
export function widestFrom(g: Grid, from: Point): Float32Array {
  const n = g.w * g.h;
  const best = new Float32Array(n).fill(-1);
  const s = cellOf(g, from.x, from.z);
  best[s] = g.clearance[s];
  // Ведра по запасу с шагом 1 см, обходим от широкого к узкому.
  const buckets: number[][] = Array.from({ length: 251 }, () => []);
  const bucket = (v: number) => Math.max(0, Math.min(250, Math.floor(v * 100)));
  buckets[bucket(best[s])].push(s);
  for (let b = 250; b >= 0; b--) {
    const list = buckets[b];
    while (list.length) {
      const i = list.pop() as number;
      const v = best[i];
      if (bucket(v) !== b) continue;
      const c = i % g.w;
      const r = Math.floor(i / g.w);
      for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (c + a < 0 || c + a >= g.w || r + d < 0 || r + d >= g.h) continue;
        const j = i + a + d * g.w;
        const nv = Math.min(v, g.clearance[j]);
        if (nv > best[j]) {
          best[j] = nv;
          buckets[bucket(nv)].push(j);
        }
      }
    }
  }
  return best;
}
