import { chromium } from "@playwright/test";
import { BuildFailure } from "../build-failure.ts";
import type { Picture } from "../model-description.ts";
import { encodePng } from "./png.ts";

/** Сжимает картинки. Закрыть его нужно, когда модели собраны. */
export type PictureCompressor = {
  compress: (picture: Picture) => Promise<Buffer>;
  close: () => Promise<void>;
};

const launchProblem = /Executable doesn't exist/;

async function launchBrowser() {
  try {
    return await chromium.launch();
  } catch (error) {
    if (!(error instanceof Error && launchProblem.test(error.message))) throw error;
    const message =
      "Не найден браузер, который сжимает картинки. Поставь его командой npx playwright install chromium";
    throw new BuildFailure(message, { cause: error });
  }
}

/** Выполняется на странице браузера: читает PNG и отдаёт ту же картинку в формате WebP. */
async function toWebp([png, quality]: [string, number]): Promise<string> {
  const source = await (await fetch(`data:image/png;base64,${png}`)).blob();
  const bitmap = await createImageBitmap(source, {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
  const blob = await canvas.convertToBlob({ type: "image/webp", quality });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}

/**
 * Открывает браузер, который проект уже ставит для тестов. Другая программа сжатия дала бы другие
 * картинки, то есть другой вид моделей.
 */
export async function openPictureBrowser(): Promise<PictureCompressor> {
  const browser = await launchBrowser();
  const page = await browser.newPage();

  async function compress(picture: Picture): Promise<Buffer> {
    if (!browser.isConnected()) throw new Error("браузер, который сжимает картинки, закрылся");
    const png = encodePng(picture).toString("base64");
    const request: [string, number] = [png, picture.quality];
    return Buffer.from(await page.evaluate(toWebp, request), "base64");
  }

  return { compress, close: () => browser.close() };
}
