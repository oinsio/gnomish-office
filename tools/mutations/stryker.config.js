import { fileURLToPath } from "node:url";

export default {
  testRunner: "vitest",
  vitest: { configFile: "tools/mutations/vitest.config.ts" },
  coverageAnalysis: "perTest",
  // Замена текстов почти всегда выживает и ничего полезного не говорит.
  mutator: { excludedMutations: ["StringLiteral"] },
  // Процента здесь нет нарочно: важны сами пробелы, а не число.
  reporters: ["clear-text", "result"],
  // Пишет в конце, сколько мутаций проверено и сколько не замечено.
  appendPlugins: [fileURLToPath(new URL("result-reporter.ts", import.meta.url))],
  clearTextReporter: { logTests: false, reportTests: false, reportScoreTable: false },
  // В этих папках лежат ссылки и большие файлы. Stryker копирует проект и на ссылках останавливается.
  ignorePatterns: [".claude", ".agents", ".features-gen", "prototypes", "dist"],
  // Настройки TypeScript 7 Stryker читать не умеет, а быстрым тестам они не нужны. Поэтому
  // здесь назван файл, которого нет.
  tsconfigFile: "no-tsconfig.json",
};
