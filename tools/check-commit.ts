import { quickChecks, runInOrder } from "./run-checks.ts";

// Тщательным тестам и браузеру нужна готовая сборка, поэтому они идут второй группой.
await runInOrder([
  [
    ...quickChecks,
    { name: "Сборка", command: "npm run build" },
    { name: "Границы контекстов", command: "npm run check:boundaries" },
    { name: "Неиспользуемый код", command: "knip --no-progress --treat-config-hints-as-errors" },
    { name: "Документы OpenSpec", command: "openspec validate --all --strict" },
  ],
  [
    { name: "Тщательные тесты", command: "vitest run --project thorough" },
    { name: "Тесты в браузере", command: "npm run check:browser" },
  ],
]);
