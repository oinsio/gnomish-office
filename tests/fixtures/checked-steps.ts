import { createBdd } from "playwright-bdd";

const { Step } = createBdd();
const failing = (process.env.FAILING_SCENARIOS ?? "").split("\n");

// Эти шаги выполняет настоящий Playwright в пробном проекте. Страницу они не просят, поэтому браузер
// не открывается.
Step("проходит минута", () => undefined);
Step("ничего не меняется", ({ $testInfo }) => {
  const [, capability, , scenario] = $testInfo.titlePath;
  if (failing.includes(`${capability} / ${scenario}`)) throw new Error("Сценарий падает нарочно");
});
