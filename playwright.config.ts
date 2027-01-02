import { defineConfig, devices } from "@playwright/test";
import { defineBddProject } from "playwright-bdd";
import { usualWaitMs } from "./tests/acceptance/usual-wait.ts";
import {
  mostFailures,
  resultsFile,
  scenariosProject,
} from "./tools/browser-results/browser-results.ts";
import { partFile } from "./tools/browser-results/part-results.ts";
import { stepFiles } from "./tools/change-selection/selection-rules.ts";
import { readPart } from "./tools/scenarios/part.ts";

/**
 * На Mac браузер рисует цех видеокартой. Без неё первый кадр занимает процессор на несколько секунд,
 * и соседние сценарии не дожидаются страницы. На серверах GitHub видеокарты нет, там рисует процессор.
 */
const drawByGraphicsCard = process.platform === "darwin" ? ["--use-angle=metal"] : [];

/** GitHub файлы со следами не сохраняет, а их запись замедляет тесты. На своём компьютере по следам разбирают падение. */
const keepTrace = process.env.CI ? "off" : "retain-on-failure";

/** В одном тесте бывает несколько долгих ожиданий подряд. */
const longestTestMs = 120_000;

const part = readPart(process.env.PART);
/** Эти тесты занимают меньше полуминуты, поэтому их не делят, а целиком отдают первой части. */
const otherTests = { name: "browser", testDir: "tests/browser" };
const isFirstOrWhole = !part || part.number === 1;

/** Сценарии из спецификаций и то, что видно только в настоящем браузере. */
export default defineConfig({
  fullyParallel: true,
  forbidOnly: true,
  timeout: longestTestMs,
  maxFailures: mostFailures,
  expect: { timeout: usualWaitMs },
  // Второй отчёт читает полная проверка, чтобы назвать сценарии, которые пропустил бы отбор.
  reporter: [["line"], ["json", { outputFile: part ? partFile(part) : resultsFile }]],
  use: {
    ...devices["Desktop Chrome"],
    locale: "ru-RU",
    trace: keepTrace,
    actionTimeout: usualWaitMs,
    launchOptions: { args: drawByGraphicsCard },
  },
  projects: [
    ...(isFirstOrWhole ? [otherTests] : []),
    // Сценарии из спецификаций. Файлы для них готовит `npm run check:browser`.
    defineBddProject({
      name: scenariosProject,
      featuresRoot: ".features-gen/features",
      features: ".features-gen/features/**/*.feature",
      // Метку получают исключения и сценарии, до которых работа ещё не дошла.
      tags: "not @skipped",
      steps: stepFiles,
      // Одна фраза в GIVEN создаёт положение дел, а в THEN проверяет его. Код у них разный.
      matchKeywords: true,
      outputDir: ".features-gen/tests",
    }),
  ],
});
