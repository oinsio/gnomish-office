import { networkInterfaces } from "node:os";
import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";

/** Без сети берём второй адрес этого компьютера. На нём приложение тоже не должно отвечать. */
const networkAddress = () =>
  Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .find(({ family, internal }) => family === "IPv4" && !internal)?.address ?? "[::1]";

const factoryListAddress = "/api/events";
const placesAddress = "/api/search-places";

Given("адрес компьютера в домашней сети {value}", ({ application }, address: string) => {
  application.nameAddress(address, networkAddress());
});

When("телефон из той же сети открывает {value}", ({ application }, address: string) => {
  application.connect(application.real(address));
});

Then("подключение не устанавливается", async ({ application }) => {
  expect(await application.isAnswering()).toBe(true);
  await expect(application.connection()).rejects.toThrow();
});

/** Адрес без сайта называет страницу приложения, и она открывается во втором окне. */
const isOwnPage = (address: string) => address.startsWith("/");

/** Человек разрешил чужому сайту обращаться к этому компьютеру, и защищает только приложение. */
Given(
  "в том же браузере открыта страница {value}",
  async ({ context, page, secondSite }, address: string) => {
    if (isOwnPage(address)) return secondSite.visit(address);
    await context.grantPermissions(["local-network-access"], { origin: address });
    const blank = { contentType: "text/html", body: "<h1>Чужой сайт</h1>" };
    await page.route(`${address}/**`, (route) => route.fulfill(blank));
    await page.goto(address);
  },
);

When("эта страница просит приложение добавить место поиска", async ({ computer, site }) => {
  const home = "/Volumes/work/gnomish";
  computer.addPath(home, "projects/");
  await site.askFromForeignPage(placesAddress, { path: computer.real(home) });
});

Given(
  "имя {value} указывает на адрес {value}",
  ({ application }, name: string, address: string) => {
    // Адрес остаётся прежним, а приложение видит чужое имя в заголовке запроса.
    expect(application.address()).toContain(address);
    application.nameAddress(name, name);
  },
);

When(
  "браузер запрашивает список фабрик по адресу {value}",
  async ({ application }, address: string) => {
    const { host } = new URL(application.real(address));
    await application.send({ method: "GET", path: factoryListAddress, headers: { host } });
  },
);

Then("приложение отвечает отказом", ({ application }) => {
  const { status, body } = application.lastAnswer();
  const isRefused = status === 403 || JSON.parse(body).outcome === "refused";
  expect(isRefused).toBe(true);
});

Then("список фабрик не передан", ({ application }) => {
  expect(application.lastAnswer().body).toBe("");
});
