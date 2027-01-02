import { fullName } from "../scenarios/scenario-selection.ts";
import type { BrowserTest } from "./browser-results.ts";

const secondMs = 1000;
const minuteMs = 60 * secondMs;
const longestCount = 5;
/** Столько тесты работают, когда набор вырос сильнее, чем запланировано. */
const limitMinutes = 45;

/** Сколько работал каждый сценарий. Время строк его таблицы примеров сложено. */
function addUpScenarios(tests: BrowserTest[]): Map<string, number> {
  const durations = new Map<string, number>();
  for (const { scenario, durationMs } of tests) {
    if (!scenario) continue;
    const name = fullName(scenario.capability, scenario.name);
    durations.set(name, (durations.get(name) ?? 0) + durationMs);
  }
  return durations;
}

const describeLong = ([name, durationMs]: [string, number]) =>
  `Долгий сценарий: ${name}, ${Math.round(durationMs / secondMs)} с\n`;

/** Предупреждение с такой пометкой GitHub показывает на странице проверки, даже если она прошла. */
const warn = (text: string) => (process.env.GITHUB_ACTIONS ? `::warning::${text}` : text);

// Requirement: tooling/check-layers / Предел времени сценариев
/** Неполная минута считается целой, иначе сразу за пределом стояло бы «45 мин, а предел 45 мин». */
function describeTotal(totalMs: number): string {
  const minutes = Math.ceil(totalMs / minuteMs);
  const total = `Тесты в браузере вместе работали ${minutes} мин`;
  if (minutes <= limitMinutes) return `${total}\n`;
  return warn(`${total}, а предел ${limitMinutes} мин. Ускорь самые долгие сценарии\n`);
}

// Requirement: tooling/check-layers / Время сценариев
/** Говорит, сколько вместе работали тесты, и называет самые долгие сценарии. */
export function describeTime(tests: BrowserTest[]): string {
  if (tests.length === 0) return "";
  const totalMs = tests.reduce((total, { durationMs }) => total + durationMs, 0);
  const longest = [...addUpScenarios(tests)].sort(([, a], [, b]) => b - a).slice(0, longestCount);
  return [describeTotal(totalMs), ...longest.map(describeLong)].join("");
}
