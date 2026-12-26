// Одноразовая проба правила уступания. Чистая математика с шагом времени, без браузера.
import type { Point } from "./probe-plan.ts";
import { type Disk, type Finder, pathLength } from "./walk-grid.ts";

export type Rules = {
  /** Ближе этого два гнома не сходятся, пока хотя бы один идёт. */
  gap: number;
  /** На таком расстоянии гном уступает идущему навстречу более важному гному (сценарий говорит «меньше метра»). */
  yieldAt: number;
  /** Через столько секунд без продвижения гном идёт сквозь помеху. */
  ghostAfter: number;
  /** Поправка: ждущий дольше этого гном ищет путь заново, считая всех гномов рядом закрытыми. 0 — не искать. */
  replanAfter: number;
  /** Поправка: уступающий гном отходит в сторону с пути важного гнома. */
  sidestep: boolean;
  /** Поправка: часы «не может продолжить путь» идут, только пока помеха тоже стоит (очередь у двери не считается). */
  clockOnlyWhenBlockerStill: boolean;
  speed: number;
  dt: number;
  limit: number;
};

export const specRules: Rules = {
  gap: 0.6,
  yieldAt: 1.0,
  ghostAfter: 5,
  replanAfter: 0,
  sidestep: false,
  clockOnlyWhenBlockerStill: false,
  speed: 3.3,
  dt: 1 / 30,
  limit: 120,
};

export type GnomeSetup = { start: Point; goal: Point; carrying: boolean; delay: number; working?: boolean };

type Gnome = {
  id: number;
  pos: Point;
  goal: Point;
  path: Point[];
  carrying: boolean;
  delay: number;
  startedAt: number;
  status: "before" | "walking" | "arrived" | "working";
  moving: boolean;
  ghost: boolean;
  bestLeft: number;
  stuckFor: number;
  waitedFor: number;
  replans: number;
  failedReplanAt: number;
  ideal: number;
  arrivedAt: number;
  ghostCause?: string;
  lastBlocker?: number;
};

export type RunResult = {
  allArrived: boolean;
  lastArrival: number;
  walkers: number;
  times: number[];
  ideals: number[];
  ghosts: number;
  ghostCauses: string[];
  minGap: number;
  minGapWhere?: string;
  replans: number[];
  maxReplans: number;
  dancers: number;
  pathSearches: number;
  pathMs: number;
  noPath: number;
  stuckAtEnd: string[];
  trace?: { t: number; g: [number, number, number][] }[];
};

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** true, если a важнее b: с кубом важнее, потом кто раньше начал путь, потом номер. */
const outranks = (a: Gnome, b: Gnome) =>
  a.carrying !== b.carrying ? a.carrying : a.startedAt !== b.startedAt ? a.startedAt < b.startedAt : a.id < b.id;

export function simulate(finder: Finder, setups: GnomeSetup[], rules: Rules, where: (p: Point) => string, keepTrace = false): RunResult {
  const gnomes: Gnome[] = setups.map((s, id) => ({
    id,
    pos: { ...s.start },
    goal: s.goal,
    path: [],
    carrying: s.carrying,
    delay: s.delay,
    startedAt: Infinity,
    status: s.working ? "working" : "before",
    moving: false,
    ghost: false,
    bestLeft: Infinity,
    stuckFor: 0,
    waitedFor: 0,
    replans: 0,
    failedReplanAt: -Infinity,
    ideal: 0,
    arrivedAt: NaN,
  }));
  let noPath = 0;
  let ghosts = 0;
  const ghostCauses: string[] = [];
  let minGap = Infinity;
  let minGapWhere: string | undefined;
  const trace: RunResult["trace"] = [];
  let pathSearches = 0;
  let pathMs = 0;
  const searchPath: Finder["path"] = (a, b, d) => {
    const t0 = performance.now();
    const p = finder.path(a, b, d);
    pathMs += performance.now() - t0;
    pathSearches++;
    return p;
  };
  const steps = Math.round(rules.limit / rules.dt);
  const left = (g: Gnome) => pathLength(g.pos, g.path);

  for (let step = 0; step <= steps; step++) {
    const t = step * rules.dt;
    for (const g of gnomes) {
      if (g.status !== "before" || t < g.delay) continue;
      const p = searchPath(g.pos, g.goal);
      if (!p) {
        noPath++;
        g.status = "arrived";
        g.arrivedAt = NaN;
        continue;
      }
      g.path = p;
      g.ideal = pathLength(g.pos, p);
      g.status = "walking";
      g.startedAt = t;
      g.bestLeft = g.ideal;
    }
    const walkers = gnomes.filter((g) => g.status === "walking").sort((a, b) => (outranks(a, b) ? -1 : 1));
    if (!walkers.length && gnomes.every((g) => g.status !== "before")) break;
    for (const g of walkers) {
      g.moving = false;
      if (!g.ghost) decide(g, t);
      if (g.moving || g.ghost) advance(g);
      if (dist(g.pos, g.goal) < 0.02 && !g.path.length) {
        g.status = "arrived";
        g.arrivedAt = t;
        g.moving = false;
        continue;
      }
      const l = left(g);
      if (l < g.bestLeft - 0.05) {
        g.bestLeft = l;
        g.stuckFor = 0;
      } else if (!(rules.clockOnlyWhenBlockerStill && blockerMoves(g))) g.stuckFor += rules.dt;
      if (!g.ghost && g.stuckFor > rules.ghostAfter) {
        g.ghost = true;
        ghosts++;
        ghostCauses.push(describeGhost(g));
      }
    }
    // Наименьшее расстояние между гномами, если хотя бы один идёт и ни один не идёт сквозь помеху.
    for (let i = 0; i < gnomes.length; i++)
      for (let j = i + 1; j < gnomes.length; j++) {
        const a = gnomes[i];
        const b = gnomes[j];
        if (a.ghost || b.ghost) continue;
        if (a.status !== "walking" && b.status !== "walking") continue;
        const d = dist(a.pos, b.pos);
        if (d < minGap) {
          minGap = d;
          minGapWhere = where(a.pos);
        }
      }
    if (keepTrace && step % 3 === 0)
      trace.push({
        t,
        g: gnomes.map((g) => [
          Math.round(g.pos.x * 100) / 100,
          Math.round(g.pos.z * 100) / 100,
          (g.carrying ? 1 : 0) + (g.ghost ? 2 : 0) + (g.status === "walking" ? (g.moving ? 4 : 8) : 0) + (g.status === "working" ? 16 : 0),
        ]),
      });
  }

  function blockerMoves(g: Gnome) {
    const b = g.lastBlocker === undefined ? undefined : gnomes[g.lastBlocker];
    return !g.moving && b !== undefined && b.status === "walking" && b.moving;
  }

  function others(g: Gnome) {
    // Гном, который ещё не вышел, стоит на своём месте, и его тоже обходят.
    return gnomes.filter((o) => o !== g && !o.ghost);
  }

  /** Решает, идёт ли гном в этот шаг, и при нужде ищет путь заново. */
  function decide(g: Gnome, t: number) {
    // Уступить идущему навстречу важному гному, который уже близко.
    for (const o of others(g)) {
      if (o.status !== "walking" || !o.moving || !outranks(o, g)) continue;
      const d = dist(g.pos, o.pos);
      if (d >= rules.yieldAt) continue;
      if (approaching(g, o)) return wait(g, o, t);
    }
    const next = peek(g);
    const blockers = others(g).filter((o) => {
      const dn = dist(next, o.pos);
      return dn < rules.gap && dn < dist(g.pos, o.pos) - 1e-9;
    });
    if (!blockers.length) {
      g.moving = true;
      g.waitedFor = 0;
      return;
    }
    // Мешает идущий гном важнее этого: ждём. Мешает стоящий или уступающий нам: обходим.
    const mustWait = blockers.find((o) => o.status === "walking" && (o.moving || outranks(o, g)));
    if (mustWait) {
      if (rules.replanAfter > 0 && g.waitedFor >= rules.replanAfter) return detour(g, t, others(g), mustWait);
      return wait(g, mustWait, t);
    }
    return detour(g, t, blockers, blockers[0]);
  }

  function detour(g: Gnome, t: number, around: Gnome[], blocker: Gnome) {
    if (t - g.failedReplanAt < 0.5) return wait(g, blocker, t);
    const near = around.filter((o) => dist(o.pos, g.pos) < 6);
    const disks: Disk[] = near.map((o) => ({ x: o.pos.x, z: o.pos.z, r: rules.gap + 0.02 }));
    const p = searchPath(g.pos, g.goal, disks);
    g.replans++;
    if (!p) {
      g.failedReplanAt = t;
      return wait(g, blocker, t);
    }
    g.path = p;
    const next = peek(g);
    const ok = others(g).every((o) => {
      const dn = dist(next, o.pos);
      return !(dn < rules.gap && dn < dist(g.pos, o.pos) - 1e-9);
    });
    if (ok) {
      g.moving = true;
      g.waitedFor = 0;
    } else wait(g, blocker, t);
  }

  function wait(g: Gnome, blocker: Gnome, _t: number) {
    g.moving = false;
    g.waitedFor += rules.dt;
    g.lastBlocker = blocker.id;
    if (rules.sidestep && blocker.status === "walking" && outranks(blocker, g)) sidestep(g, blocker);
  }

  /** Поправка: уступающий отступает на шаг в сторону от пути важного гнома, если там свободно. */
  function sidestep(g: Gnome, o: Gnome) {
    const ahead = o.path[0] ?? o.goal;
    const dx = ahead.x - o.pos.x;
    const dz = ahead.z - o.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    // Сторона, в которую гном уже смещён от линии пути важного гнома.
    const side = Math.sign((g.pos.x - o.pos.x) * -dz + (g.pos.z - o.pos.z) * dx) || 1;
    const nx = (-dz / len) * side;
    const nz = (dx / len) * side;
    const s = rules.speed * rules.dt * 0.5;
    const to = { x: g.pos.x + nx * s, z: g.pos.z + nz * s };
    if (!finder.sees(g.pos, to, [])) return;
    if (others(g).some((x) => x !== o && dist(to, x.pos) < rules.gap && dist(to, x.pos) < dist(g.pos, x.pos))) return;
    g.pos = to;
    g.path = searchPath(g.pos, g.goal) ?? g.path;
  }

  function approaching(g: Gnome, o: Gnome) {
    const a = g.path[0] ?? g.goal;
    const b = o.path[0] ?? o.goal;
    const vg = norm(a.x - g.pos.x, a.z - g.pos.z);
    const vo = norm(b.x - o.pos.x, b.z - o.pos.z);
    // Скорость сближения положительна.
    return (o.pos.x - g.pos.x) * (vg.x - vo.x) + (o.pos.z - g.pos.z) * (vg.z - vo.z) > 0;
  }

  function peek(g: Gnome): Point {
    let budget = rules.speed * rules.dt;
    let at = g.pos;
    for (const w of g.path) {
      const d = dist(at, w);
      if (d >= budget) return { x: at.x + ((w.x - at.x) * budget) / d, z: at.z + ((w.z - at.z) * budget) / d };
      budget -= d;
      at = w;
    }
    return at;
  }

  function advance(g: Gnome) {
    let budget = rules.speed * rules.dt;
    while (budget > 0 && g.path.length) {
      const w = g.path[0];
      const d = dist(g.pos, w);
      if (d <= budget) {
        g.pos = { ...w };
        g.path.shift();
        budget -= d;
      } else {
        g.pos = { x: g.pos.x + ((w.x - g.pos.x) * budget) / d, z: g.pos.z + ((w.z - g.pos.z) * budget) / d };
        budget = 0;
      }
    }
  }

  function describeGhost(g: Gnome) {
    const b = g.lastBlocker === undefined ? undefined : gnomes[g.lastBlocker];
    const what = !b ? "нет помехи" : b.status === "working" ? "работающий гном" : b.status === "arrived" ? "гном на месте" : b.status === "before" ? "гном, который ещё не вышел," : b.moving ? "идущий гном" : "ждущий гном";
    const nearGoal = b && dist(b.pos, g.goal) < rules.gap + 0.3 ? ", стоит у цели" : "";
    return `${what}${nearGoal} в ${where(g.pos)}`;
  }

  const walked = gnomes.filter((g) => !setups[g.id].working);
  const arrived = walked.filter((g) => g.status === "arrived" && !Number.isNaN(g.arrivedAt));
  const replans = walked.map((g) => g.replans);
  return {
    allArrived: arrived.length === walked.length,
    lastArrival: Math.max(0, ...arrived.map((g) => g.arrivedAt)),
    walkers: walked.length,
    times: arrived.map((g) => g.arrivedAt - g.startedAt),
    ideals: arrived.map((g) => g.ideal / rules.speed),
    ghosts,
    ghostCauses,
    minGap,
    minGapWhere,
    replans,
    maxReplans: Math.max(0, ...replans),
    dancers: walked.filter((g) => g.replans > 50).length,
    pathSearches,
    pathMs,
    noPath,
    stuckAtEnd: walked.filter((g) => g.status !== "arrived").map((g) => `${where(g.pos)} → ${where(g.goal)}`),
    trace: keepTrace ? trace : undefined,
  };
}

const norm = (x: number, z: number) => {
  const l = Math.hypot(x, z) || 1;
  return { x: x / l, z: z / l };
};
