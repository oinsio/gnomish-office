import { Temporal } from "../../shared/clock.ts";
import { CheckKeeper } from "../../workshop/pipeline.ts";
import {
  CheckOutcome,
  ConsultVerdict,
  Happening,
  type ZonelessObservation,
} from "../../workshop/task-observation.ts";
import { CheckWord, SeverityWord, taskNumberIn } from "../factory-words/factory-words.ts";

/** `2026-12-16 14:28:25,479 [поток] INFO  [taskId=…, stage=…, attempt=0, component=] имя - слова`. */
const linePattern =
  /^(?<date>\d{4}-\d{2}-\d{2}) (?<time>\S+) .*?\[taskId=(?<taskId>[^,\]]+), stage=(?<stage>[^,\]]+), attempt=(?<attempt>\d+),[^\]]*\] \S+ - (?<words>.*)$/;

const startedPattern = /^check started: (?<name>.*)$/;
/**
 * `check finished: command:npm test -> Fail (blocking)`. Название проверки само может содержать
 * стрелку, поэтому исход стоит после последней.
 */
const finishedPattern = /^check finished: (?<name>.*) -> (?<word>\w+)(?: \((?<severity>\w+)\))?$/;
/** `arbiter consulted: task=…, stage=…, round=0, verdict=cannot-decide, author=claude`. */
const consultedPattern = /^arbiter consulted: .*?\bverdict=(?<verdict>[\w-]+)/;
/** `round finished: tokens={…}, summary={"outcome":"decision_request",…}`. */
const roundPattern = /^round finished: .*?\bsummary=(?<summary>.*)$/;
const attemptPattern = /^attempt started\b/;

const question = '"outcome":"decision_request"';

const keepers = new Map<string | undefined, CheckKeeper>([
  [CheckWord.command, CheckKeeper.kitten],
  [CheckWord.builtin, CheckKeeper.kitten],
  [CheckWord.external, CheckKeeper.kitten],
  [CheckWord.judge, CheckKeeper.judge],
]);
const outcomes = new Map<string | undefined, CheckOutcome>([
  ["Pass", CheckOutcome.passed],
  ["Fail", CheckOutcome.failed],
  ["CannotVerify", CheckOutcome.cannotVerify],
]);
const verdicts = new Map<string | undefined, ConsultVerdict>([
  ["decided", ConsultVerdict.decided],
  ["cannot-decide", ConsultVerdict.cannotDecide],
  ["cannot-consult", ConsultVerdict.cannotConsult],
]);

/** Слово до двоеточия говорит, кто выполняет проверку. У обрезанного названия его нет. */
const keeperOf = (name = ""): CheckKeeper | null => keepers.get(/^(\w+):/.exec(name)?.[1]) ?? null;

function readCheck(words: string) {
  const started = startedPattern.exec(words)?.groups;
  if (started) return { kind: Happening.checkStarted, keeper: keeperOf(started.name) };
  const finished = finishedPattern.exec(words)?.groups;
  if (!finished) return undefined;
  return {
    kind: Happening.checkFinished,
    keeper: keeperOf(finished.name),
    checkIndex: null,
    outcome: outcomes.get(finished.word) ?? CheckOutcome.unknown,
    isAdvisory: finished.severity === SeverityWord.advisory,
  };
}

function readConsult(words: string) {
  const verdict = verdicts.get(consultedPattern.exec(words)?.groups?.verdict);
  return verdict && { kind: Happening.arbiterConsulted, verdict };
}

// Requirement: observation/factory-log / Начало попытки по текстовому журналу
// Requirement: observation/factory-log / Вопрос гнома и арбитр по текстовому журналу
/** О чём говорит строка. Слова агентов дальше этой функции не идут. */
function readWords(words: string) {
  if (attemptPattern.test(words)) return { kind: Happening.attemptStarted };
  if (roundPattern.exec(words)?.groups?.summary?.includes(question)) {
    return { kind: Happening.questionAsked };
  }
  return readConsult(words) ?? readCheck(words);
}

function orNull<Value>(read: () => Value): Value | null {
  try {
    return read();
  } catch {
    return null;
  }
}

/** Пояс в строке обычно не назван. Если он есть, время переведено во всемирное. */
function readTime(date: string, time: string): Temporal.PlainDateTime | null {
  const text = `${date}T${time}`;
  const exact = orNull(() => Temporal.Instant.from(text));
  if (exact) return exact.toZonedDateTimeISO("UTC").toPlainDateTime();
  return orNull(() => Temporal.PlainDateTime.from(text));
}

// Requirement: observation/factory-log / Проверки по текстовому журналу
// Requirement: observation/factory-log / Незнакомая строка текстового журнала
// Requirement: observation/factory-log / Слова агентов остаются в приложении
/** Наблюдение из строки текстового журнала. Строку незнакомого вида пропускает. */
export function translateLogLine(line: string): ZonelessObservation | undefined {
  const parts = linePattern.exec(line)?.groups;
  if (!parts) return undefined;
  const { date = "", time = "", taskId = "", stage = "", attempt, words = "" } = parts;
  const fact = readWords(words);
  if (!fact || !orNull(() => Temporal.PlainDate.from(date))) return undefined;
  return {
    taskNumber: taskNumberIn(taskId),
    stage,
    attempt: Number(attempt),
    localTime: readTime(date, time),
    ...fact,
  };
}
