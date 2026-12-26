import { expect, type Page } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";

/** Playwright смотрит на страницу не постоянно, поэтому к проверяемому сроку добавлен запас. */
const pollingReserveMs = 1000;
/** Сколько ждать, пока сценарий готовит потерю связи. Срок здесь не проверяется. */
const preparationMs = 15_000;
const lost = "Связи нет";

Given("страница показывает {text}", async ({ application, page, site }, text: string) => {
  await site.openMainPage();
  if (text === lost) {
    // Поле и фабрики появляются вместе с первым списком. Без него на странице нечего было бы проверять.
    await expect(site.pathField.or(site.factoryGroups).first()).toBeVisible();
    await application.stop("SIGKILL");
  }
  await expect(page.getByText(text, { exact: true })).toBeVisible({ timeout: preparationMs });
});

Given("человек открыл страницу", ({ site }) => site.visit());

Given(
  "страница получила список фабрик в {int}:{int}",
  async ({ page, site }, hour: number, minute: number) => {
    await page.clock.install({ time: new Date(2026, 0, 15, hour, minute) });
    await site.visit();
    await expect(site.factoryRow).toBeVisible();
  },
);

When("человек открывает страницу", async ({ site }) => {
  await site.visit();
});

When("связь пропадает", async ({ application, page }) => {
  await application.stop("SIGKILL");
  await expect(page.getByText(lost, { exact: true })).toBeVisible({ timeout: preparationMs });
});

When(
  "приложение {seconds} ничего не присылает, но не закрывает подключение",
  async ({ application, page, site }, pauseMs: number) => {
    const office = await application.start();
    office.signal("SIGSTOP");
    await page.waitForTimeout(pauseMs);
    // Срок уже прошёл, поэтому страница должна измениться сразу.
    site.patience.ms = pollingReserveMs;
  },
);

When("человек хочет добавить место поиска", async ({ site }) => {
  await site.pathField.fill("/Volumes/work/gnomish");
});

Then("страница показывает {text}", async ({ page, site }, text: string) => {
  const timeout = site.patience.ms;
  await expect(page.getByText(text, { exact: true })).toBeVisible({ timeout });
});

Then(
  "не позже чем через {seconds} страница показывает {text}",
  async ({ page }, limitMs: number, text: string) => {
    const timeout = limitMs + pollingReserveMs;
    await expect(page.getByText(text, { exact: true })).toBeVisible({ timeout });
  },
);

Then(
  "страница советует запустить приложение командой {value}",
  async ({ page }, command: string) => {
    await expect(page.getByRole("status").getByText(command, { exact: true })).toBeVisible();
  },
);

Then("действие недоступно", async ({ site }) => {
  for (const button of site.attempt.buttons) await expect(button).toBeDisabled();
});

Then("страница говорит, что для него нужна связь с приложением", async ({ page, site }) => {
  await expect(page.getByText(site.attempt.reason)).toBeVisible();
});

Then(
  /^рядом со списком написано, что сведения получены в (\d+:\d+) и могут быть старыми$/,
  async ({ page }, time: string) => {
    const mark = `Эти сведения получены в ${time} и могут быть старыми.`;
    await expect(page.getByText(mark)).toBeVisible();
  },
);

const unclearList = `event: alive
data: {}

event: list
data: {"kind":"новый вид"}

`;

/** Приложение новее страницы. Пока `isOutdated` верно, страница получает список, которого не знает. */
async function sendUnclearList(page: Page, isOutdated: () => boolean) {
  await page.route("**/api/events", (route) =>
    isOutdated()
      ? route.fulfill({ contentType: "text/event-stream", body: unclearList })
      : route.continue(),
  );
}

Given("приложение присылает список, который страница не понимает", async ({ page, site }) => {
  await sendUnclearList(page, () => true);
  site.countRefreshes();
});

When(
  "открытая страница не понимает список обновлённого приложения",
  async ({ application, page, site }) => {
    site.countRefreshes(1);
    await sendUnclearList(page, () => site.refreshes() === 0);
    await application.stop("SIGINT");
    await application.start();
  },
);

Then("страница обновилась сама {int} раз", async ({ site }, count: number) => {
  await expect.poll(site.refreshes).toBe(count);
});
