// Одноразовая проба. Снимает кадры вида сверху. Запуск: node prototypes/movement-probes/snap-walk.ts <папка>
import { join } from "node:path";
import { chromium } from "@playwright/test";
const out = process.argv[2] ?? ".";
const shots: [string, number][] = [
  ["через дверь в обе стороны, 3/10", 2], ["через дверь в обе стороны, 3/10", 5], ["через дверь в обе стороны, 3/10", 7.2],
  ["встречные, 10/10", 2], ["встречные, 10/10", 4.4], ["встречные, 10/10", 8],
  ["двадцать в одну зону, 10/100", 1], ["двадцать в одну зону, 10/100", 10], ["двадцать в одну зону, 10/100", 20],
];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
for (const [name, t] of shots) {
  await page.goto(`http://127.0.0.1:5199/prototypes/movement-probes/walk-view.html?${new URLSearchParams({ run: name, t: String(t) })}`);
  await page.waitForTimeout(300);
  const file = join(out, `walk-${name.split(",")[0].replaceAll(" ", "-")}-${t}s.png`);
  await page.screenshot({ path: file });
  console.log(file);
}
await browser.close();
