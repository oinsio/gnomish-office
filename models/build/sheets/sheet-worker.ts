import { parentPort, workerData } from "node:worker_threads";
import { reasonOf } from "../build-failure.ts";
import type { ModelDescription, Sheet } from "../model-description.ts";
import { paintPiece } from "./paint-piece.ts";
import { createPieceShaper } from "./shape-piece.ts";
import {
  type JobAnswer,
  type JobRequest,
  type PieceShape,
  pieceAt,
  type SheetJob,
  type WorkerStart,
} from "./sheet-jobs.ts";

// Работник сборки. Функции формы и краски между потоками передать нельзя, поэтому он сам читает
// описание модели.
const { descriptionUrl, sheet } = workerData as WorkerStart;
const description: ModelDescription = (await import(descriptionUrl)).default;
const { list, around } = (description.sheets[sheet] as Sheet).pieces();
const shaper = createPieceShaper(list, around);

function perform(job: SheetJob): PieceShape | undefined {
  const piece = pieceAt(list, job.piece);
  if (job.kind === "shape") return shaper.shape(piece);
  paintPiece(piece, job.shape, {
    canvas: job.canvas,
    distanceAround: shaper.distanceAround(piece),
  });
  return undefined;
}

function answer({ id, job }: JobRequest): JobAnswer {
  try {
    return { id, shape: perform(job) };
  } catch (error) {
    return { id, problem: reasonOf(error) };
  }
}

parentPort?.on("message", (request: JobRequest) => parentPort?.postMessage(answer(request)));
