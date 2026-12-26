// Одноразовая проба. Открывает fps.html в Chromium из Playwright для каждого варианта и пишет числа в JSON.
// Запуск: node prototypes/movement-probes/measure-fps.ts <папка для отчёта> [headed] [unlimited]
// Сервер server.ts должен уже работать.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const out = process.argv[2] ?? ".";
const headed = process.argv.includes("headed");
/** Снимает предел кадров частотой экрана, чтобы видеть запас. */
const unlimited = process.argv.includes("unlimited");
/** Экран без Retina: одна точка холста на точку окна. */
const dpr1 = process.argv.includes("dpr1");
const only = process.argv.find((a) => a.startsWith("only="))?.slice(5);
mkdirSync(out, { recursive: true });

const args = ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"];
if (unlimited) args.push("--disable-gpu-vsync", "--disable-frame-rate-limit");
const browser = await chromium.launch({ headless: !headed, args });
const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: dpr1 ? 1 : 2 });

const base = "http://127.0.0.1:5199/prototypes/movement-probes/fps.html";
const variants: Record<string, string>[] = [
  { name: "1 тени гномов каждый кадр", shadows: "dynamic", anim: "all" },
  { name: "2 тени мебели один раз", shadows: "static", anim: "all" },
  { name: "2б без теней вовсе", shadows: "none", anim: "all" },
  { name: "3 движения только в кадре, вблизи", shadows: "static", anim: "visible", view: "close" },
  { name: "3а все движения, вблизи", shadows: "static", anim: "all", view: "close" },
  { name: "3б движения через кадр", shadows: "static", anim: "alternate" },
  { name: "3в движения выключены", shadows: "static", anim: "none" },
  ...[10, 20, 50, 100].flatMap((g) => [
    { name: `4 гномов ${g}, тени мебели один раз`, shadows: "static", anim: "all", gnomes: String(g) },
    { name: `4 гномов ${g}, тени гномов каждый кадр`, shadows: "dynamic", anim: "all", gnomes: String(g) },
  ]),
  { name: "5 время видеокарты, тени гномов", shadows: "dynamic", anim: "all", sync: "1" },
  { name: "5 время видеокарты, тени мебели", shadows: "static", anim: "all", sync: "1" },
  { name: "5 время видеокарты, 100 гномов, тени мебели", shadows: "static", anim: "all", sync: "1", gnomes: "100" },
];

const results = [];
for (const { name, ...params } of variants) {
  if (only && !name.startsWith(only)) continue;
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error("page error", e.message));
  await page.goto(`${base}?${new URLSearchParams({ seconds: "10", ...params })}`);
  await page.waitForFunction(() => (window as unknown as { __result?: unknown }).__result, null, { timeout: 120_000 });
  const result = await page.evaluate(() => (window as unknown as { __result: unknown }).__result);
  if (name.startsWith("2 ")) await page.screenshot({ path: join(out, `fps-overview${unlimited ? "-unlimited" : ""}${dpr1 ? "-dpr1" : ""}.png`) });
  if (name.startsWith("3 ")) await page.screenshot({ path: join(out, `fps-close${unlimited ? "-unlimited" : ""}${dpr1 ? "-dpr1" : ""}.png`) });
  const row = { name, mode: { headed, unlimited, dpr1 }, ...(result as object) };
  console.log(JSON.stringify(row));
  results.push(row);
  await page.close();
}
const file = join(out, `fps-${headed ? "headed" : "headless"}${unlimited ? "-unlimited" : ""}${dpr1 ? "-dpr1" : ""}.json`);
writeFileSync(file, JSON.stringify(results, null, 1));
console.log("written", file);
await browser.close();
