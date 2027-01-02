import type { BrowserContext } from "@playwright/test";
import type { SceneOpening, WorkshopScene } from "../../src/scene/scene-access.ts";

/** Эту часть приложения браузер загружает при входе в цех. Остаток имени даёт сборка. */
const sceneFile = "**/assets/workshop-scene-*.js";

/**
 * Сцена, в которой ничего нет. Её текст уходит в браузер вместо настоящей, поэтому она обходится
 * без импортов и называется так же.
 */
async function openWorkshopScene({ events }: SceneOpening): Promise<WorkshopScene> {
  const doNothing = () => undefined;
  return {
    update: doNothing,
    showOverview: () => events.keepView(undefined),
    focusOn: doNothing,
    noticeWindow: doNothing,
    close: doNothing,
  };
}

/**
 * Даёт странице пустую сцену, если тесту не нужна настоящая (решение 0030). Настоящая загружает
 * десятки мегабайтов моделей, и вход в цех занимал почти половину времени всех тестов. Нужна ли
 * она, `isReal` говорит в ту минуту, когда человек входит в цех.
 */
export const offerEmptyScene = (context: BrowserContext, isReal: () => boolean) =>
  context.route(sceneFile, (route) =>
    isReal()
      ? route.fallback()
      : route.fulfill({ contentType: "text/javascript", body: `export ${openWorkshopScene}` }),
  );
