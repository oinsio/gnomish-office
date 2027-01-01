import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { assembleModel } from "../../models/build/assemble-model.ts";
import { readDescription } from "../../models/build/description-files.ts";
import { openPictureBrowser } from "../../models/build/sheets/picture-browser.ts";

// Собирает модель и записывает файл, каким он был до сжатия. Это отдельная программа, потому что
// Playwright читает описания моделей по-своему и не понимает в них адресов `file://`.
const [root, model, file] = process.argv.slice(2) as [string, string, string];
const description = await readDescription(join(root, "descriptions"), model, "uncompressed");
const pictures = await openPictureBrowser();
const tools = { compressPicture: pictures.compress, crewSize: 1, isDraft: false };
const assembled = await assembleModel(description, tools);
await pictures.close();
writeFileSync(file, assembled.file);
