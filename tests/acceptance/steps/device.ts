import { expect } from "@playwright/test";
import { PlaceRefusal } from "../device.ts";
import { Given, Then, When } from "../scenario-test.ts";

Given("часовой пояс устройства {value}", ({ device }, name: string) => device.setTimeZone(name));

Given("на устройстве {value}", ({ device }, time: string) => device.setTime(time));

Given("на устройстве {value}, {value}", ({ device }, day: string, time: string) =>
  device.setTime(time, day),
);

Given(/^на устройстве включён (тёмный|светлый) режим$/, ({ device }, mode: string) =>
  device.setDarkMode(mode === "тёмный"),
);

Given("устройство находится в точке {value}", ({ device }, point: string) => {
  const [latitude = Number.NaN, longitude = Number.NaN] = point.split(", ").map(Number);
  device.place.standAt(latitude, longitude);
});

Given("браузер не умеет рисовать трёхмерную графику", ({ device }) => device.disableGraphics());

Given("человек разрешил учитывать место", async ({ device, savedChoices }) => {
  device.place.allow();
  await savedChoices.save("use-location", true);
});

/** Что браузер ответит о месте, говорит следующая фраза сценария. */
Given("человек включил «Учитывать моё место»", async ({ savedChoices }) => {
  await savedChoices.save("use-location", true);
});

Given("человек отказал браузеру в доступе к месту", ({ device }) =>
  device.place.refuse(PlaceRefusal.denied),
);

Given("браузер не может определить место", ({ device }) =>
  device.place.refuse(PlaceRefusal.unavailable),
);

/** Сколько приложение ждёт ответа о месте. */
const patienceMs = 10_000;

Given("браузер не отвечает о месте {seconds}", ({ device }, silenceMs: number) => {
  // Браузер молчит до конца сценария, а это не меньше названного срока.
  expect(silenceMs).toBeGreaterThanOrEqual(patienceMs);
  device.place.forgetAnswer();
});

When("на устройстве включают тёмный режим", ({ device }) => device.setDarkMode(true));

When("на устройстве наступает {value}", ({ device }, time: string) => device.waitUntil(time));

When("человек разрешает браузеру назвать место", async ({ device }) => {
  await expect.poll(device.place.questions).toBeGreaterThan(0);
  device.place.allow();
});

When("человек отказывает браузеру в доступе к месту", async ({ device }) => {
  await expect.poll(device.place.questions).toBeGreaterThan(0);
  device.place.refuse(PlaceRefusal.denied);
});

Then("приложение ни разу не спросило место у браузера", async ({ device, page }) => {
  await expect(page.getByRole("switch", { name: "Учитывать моё место" })).toBeVisible();
  expect(device.place.questions()).toBe(0);
});

Then("ни один запрос страницы не содержит место устройства", async ({ device, sentRequests }) => {
  expect(device.place.questions()).toBeGreaterThan(0);
  const sent = sentRequests.all();
  expect(sent.length).toBeGreaterThan(0);
  for (const coordinate of device.place.coordinates()) {
    expect(sent.filter((request) => request.includes(String(coordinate)))).toEqual([]);
  }
});

Then("в хранилище браузера нет места устройства", async ({ device, savedChoices }) => {
  const saved = await savedChoices.readAll();
  expect(saved).toContain("use-location");
  for (const coordinate of device.place.coordinates()) {
    expect(saved).not.toContain(String(coordinate));
  }
});
