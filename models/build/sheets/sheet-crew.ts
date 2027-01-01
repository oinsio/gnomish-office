import { cpus } from "node:os";
import { Worker } from "node:worker_threads";
import type { JobAnswer, JobRequest, PieceShape, SheetJob, WorkerStart } from "./sheet-jobs.ts";

const mostWorkers = 10;
/** Столько ядер остаётся остальным программам компьютера. */
const sparedCores = 2;

export const usualCrewSize = () => Math.max(1, Math.min(mostWorkers, cpus().length - sparedCores));

type Waiting = { resolve: (shape: PieceShape | undefined) => void; reject: (error: Error) => void };

/** Один поток, который выполняет работы по одной. */
function createCrewMember(start: WorkerStart) {
  const worker = new Worker(new URL("./sheet-worker.ts", import.meta.url), { workerData: start });
  const waiting = new Map<number, Waiting>();
  let lastId = 0;

  worker.on("message", (answer: JobAnswer) => {
    const asked = waiting.get(answer.id);
    waiting.delete(answer.id);
    if ("problem" in answer) asked?.reject(new Error(answer.problem));
    else asked?.resolve(answer.shape);
  });
  worker.on("error", (error) => {
    for (const { reject } of waiting.values()) reject(error as Error);
  });

  function perform(job: SheetJob): Promise<PieceShape | undefined> {
    const id = lastId++;
    return new Promise((resolve, reject) => {
      waiting.set(id, { resolve, reject });
      worker.postMessage({ id, job } satisfies JobRequest);
    });
  }

  return { perform, dismiss: () => worker.terminate() };
}

type CrewMember = ReturnType<typeof createCrewMember>;

/**
 * Делит работы между потоками, не больше чем между `size`. Итоги стоят в порядке работ, кто бы их ни
 * выполнил.
 */
export function createSheetCrew(start: WorkerStart, size: number) {
  const members: CrewMember[] = [];

  async function perform(jobs: SheetJob[]): Promise<(PieceShape | undefined)[]> {
    // Каждый поток заново читает описание, поэтому лишних не заводим.
    while (members.length < Math.min(size, jobs.length)) members.push(createCrewMember(start));
    const results: (PieceShape | undefined)[] = Array(jobs.length);
    let next = 0;
    const workWhileAny = async (member: CrewMember) => {
      while (next < jobs.length) {
        const index = next++;
        results[index] = await member.perform(jobs[index] as SheetJob);
      }
    };
    await Promise.all(members.map(workWhileAny));
    return results;
  }

  const dismiss = () => Promise.all(members.map((member) => member.dismiss()));
  return { perform, dismiss };
}

export type SheetCrew = ReturnType<typeof createSheetCrew>;
