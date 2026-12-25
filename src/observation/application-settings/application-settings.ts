import { z } from "zod";
import { createApplicationFile } from "../application-file/application-file.ts";
import { type IntervalAnswer, IntervalOutcome } from "../pipeline-contract.ts";
import { isCheckInterval, usualCheckInterval } from "../pipeline-reading/check-interval.ts";

const formatVersion = 1;

/** Общие настройки приложения. Новая настройка добавляется строкой здесь. */
const settingsFileSchema = z.object({
  version: z.literal(formatVersion),
  pipelineCheckIntervalSeconds: z.number().refine(isCheckInterval).default(usualCheckInterval),
});

/** Действующие настройки и путь к файлу с ними, если он испорчен. */
export type SettingsReading = { checkIntervalSeconds: number; brokenFile: string | null };

const accepted: IntervalAnswer = { outcome: IntervalOutcome.accepted };

// Requirement: observation/pipeline-reading / Промежуток сверки сохраняется
/** Общие настройки приложения. Файл читается один раз, поэтому правка руками видна после запуска. */
export function createApplicationSettings(path: string) {
  const file = createApplicationFile(path, settingsFileSchema, {
    version: formatVersion,
    pipelineCheckIntervalSeconds: usualCheckInterval,
  });
  let current: Promise<SettingsReading> | undefined;
  let lastChange: Promise<unknown> = Promise.resolve();

  async function readFile(): Promise<SettingsReading> {
    const saved = await file.read();
    return {
      checkIntervalSeconds: saved?.pipelineCheckIntervalSeconds ?? usualCheckInterval,
      brokenFile: saved ? null : path,
    };
  }

  function read(): Promise<SettingsReading> {
    current ??= readFile();
    return current;
  }

  async function change(seconds: unknown): Promise<IntervalAnswer> {
    if (!isCheckInterval(seconds)) return { outcome: IntervalOutcome.refused };
    const { checkIntervalSeconds, brokenFile } = await read();
    if (brokenFile) return { outcome: IntervalOutcome.fileBroken, file: brokenFile };
    if (seconds === checkIntervalSeconds) return accepted;
    try {
      await file.write({ version: formatVersion, pipelineCheckIntervalSeconds: seconds });
    } catch {
      // Причин много: нет прав, кончилось место, диск отключён. Человеку важно, какой файл не записан.
      return { outcome: IntervalOutcome.notSaved, file: path };
    }
    current = Promise.resolve({ checkIntervalSeconds: seconds, brokenFile: null });
    return accepted;
  }

  return {
    read,
    /** Изменения идут по очереди, поэтому действует последнее. */
    setCheckInterval(seconds: unknown): Promise<IntervalAnswer> {
      const next = lastChange.then(() => change(seconds));
      lastChange = next.catch(() => undefined);
      return next;
    },
  };
}
export type ApplicationSettings = ReturnType<typeof createApplicationSettings>;
