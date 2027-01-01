import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Быстрые тесты запускает `npm run check`, тщательные добавляет `npm run check:commit`,
// а тест пакета идёт только на GitHub, потому что скачивает и собирает приложение целиком.
const thoroughTests = [
  "src/**/*.server.test.ts",
  "models/**/*.slow.test.ts",
  "tools/**/*.test.ts",
  "tests/fixtures/*.test.ts",
];

export const fastTests = {
  plugins: [react()],
  test: {
    name: "fast",
    include: ["src/**/*.test.{ts,tsx}", "models/**/*.test.ts"],
    exclude: thoroughTests,
    // Без этого упавший тест печатает всю страницу, и причина теряется в сотнях строк.
    env: { DEBUG_PRINT_LIMIT: "0" },
  },
};

export default defineConfig({
  test: {
    projects: [
      fastTests,
      {
        test: {
          name: "thorough",
          include: thoroughTests,
          // Эти тесты идут вместе с браузером, и на занятом компьютере программы запускаются долго.
          // Двум тестам, которые сами запускают Playwright, тогда не хватает и 20 секунд.
          testTimeout: 60_000,
          // Обычной секунды не хватает, чтобы шесть раз подряд запустить Git.
          expect: { poll: { timeout: 10_000 } },
        },
      },
      {
        test: {
          name: "package",
          include: ["tests/package/**/*.test.ts"],
          testTimeout: 600_000,
          hookTimeout: 600_000,
        },
      },
    ],
  },
});
