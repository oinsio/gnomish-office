import { expect, onTestFinished, test } from "vitest";
import type { Picture } from "../model-description.ts";
import { openPictureBrowser } from "./picture-browser.ts";

const picture: Picture = {
  color: Uint8Array.from({ length: 16 * 16 * 3 }, (_, i) => (i * 7) % 256),
  width: 16,
  height: 16,
  channels: 3,
  quality: 0.9,
};

test("браузер отдаёт картинку в формате WebP, и она всегда одна и та же", async () => {
  const pictures = await openPictureBrowser();
  onTestFinished(pictures.close);
  const compressed = await pictures.compress(picture);
  expect(compressed.toString("latin1", 0, 4)).toBe("RIFF");
  expect(compressed.toString("latin1", 8, 12)).toBe("WEBP");
  expect(await pictures.compress(picture)).toEqual(compressed);
  expect(await pictures.compress({ ...picture, quality: 0.1 })).not.toEqual(compressed);
});
