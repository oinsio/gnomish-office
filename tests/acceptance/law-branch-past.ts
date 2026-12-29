import type { LawCommits, PipelineBranch, ProjectPipelines } from "./project-pipelines.ts";

const hourMs = 3_600_000;
export const minuteMs = 60_000;

/** Коммит ветки для новых задач, о котором говорит сценарий. */
export type LawCommitName = "oldest" | "previous" | "current";

/** Коммит закона и момент, когда копия ветки с сервера на него перешла. */
type Move = { commit: string; atMs: number };

/** Что сценарий сказал о коммитах ветки для новых задач одного проекта. */
type ProjectPast = {
  oldest?: Move;
  previous?: Move;
  /** Коммиты, с которых ветка уже ушла, потому что сценарий сказал о новом коммите. */
  left: Move[];
  /** Когда ветка перешла на нынешний коммит. */
  currentAtMs: number;
  /** Клон не помнит сдвигов ветки раньше этого момента. */
  historyStartsMs: number;
};

export const moment = (ms: number) => new Date(ms).toISOString();

/**
 * Прошлое ветки для новых задач, каким его описал сценарий. Самый старый коммит появился трое
 * суток назад, прежний двое, нынешний сутки назад.
 */
export function createBranchPast(
  pipelines: ProjectPipelines,
  commits: LawCommits,
  startMs: number,
) {
  const pasts = new Map<string, ProjectPast>();

  function pastOf(project: string): ProjectPast {
    const known = pasts.get(project);
    if (known) return known;
    const fresh = { left: [], currentAtMs: startMs - 24 * hourMs, historyStartsMs: 0 };
    pasts.set(project, fresh);
    return fresh;
  }

  const current = (project: string): Move => ({
    commit: commits.currentCommit(project),
    atMs: pastOf(project).currentAtMs,
  });

  /** Записывает историю ветки для новых задач так, как её описал сценарий. */
  function writeHistory(project: string) {
    const { oldest, previous, left, historyStartsMs } = pastOf(project);
    const moves = [oldest, previous, ...left, current(project)]
      .flatMap((move) => move ?? [])
      .filter(({ atMs }) => atMs >= historyStartsMs);
    commits.writeHistory(
      project,
      moves.map(({ commit, atMs }) => ({ commit, at: moment(atMs) })),
    );
  }

  /** Коммит, которого в основной ветке уже нет. Без правки в нём то же, что в основной ветке. */
  function describeEarlier(
    project: string,
    name: "oldest" | "previous",
    change: (branch: PipelineBranch) => void = () => {},
  ) {
    const daysAgo = name === "oldest" ? 3 : 2;
    const commit = commits.commitAside(project, name, change);
    pastOf(project)[name] = { commit, atMs: startMs - daysAgo * 24 * hourMs };
    writeHistory(project);
  }

  function find(project: string, name: LawCommitName): Move {
    if (name === "current") return current(project);
    if (!pastOf(project)[name]) describeEarlier(project, name);
    const move = pastOf(project)[name];
    if (!move) throw new Error(`Сценарий не описал коммит ${name} проекта ${project}`);
    return move;
  }

  /** В ветку для новых задач приходит новый коммит: через час после прежнего. */
  function moveOn(project: string) {
    const past = pastOf(project);
    past.left.push(current(project));
    past.currentAtMs += hourMs;
    pipelines.change(project, () => {});
    writeHistory(project);
  }

  /** Клон забывает сдвиги ветки раньше этого момента, как после чистки истории Git. */
  function forgetBefore(project: string, atMs: number) {
    pastOf(project).historyStartsMs = atMs;
    writeHistory(project);
  }

  return { describeEarlier, find, moveOn, writeHistory, forgetBefore };
}
