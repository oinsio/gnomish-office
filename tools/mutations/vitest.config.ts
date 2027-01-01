import { defineConfig } from "vitest/config";
import { fastTests } from "../../vitest.config.ts";

// Тесты, которые лежат прямо в `tools`, проверяют проект целиком через другие программы.
// Мутацию они не увидят, поэтому здесь только тесты из папок внутри `tools`.
export default defineConfig({
  ...fastTests,
  test: {
    ...fastTests.test,
    include: [...fastTests.test.include, "tools/*/**/*.test.ts"],
    exclude: ["src/**/*.server.test.ts", "models/**/*.slow.test.ts"],
  },
});
