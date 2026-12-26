// Одноразовая проба правила уступания на настоящих планах цеха.
// Запуск: node prototypes/movement-probes/run-walk.ts <папка для отчёта> [runs=N] [sweep] [trace]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildProbePlan, type Point, type ProbePlan } from "./probe-plan.ts";
import { buildGrid, cellOf, createFinder, type Finder, widestFrom } from "./walk-grid.ts";
import { type GnomeSetup, type Rules, type RunResult, simulate, specRules } from "./walk-sim.ts";

const out = process.argv[2] ?? ".";
const runsArg = Number(process.argv.find((a) => a.startsWith("runs="))?.slice(5) ?? 40);
const doSweep = process.argv.includes("sweep");
const doTrace = process.argv.includes("trace");
mkdirSync(out, { recursive: true });

let seed = 12345;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];
const shuffle = <T>(list: T[]) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const int = (a: number, b: number) => a + Math.floor(random() * (b - a + 1));

type Hall = { p: ProbePlan; finder: Finder; where: (q: Point) => string; outside: Point[]; places: Point[] };
const halls = new Map<string, Hall>();
const gnomeBody = 0.35;

function hallOf(stages: number, limit: number): Hall {
  const key = `${stages}/${limit}`;
  const known = halls.get(key);
  if (known) return known;
  const p = buildProbePlan(stages, limit);
  const grid = buildGrid(p);
  const finder = createFinder(grid, gnomeBody);
  const W = p.plan.hall.width;
  const outside: Point[] = [];
  for (let k = 0; k < 24; k++) outside.push({ x: -W / 2 - 1.5 - Math.floor(k / 6) * 0.9, z: p.door.z + ((k % 6) - 2.5) * 0.9 });
  const inArea = (q: Point, a: { x: number; z: number; width: number; depth: number }) => Math.abs(q.x - a.x) <= a.width / 2 && Math.abs(q.z - a.z) <= a.depth / 2;
  const where = (q: Point) => {
    if (q.x < -W / 2 - 0.5) return "за дверью";
    if (Math.hypot(q.x - (-W / 2), q.z - p.door.z) < 2.2) return "дверном проёме";
    if (inArea(q, p.plan.waitingArea)) return "зоне ожидания";
    if (inArea(q, p.plan.restArea)) return "зоне отдыха";
    if (inArea(q, p.plan.checkersArea)) return "зоне проверяющих";
    if (p.plan.stations.some((s: { area: { x: number; z: number; width: number; depth: number } }) => inArea(q, s.area))) return "участке между верстаками";
    return "проходе";
  };
  const places = [...p.worker, ...p.floorSpots, ...p.restApproach, ...p.waitingGnome, p.door];
  const hall = { p, finder, where, outside, places };
  halls.set(key, hall);
  return hall;
}

type Scenario = "random" | "doorIn" | "doorBoth" | "headOn" | "nearWorker" | "oneZone";
const scenarios: Scenario[] = ["random", "doorIn", "doorBoth", "headOn", "nearWorker", "oneZone"];

/** Расстановка гномов для прогона. Цели все разные. */
function setupFor(h: Hall, kind: Scenario): GnomeSetup[] {
  const { p } = h;
  const n = int(1, 20);
  const carry = () => random() < 0.4;
  const delay = () => random() * 2;
  const setups: GnomeSetup[] = [];
  const used = new Set<Point>();
  const take = (list: Point[]) => {
    const free = list.filter((q) => !used.has(q));
    if (!free.length) return undefined;
    const q = pick(free);
    used.add(q);
    return q;
  };
  // Работающие гномы стоят у части верстаков и никуда не идут.
  const workers = kind === "nearWorker" ? int(3, Math.min(20, p.worker.length)) : int(0, Math.min(8, p.worker.length - 1));
  const workingAt = shuffle(p.worker).slice(0, workers);
  for (const w of workingAt) {
    used.add(w);
    setups.push({ start: w, goal: w, carrying: false, delay: 0, working: true });
  }
  const all = h.places;
  if (kind === "random") {
    for (let i = 0; i < n; i++) {
      const start = random() < 0.15 ? take(h.outside) : take(all);
      const goal = random() < 0.1 ? take(h.outside) : take(all);
      if (start && goal) setups.push({ start, goal, carrying: carry(), delay: delay() });
    }
  } else if (kind === "doorIn") {
    const inside = all.filter((q) => q !== p.door);
    for (let i = 0; i < Math.min(n, h.outside.length); i++) {
      const goal = take(inside);
      if (goal) setups.push({ start: h.outside[i], goal, carrying: carry(), delay: random() * 0.5 });
    }
  } else if (kind === "doorBoth") {
    const inside = all.filter((q) => q !== p.door);
    const outs = shuffle(h.outside);
    for (let i = 0; i < n; i++) {
      const goingOut = i % 2 === 0;
      const a = take(inside);
      const b = outs.pop();
      if (a && b) setups.push(goingOut ? { start: a, goal: b, carrying: carry(), delay: delay() } : { start: b, goal: a, carrying: carry(), delay: delay() });
    }
  } else if (kind === "headOn") {
    // Пары гномов меняются местами на противоположных концах участков или зала.
    const ends = shuffle(all);
    for (let i = 0; i + 1 < Math.min(ends.length, 2 * Math.ceil(n / 2)); i += 2) {
      const a = ends[i];
      const b = ends.reduce((best, q) => (!used.has(q) && q !== a && Math.abs(q.z - a.z) < 1.5 && Math.abs(q.x - a.x) > Math.abs(best.x - a.x) ? q : best), ends[i + 1]);
      if (used.has(a) || used.has(b)) continue;
      used.add(a);
      used.add(b);
      setups.push({ start: a, goal: b, carrying: carry(), delay: random() * 0.3 }, { start: b, goal: a, carrying: carry(), delay: random() * 0.3 });
    }
  } else if (kind === "nearWorker") {
    // Цели рядом с работающими гномами: соседние места работника и места на полу.
    const near = all.filter((q) => !used.has(q) && workingAt.some((w) => Math.hypot(w.x - q.x, w.z - q.z) < 3.5));
    for (let i = 0; i < n; i++) {
      const goal = take(near.length ? near : all);
      const start = take(all);
      if (start && goal) setups.push({ start, goal, carrying: carry(), delay: delay() });
    }
  } else {
    // Все идут в одну зону: ближайшие к зоне ожидания места.
    const wa = p.plan.waitingArea;
    const zone = [...p.waitingGnome, ...p.restApproach, ...p.worker].filter((q) => !used.has(q)).sort((a, b) => Math.hypot(a.x - wa.x, a.z - wa.z) - Math.hypot(b.x - wa.x, b.z - wa.z));
    const goals = zone.slice(0, 20);
    for (let i = 0; i < 20; i++) {
      const goal = goals[i];
      if (!goal) break;
      used.add(goal);
      const start = random() < 0.3 ? take(h.outside) : take(all.filter((q) => !goals.includes(q)));
      if (start) setups.push({ start, goal, carrying: carry(), delay: delay() });
    }
  }
  return setups;
}

const fixedHalls: [number, number][] = [
  [1, 1],
  [3, 10],
  [10, 10],
  [10, 100],
  [30, 100],
  [30, 1],
];

type Row = { hall: string; scenario: Scenario; r: RunResult };

function batch(rules: Rules, runs: number, randomHalls: number): Row[] {
  const rows: Row[] = [];
  for (const [s, l] of fixedHalls)
    for (const kind of scenarios)
      for (let k = 0; k < runs; k++) {
        const h = hallOf(s, l);
        rows.push({ hall: `${s}/${l}`, scenario: kind, r: simulate(h.finder, setupFor(h, kind), rules, h.where) });
      }
  for (let k = 0; k < randomHalls; k++) {
    const s = int(1, 30);
    const l = int(1, 100);
    const h = hallOf(s, l);
    const kind = pick(scenarios);
    rows.push({ hall: `${s}/${l}`, scenario: kind, r: simulate(h.finder, setupFor(h, kind), rules, h.where) });
  }
  return rows;
}

const quantile = (a: number[], q: number) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
const r2 = (v: number) => Math.round(v * 100) / 100;

function summarize(rows: Row[], gap = 0.6) {
  const runs = rows.length;
  const ok = rows.filter((x) => x.r.allArrived).length;
  const times = rows.flatMap((x) => x.r.times);
  const ideals = rows.flatMap((x) => x.r.ideals);
  const extra = rows.flatMap((x) => x.r.times.map((t, i) => t - x.r.ideals[i]));
  const walkers = rows.reduce((a, x) => a + x.r.walkers, 0);
  const ghosts = rows.reduce((a, x) => a + x.r.ghosts, 0);
  const minGaps = rows.map((x) => x.r.minGap).filter(Number.isFinite);
  const causes: Record<string, number> = {};
  for (const x of rows) for (const c of x.r.ghostCauses) causes[c] = (causes[c] ?? 0) + 1;
  return {
    runs,
    walkers,
    allArrivedShare: r2(ok / runs),
    lastArrivalMax: r2(Math.max(...rows.map((x) => x.r.lastArrival))),
    timeMedian: r2(quantile(times, 0.5)),
    time95: r2(quantile(times, 0.95)),
    timeMax: r2(Math.max(...times)),
    idealMedian: r2(quantile(ideals, 0.5)),
    idealMax: r2(Math.max(...ideals)),
    extraMedian: r2(quantile(extra, 0.5)),
    extra95: r2(quantile(extra, 0.95)),
    extraMax: r2(Math.max(...extra)),
    ghostsPerRun: r2(ghosts / runs),
    ghostsPerGnome: Math.round((ghosts / walkers) * 1000) / 1000,
    runsWithGhost: r2(rows.filter((x) => x.r.ghosts > 0).length / runs),
    minGap: r2(Math.min(...minGaps)),
    runsBelowGap: rows.filter((x) => x.r.minGap < gap - 0.005).length,
    maxReplans: Math.max(...rows.map((x) => x.r.maxReplans)),
    replans95: quantile(rows.flatMap((x) => x.r.replans), 0.95),
    dancersShare: Math.round((rows.reduce((a, x) => a + x.r.dancers, 0) / walkers) * 1000) / 1000,
    pathSearchesPerRun: r2(rows.reduce((a, x) => a + x.r.pathSearches, 0) / runs),
    pathMsAverage: r2(rows.reduce((a, x) => a + x.r.pathMs, 0) / rows.reduce((a, x) => a + x.r.pathSearches, 0)),
    pathMsWorstRunTotal: r2(Math.max(...rows.map((x) => x.r.pathMs))),
    noPath: rows.reduce((a, x) => a + x.r.noPath, 0),
    causes: Object.entries(causes).sort((a, b) => b[1] - a[1]).slice(0, 12),
    stuckExamples: rows.flatMap((x) => x.r.stuckAtEnd.map((s) => `${x.hall} ${x.scenario}: ${s}`)).slice(0, 8),
  };
}

function byGroup(rows: Row[], key: (x: Row) => string) {
  const groups = Object.groupBy(rows, key);
  return Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, summarize(v ?? [])]));
}

const started = Date.now();
const report: Record<string, unknown> = {};

// 1. Правило из спецификации.
const base = batch(specRules, runsArg, runsArg * 20);
report.spec = { all: summarize(base), byScenario: byGroup(base, (x) => x.scenario), byHall: byGroup(base.filter((x) => fixedHalls.some(([s, l]) => x.hall === `${s}/${l}`)), (x) => x.hall) };
console.log("spec", JSON.stringify((report.spec as { all: unknown }).all), `${(Date.now() - started) / 1000}s`);

// 2. Другие числа и поправки.
if (doSweep) {
  const variants: Record<string, Partial<Rules>> = {
    "расстояние 0,5": { gap: 0.5 },
    "расстояние 0,7": { gap: 0.7 },
    "ожидание 2 с": { ghostAfter: 2 },
    "ожидание 3 с": { ghostAfter: 3 },
    "поправка: искать путь заново через 1 с": { replanAfter: 1 },
    "поправка: отходить в сторону": { sidestep: true },
    "обе поправки": { replanAfter: 1, sidestep: true },
    "обе поправки, ожидание 3 с": { replanAfter: 1, sidestep: true, ghostAfter: 3 },
    "поправка: часы идут, пока помеха стоит": { clockOnlyWhenBlockerStill: true },
    "часы, пока помеха стоит, и поиск через 1 с": { clockOnlyWhenBlockerStill: true, replanAfter: 1 },
    "часы, пока помеха стоит, поиск через 1 с, ожидание 3 с": { clockOnlyWhenBlockerStill: true, replanAfter: 1, ghostAfter: 3 },
  };
  const sweep: Record<string, unknown> = {};
  for (const [name, change] of Object.entries(variants)) {
    seed = 12345;
    const rows = batch({ ...specRules, ...change }, Math.max(10, Math.round(runsArg / 2)), runsArg * 10);
    sweep[name] = { all: summarize(rows, change.gap ?? 0.6), byScenario: byGroup(rows, (x) => x.scenario) };
    console.log(name, JSON.stringify((sweep[name] as { all: unknown }).all), `${(Date.now() - started) / 1000}s`);
  }
  seed = 12345;
  const same = batch(specRules, Math.max(10, Math.round(runsArg / 2)), runsArg * 10);
  sweep["правило спецификации (те же прогоны)"] = { all: summarize(same), byScenario: byGroup(same, (x) => x.scenario) };
  report.sweep = sweep;
}

// 3. Ширина проходов от двери к каждому месту на настоящих планах.
const passages: Record<string, unknown> = {};
const placeDistances: Record<string, unknown> = {};
const hallsToCheck: [number, number][] = [...fixedHalls];
for (let s = 1; s <= 30; s += 1) for (const l of [1, 2, 5, 10, 25, 50, 75, 100]) hallsToCheck.push([s, l]);
for (const [s, l] of hallsToCheck) {
  const h = hallOf(s, l);
  const grid = buildGrid(h.p);
  const widest = widestFrom(grid, h.p.door);
  const kinds: Record<string, Point[]> = { worker: h.p.worker, floor: h.p.floorSpots, rest: h.p.restApproach, waiting: h.p.waitingGnome };
  const narrow: Record<string, { below08: number; below12: number; min: number; total: number }> = {};
  for (const [k, list] of Object.entries(kinds)) {
    let below08 = 0;
    let below12 = 0;
    let min = Infinity;
    for (const q of list) {
      // Лучшая клетка в полуметре от места: последние полметра гном подходит вплотную к предмету.
      let best = -1;
      for (let dx = -0.5; dx <= 0.5; dx += 0.2) for (let dz = -0.5; dz <= 0.5; dz += 0.2) best = Math.max(best, widest[cellOf(grid, q.x + dx, q.z + dz)]);
      const width = 2 * best;
      min = Math.min(min, width);
      if (width < 0.8) below08++;
      if (width < 1.2) below12++;
    }
    narrow[k] = { below08, below12, min: r2(min), total: list.length };
  }
  passages[`${s}/${l}`] = narrow;
  const pts = h.places;
  let closest = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) closest = Math.min(closest, Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z));
  placeDistances[`${s}/${l}`] = r2(closest);
}
report.passages = passages;
report.closestPlaces = placeDistances;
report.doorOpening = "1,6 м; середине гнома остаётся 0,9 м, поэтому двое в проёме не расходятся";

// 4. Записи для просмотра сверху.
if (doTrace) {
  seed = 777;
  const traces: Record<string, unknown> = {};
  for (const [name, s, l, kind] of [
    ["двадцать в одну зону, 10/100", 10, 100, "oneZone"],
    ["через дверь в обе стороны, 3/10", 3, 10, "doorBoth"],
    ["встречные, 10/10", 10, 10, "headOn"],
  ] as const) {
    const h = hallOf(s, l);
    let setups = setupFor(h, kind);
    if (kind !== "oneZone") while (setups.filter((x) => !x.working).length < 14) setups = setupFor(h, kind);
    const r = simulate(h.finder, setups, specRules, h.where, true);
    traces[name] = { stages: s, limit: l, plan: { hall: h.p.plan.hall, obstacles: h.p.obstacles, door: h.p.door }, goals: setups.map((x) => x.goal), result: { ...r, trace: undefined }, trace: r.trace };
  }
  writeFileSync(join(out, "walk-traces.json"), JSON.stringify(traces));
}

writeFileSync(join(out, "walk-report.json"), JSON.stringify(report, null, 1));
console.log("written", join(out, "walk-report.json"), `${(Date.now() - started) / 1000}s`);
