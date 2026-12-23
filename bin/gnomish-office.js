#!/usr/bin/env node
// Этот файл должны понимать и старые версии Node.js, поэтому новых возможностей языка здесь нет.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isNodeTooOld, requiredNodeVersion } from "./node-version.js";

function explainOldNode() {
  const locales = join(dirname(fileURLToPath(import.meta.url)), "../src/ui/locales");
  const language = Intl.DateTimeFormat().resolvedOptions().locale.split("-")[0];
  const file = join(locales, `${language}.json`);
  const texts = JSON.parse(
    readFileSync(existsSync(file) ? file : join(locales, "en.json"), "utf8"),
  );
  process.stderr.write(
    `${texts.terminal.oldNode
      .replace("{{required}}", requiredNodeVersion)
      .replace("{{current}}", process.versions.node)}\n`,
  );
  process.exitCode = 1;
}

if (isNodeTooOld(process.versions.node)) explainOldNode();
else void import(new URL("../dist/server/main.js", import.meta.url).href);
