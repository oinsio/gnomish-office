import type { Clock } from "../../shared/clock.ts";
import type {
  ApplicationSettings,
  SettingsReading,
} from "../application-settings/application-settings.ts";
import { type Factory, type FactoryExecutable, Knowledge } from "../contract.ts";
import { createCheckSchedule } from "../git/check-schedule.ts";
import { isTrouble } from "../git/git-trouble.ts";
import type {
  IntervalAnswer,
  PipelineKnowledge,
  Pipelines,
  PipelineTrouble,
} from "../pipeline-contract.ts";
import { isReadFrom, knowPipelineOf, nothingKnown } from "./pipeline-knowledge.ts";
import type { PipelineSource, ReadPipeline } from "./pipeline-source.ts";

type Surroundings = {
  source: PipelineSource;
  settings: ApplicationSettings;
  clock: Clock;
  /** Получает сведения при каждом изменении. */
  tell: (pipelines: Pipelines) => void;
};

/** Фабрика и клон, из которого читается её конвейер. */
type FactoryWithClone = { factory: Factory; executable: FactoryExecutable };

const toKnowledge = (result: ReadPipeline | PipelineTrouble): PipelineKnowledge =>
  isTrouble(result)
    ? { state: Knowledge.unknown, trouble: result }
    : { state: Knowledge.known, ...result };

// Requirement: observation/pipeline-reading / Конвейер неизвестен
// Requirement: observation/pipeline-reading / Повтор после отказа
/** Читает конвейеры названных фабрик и сверяет их с Git. Один клон читается один раз на всех. */
export function createPipelineWatch({ source, settings, clock, tell }: Surroundings) {
  /** Что известно о каждом клоне. О клоне, который никому не нужен, ничего не помнит. */
  const known = new Map<string, PipelineKnowledge>();
  /** Фабрик нет, пока не открыта ни одна страница. */
  let followed: readonly FactoryWithClone[] | undefined;
  let current: SettingsReading | undefined;
  const schedule = createCheckSchedule(check, clock);

  function tellAll() {
    if (!followed || !current) return;
    tell({
      factories: followed.map(({ factory, executable }) => ({
        factory,
        knowledge: knowPipelineOf(executable, known),
      })),
      checkIntervalSeconds: current.checkIntervalSeconds,
      brokenSettingsFile: current.brokenFile,
    });
  }

  /** Узнаёт коммит, и если конвейер из него ещё не прочитан, читает. */
  async function check(clone: string): Promise<void> {
    const commit = await source.findCommit(clone);
    if (isTrouble(commit)) accept(clone, commit);
    else if (!isReadFrom(known.get(clone) ?? nothingKnown, commit)) {
      accept(clone, await source.read(clone, commit));
    }
    // Об отказе уже сказано, но Git, который молчал, мог ещё не остановиться.
    await source.whenStopped(clone);
  }

  function accept(clone: string, result: ReadPipeline | PipelineTrouble) {
    // Клон могли поменять, пока шло чтение. Тогда о прежнем уже ничего не помнят.
    if (!known.has(clone)) return;
    known.set(clone, toKnowledge(result));
    tellAll();
  }

  /** Перечитывает настройки и начинает сверять клоны названных фабрик. */
  async function applySettings() {
    current = await settings.read();
    schedule.changeInterval(current.checkIntervalSeconds);
    followClones();
  }

  /** О клоне, который больше не нужен, забываем. */
  function forgetOthers(clones: ReadonlySet<string>) {
    for (const clone of known.keys()) if (!clones.has(clone)) known.delete(clone);
  }

  function followClones() {
    const clones = new Set(followed?.flatMap(({ executable }) => executable.clone ?? []));
    forgetOthers(clones);
    for (const clone of clones) known.set(clone, known.get(clone) ?? nothingKnown);
    if (current) schedule.follow(clones);
    tellAll();
  }

  /** Вызывается после каждого чтения сведений о фабриках. */
  function follow(factories: readonly FactoryWithClone[]) {
    followed = factories;
    if (current) followClones();
    else void applySettings();
  }

  async function setCheckInterval(seconds: unknown): Promise<IntervalAnswer> {
    const answer = await settings.setCheckInterval(seconds);
    await applySettings();
    return answer;
  }

  /** Открытых страниц не осталось. Начатое чтение доходит до конца. */
  function stop() {
    followed = undefined;
    followClones();
  }

  /** Приложение завершается, поэтому Git нужно остановить. */
  function stopPrograms() {
    // Иначе вместо остановленного Git сразу началась бы просроченная сверка.
    stop();
    return source.stopAll();
  }

  return { follow, setCheckInterval, stop, stopPrograms };
}
export type PipelineWatch = ReturnType<typeof createPipelineWatch>;
