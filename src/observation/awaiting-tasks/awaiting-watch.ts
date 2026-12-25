import type { Clock } from "../../shared/clock.ts";
import {
  AskingTrouble,
  type AwaitingList,
  type AwaitingTasks,
  type Factory,
  factoryKey,
  isSameFactory,
} from "../contract.ts";
import { late, within } from "../folder-reading/deadline.ts";
import type { StartedProgram } from "../program-run/program-run.ts";
import { createAskingSchedule } from "./asking-schedule.ts";
import type { AskingTarget } from "./awaiting-knowledge.ts";
import { translateBoard } from "./board-format.ts";
import type { StartBoard } from "./board-run.ts";
import { createKnownTargets, type FollowedFactory } from "./known-targets.ts";

const answerLimitMs = 30_000;
/** Приложение должно завершиться за 2 секунды, поэтому ждёт программы меньше обычного. */
const graceAtExitMs = 1000;

type Surroundings = {
  startBoard: StartBoard;
  clock: Clock;
  /** Получает сведения при каждом изменении. */
  tell: (tasks: AwaitingTasks) => void;
};

const projectKey = ({ home, project }: Factory) => JSON.stringify([home, project]);

/** Замечает, что фабрика взяла или отпустила задачу. */
function createTaskEvents() {
  const lastSeen = new Map<string, string>();
  /** Проекты, фабрики которых с прошлого раза взяли или отпустили задачу. */
  return (factories: readonly FollowedFactory[]): Set<string> => {
    const changed = new Set<string>();
    for (const { factory, taskIds } of factories) {
      if (!taskIds) continue;
      const key = factoryKey(factory);
      const seen = JSON.stringify([...taskIds].sort());
      const before = lastSeen.get(key);
      if (before !== undefined && before !== seen) changed.add(projectKey(factory));
      lastSeen.set(key, seen);
    }
    return changed;
  };
}

/** Спрашивает исполняемые файлы и останавливает те, что молчат. */
function createAsking(startBoard: StartBoard) {
  const started = new Set<StartedProgram>();

  /** Ответ получает `accept`, а сам вызов кончается, только когда программа завершилась. */
  async function ask(
    target: AskingTarget,
    accept: (answer: AwaitingList | AskingTrouble) => void,
  ): Promise<void> {
    const board = startBoard(target);
    started.add(board);
    const run = await within(answerLimitMs, board.run);
    if (run === late) {
      accept({ reason: AskingTrouble.silent });
      await board.stop();
    } else {
      accept(translateBoard(run, target.executable));
    }
    started.delete(board);
  }

  const stopAll = async () => {
    await Promise.all([...started].map((board) => board.stop(graceAtExitMs)));
  };
  return { ask, stopAll };
}

// Requirement: observation/awaiting-tasks / Откуда берутся задачи в ожидании
// Requirement: observation/awaiting-tasks / Запрос после события фабрики
// Requirement: observation/awaiting-tasks / Обновление по просьбе человека
// Requirement: observation/awaiting-tasks / Отказ одного исполняемого файла не мешает остальным
/** Узнаёт задачи в ожидании у исполняемых файлов названных фабрик. */
export function createAwaitingWatch({ startBoard, clock, tell }: Surroundings) {
  const known = createKnownTargets();
  const { ask, stopAll } = createAsking(startBoard);
  const findChangedProjects = createTaskEvents();
  const tellAll = () => tell(known.describe());

  const schedule = createAskingSchedule(async (key) => {
    const target = known.startAsking(key);
    if (!target) return;
    tellAll();
    await ask(target, (answer) => {
      known.accept(key, answer, clock.now());
      tellAll();
    });
  }, clock);

  return {
    /** Вызывается после каждого чтения файлов фабрик. */
    follow(factories: readonly FollowedFactory[]) {
      const changedProjects = findChangedProjects(factories);
      schedule.follow(known.follow(factories));
      known
        .keysOf((factory) => changedProjects.has(projectKey(factory)))
        .forEach(schedule.askAfterEvent);
      tellAll();
    },
    askNow: (wanted: Factory) =>
      known.keysOf((factory) => isSameFactory(factory, wanted)).forEach(schedule.askNow),
    /** Открытых страниц не осталось. Начатые запросы доходят до конца. */
    stop: schedule.stop,
    /** Приложение завершается, поэтому программы нужно остановить. */
    stopPrograms() {
      schedule.stop();
      return stopAll();
    },
  };
}
