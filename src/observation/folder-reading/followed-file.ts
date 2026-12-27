import { type FileHandle, open } from "node:fs/promises";

const lineEnd = "\n";

/** Файл, которого нет или который нельзя прочитать, остальным не мешает. */
export async function orNothing<Answer>(reading: Promise<Answer>): Promise<Answer | undefined> {
  try {
    return await reading;
  } catch {
    return undefined;
  }
}

async function readBytes(file: FileHandle, start: number, end: number): Promise<Buffer> {
  const { buffer, bytesRead } = await file.read({
    buffer: Buffer.alloc(Math.max(end - start, 0)),
    position: start,
  });
  return buffer.subarray(0, bytesRead);
}

/** До какого байта прочитан файл и чем кончалось прочитанное. */
type Progress = { position: number; ending: Buffer };

/** Сколько последних прочитанных байт помнить, чтобы узнать прежний файл. */
const endingLength = 200;

/** Файл начат заново, если на прежнем месте лежит уже не то, что там прочитали. */
async function isStartedAnew(file: FileHandle, { position, ending }: Progress): Promise<boolean> {
  return !(await readBytes(file, position - ending.length, position)).equals(ending);
}

/** С какого места читать файл в первый раз. Неполную первую строку пропускает. */
async function findStart(file: FileHandle, size: number, tailBytes: number): Promise<number> {
  if (size <= tailBytes) return 0;
  // Байт перед концом журнала говорит, не началась ли строка ровно на границе.
  const tail = await readBytes(file, size - tailBytes - 1, size);
  const firstLineEnd = tail.indexOf(lineEnd);
  return firstLineEnd < 0 ? size : size - tail.length + firstLineEnd + 1;
}

/**
 * Читает файл по мере того, как его дописывают. Каждую строку отдаёт один раз и только целиком.
 * В первый раз читает не больше `tailBytes` последних байт. Файл, начатый заново, читает с начала.
 */
export function followFile(
  path: string,
  accept: (line: string) => void,
  tailBytes = Number.POSITIVE_INFINITY,
) {
  let progress: Progress | undefined;

  /** С какого байта читать в этот раз. */
  async function findPosition(file: FileHandle, size: number): Promise<number> {
    if (!progress) return findStart(file, size, tailBytes);
    return (await isStartedAnew(file, progress)) ? 0 : progress.position;
  }

  async function readAdded(file: FileHandle) {
    const { size } = await file.stat();
    const position = await findPosition(file, size);
    const added = await readBytes(file, position, size);
    const wholeLines = added.subarray(0, added.lastIndexOf(lineEnd) + 1);
    if (wholeLines.length > 0) {
      const ending = Buffer.from(wholeLines.subarray(-endingLength));
      progress = { position: position + wholeLines.length, ending };
    }
    wholeLines.toString("utf8").split(lineEnd).forEach(accept);
  }

  return async () => {
    const file = await open(path);
    try {
      await readAdded(file);
    } finally {
      await file.close();
    }
  };
}
