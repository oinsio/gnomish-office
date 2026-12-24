import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { toFeatureText } from "./feature-text.ts";

// shortcut: проба идёт на двух возможностях, при переводе остальных список заменить поиском по openspec.
const specsFolder = "openspec/changes/launch-app/specs";
const capabilities = ["ui/choice-list", "ui/settings-page"];
const featuresFolder = ".features-gen/features";

rmSync(featuresFolder, { recursive: true, force: true });
for (const capability of capabilities) {
  const spec = readFileSync(join(specsFolder, capability, "spec.md"), "utf8");
  const file = join(featuresFolder, `${capability}.feature`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, toFeatureText(capability, spec));
}
