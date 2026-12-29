import { expect, type Page } from "@playwright/test";
import type { Application } from "./application.ts";
import { annaHome } from "./human-computer.ts";
import type { SavedChoices } from "./saved-choices.ts";
import type { Site } from "./site.ts";

type Point = { x: number; y: number; z: number };

/** Вид на цех в том виде, в котором приложение хранит его в браузере. */
export type SavedView = {
  hall: { width: number; depth: number };
  position: Point;
  target: Point;
};

/** Точка на экране, от которой человек тянет цех. */
type ScreenPoint = { x: number; y: number };

/** Движения мыши и пальцев по цеху. */
function createGestures(page: Page) {
  const canvas = page.locator("canvas");

  async function centre(): Promise<ScreenPoint> {
    const box = await canvas.boundingBox();
    if (!box) throw new Error("Сцены на странице нет");
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }

  async function drag(button: "left" | "right", { x, y }: ScreenPoint) {
    const start = await centre();
    await page.mouse.move(start.x, start.y);
    await page.mouse.down({ button });
    await page.mouse.move(start.x + x, start.y + y, { steps: 8 });
    await page.mouse.up({ button });
  }

  /** Отрицательное число приближает цех, положительное отдаляет. */
  async function scroll(distance: number) {
    const { x, y } = await centre();
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, distance);
  }

  /** Каждый шаг называет, где в этот миг стоят пальцы, считая от середины сцены. */
  async function touch(steps: ScreenPoint[][]) {
    const { x, y } = await centre();
    const session = await page.context().newCDPSession(page);
    for (const [index, fingers] of steps.entries()) {
      await session.send("Input.dispatchTouchEvent", {
        type: index === 0 ? "touchStart" : "touchMove",
        touchPoints: fingers.map((finger, id) => ({ x: x + finger.x, y: y + finger.y, id })),
      });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }

  return {
    turn: () => drag("left", { x: 160, y: 0 }),
    tiltDown: () => drag("left", { x: 0, y: -600 }),
    shift: (distance: number) => drag("right", { x: distance, y: 0 }),
    scroll,
    turnByFinger: () => touch([0, 40, 80, 120].map((x) => [{ x, y: 0 }])),
    spreadFingers: () =>
      touch(
        [30, 60, 90, 120].map((x) => [
          { x: -x, y: 0 },
          { x, y: 0 },
        ]),
      ),
  };
}

/** Открытая карточка закрывает собой кнопку выхода, и тогда человек выходит кнопкой «Назад» браузера. */
async function leaveWorkshop(page: Page) {
  if (await page.getByRole("dialog").isVisible()) await page.goBack();
  else await page.getByRole("button", { name: "Выйти из цеха" }).click();
}

/** Словесное описание сцены, которое получает программа чтения с экрана. */
function findDescription(page: Page) {
  const area = page.getByRole("region", { name: /^(Описание цеха|Workshop description)$/ });
  const facts = area.getByRole("listitem");

  /** Строка описания, которая начинается этими словами: `Мест судей: 2`. */
  const fact = (caption: string) => facts.filter({ hasText: new RegExp(`^${caption}: `) });

  /** Описание сжато в точку, и всё, что не поместилось, обрезано. */
  async function expectHidden() {
    const { width = 0, height = 0 } = (await area.boundingBox()) ?? {};
    expect(width * height).toBeLessThanOrEqual(1);
    await expect(area).toHaveCSS("overflow", "hidden");
  }

  return {
    area,
    expectHidden,
    facts,
    stations: area.getByRole("list", { name: /^(Участки|Stations)$/ }).getByRole("listitem"),
    /** Задачи цеха и отдыхающие гномы. */
    tasks: area
      .getByRole("list", { name: /^(Задачи и гномы|Tasks and gnomes)$/ })
      .getByRole("listitem"),
    fact,
    expectFact: (caption: string, value: string) =>
      expect(fact(caption)).toHaveText(`${caption}: ${value}`),
    bigLine: area.locator(".sign-phrase"),
    smallLine: area.locator(".sign-status"),
    outlined: area.locator(".outlined-thing"),
  };
}

type Neighbours = { site: Site; savedChoices: SavedChoices; application: Application };

/** Страница цеха глазами человека. */
export function createWorkshopPage(page: Page, { site, savedChoices, application }: Neighbours) {
  const description = findDescription(page);
  const failure = page.getByRole("alert");
  const overviewButton = page.getByRole("button", { name: "Обзор", exact: true });
  /** То, что сценарий запомнил до проверяемого действия. */
  const remembered: { view?: SavedView; plan?: string[]; phrase?: string } = {};

  async function open(project: string) {
    const place = new URLSearchParams({
      home: application.real(annaHome),
      project,
      instance: "default",
    });
    await site.visit(`/workshop?${place}`);
  }

  const enter = () =>
    page.getByRole("button", { name: /^(Войти в цех|Enter the workshop)$/ }).click();
  const leave = () => leaveWorkshop(page);

  /** Ждёт, пока страница покажет цех или скажет, почему не может. */
  const waitUntilShown = () => expect(description.area.or(failure).first()).toBeVisible();

  /** Вид на цех этой фабрики. Пока камера показывает обзор, сохранять нечего. */
  async function savedView(project: string): Promise<SavedView | undefined> {
    const views = ((await savedChoices.read("camera-views")) ?? {}) as Record<string, SavedView>;
    return Object.entries(views).find(([key]) => key.includes(project))?.[1];
  }

  /** Фабрика, цех которой открыт. */
  const project = () => new URL(page.url()).searchParams.get("project") ?? "";

  /** Вид, который человек только что изменил. */
  async function changedView(): Promise<SavedView> {
    await expect(overviewButton).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => savedView(project())).toBeDefined();
    const view = await savedView(project());
    if (!view) throw new Error("Вид на цех не сохранён");
    return view;
  }

  /** Приближает цех и запоминает, каким стал вид. */
  async function zoomIn() {
    await expect(description.area).toBeVisible();
    await gestures.scroll(-400);
    remembered.view = await changedView();
  }

  /** Запоминает план и вывеску, чтобы потом сравнить. Если цех не показан, запоминать нечего. */
  async function rememberScene() {
    const { area, facts, bigLine } = description;
    if (!(await area.isVisible())) return;
    remembered.plan = await facts.allTextContents();
    if (await bigLine.isVisible()) remembered.phrase = (await bigLine.textContent()) ?? "";
  }

  const gestures = createGestures(page);
  return {
    ...gestures,
    description,
    /** Причина, по которой в цех не войти, на главной странице и на странице цеха. */
    obstacle: page.locator(".workshop-obstacle"),
    canvas: page.locator("canvas"),
    overviewButton,
    remembered,
    open,
    enter,
    leave,
    waitUntilShown,
    rememberScene,
    changedView,
    zoomIn,
  };
}

export type WorkshopPage = ReturnType<typeof createWorkshopPage>;
