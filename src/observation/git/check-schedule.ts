import type { Clock } from "../../shared/clock.ts";

const msInSecond = 1000;

type CheckedClone = {
  /** Когда началась последняя сверка. Пока её не было, следующая идёт сразу. */
  lastStartMs: number | undefined;
  isChecking: boolean;
  isFollowed: boolean;
  timer: NodeJS.Timeout | undefined;
};

const newClone = (): CheckedClone => ({
  lastStartMs: undefined,
  isChecking: false,
  isFollowed: false,
  timer: undefined,
});

// Requirement: observation/pipeline-reading / Свежесть конвейера
/**
 * Решает, когда сверять каждый клон. Срок считается от начала прежней сверки, а новая не
 * начинается, пока прежняя не кончилась.
 */
export function createCheckSchedule(check: (clone: string) => Promise<void>, clock: Clock) {
  const clones = new Map<string, CheckedClone>();
  let intervalMs = 0;
  const nowMs = () => clock.now().epochMilliseconds;

  function waitMs({ lastStartMs }: CheckedClone): number {
    return lastStartMs === undefined ? 0 : Math.max(0, lastStartMs + intervalMs - nowMs());
  }

  function plan(path: string, clone: CheckedClone) {
    clearTimeout(clone.timer);
    if (!clone.isFollowed || clone.isChecking) return;
    const delayMs = waitMs(clone);
    if (delayMs === 0) void start(path, clone);
    else clone.timer = setTimeout(() => void start(path, clone), delayMs);
  }

  async function start(path: string, clone: CheckedClone) {
    clone.isChecking = true;
    clone.lastStartMs = nowMs();
    await check(path);
    clone.isChecking = false;
    plan(path, clone);
  }

  function forget(clone: CheckedClone) {
    clearTimeout(clone.timer);
    clone.isFollowed = false;
    clone.lastStartMs = undefined;
  }

  function remember(path: string) {
    const known = clones.get(path);
    if (known?.isFollowed) return;
    const clone = known ?? newClone();
    clone.isFollowed = true;
    clones.set(path, clone);
    plan(path, clone);
  }

  /** Сверяет ровно эти клоны. Новый сверяется сразу. */
  function follow(paths: ReadonlySet<string>) {
    for (const [path, clone] of clones) if (!paths.has(path)) forget(clone);
    for (const path of paths) remember(path);
  }

  /** Меняет промежуток. Срок пересчитывается от последней сверки. */
  function changeInterval(seconds: number) {
    intervalMs = seconds * msInSecond;
    for (const [path, clone] of clones) plan(path, clone);
  }

  return { follow, changeInterval };
}
