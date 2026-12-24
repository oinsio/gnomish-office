#!/usr/bin/env node
// Этот файл должны понимать и старые версии Node.js, поэтому новых возможностей языка здесь нет.
import { existsSync, readFileSync } from "node:fs";
import { isNodeTooOld, requiredNodeVersion } from "./node-version.js";

function readTerminalTexts() {
  const locales = new URL("../src/ui/locales/", import.meta.url);
  const language = Intl.DateTimeFormat().resolvedOptions().locale.split("-")[0];
  const translated = new URL(`${language}.json`, locales);
  const english = new URL("en.json", locales);
  const file = existsSync(translated) ? translated : english;
  return JSON.parse(readFileSync(file, "utf8")).terminal;
}

function explainOldNode() {
  const { oldNode } = readTerminalTexts();
  const explanation = oldNode
    .replace("{{required}}", requiredNodeVersion)
    .replace("{{current}}", process.versions.node);
  process.stderr.write(`${explanation}\n`);
  process.exitCode = 1;
}

if (isNodeTooOld(process.versions.node)) explainOldNode();
else void import(new URL("../dist/server/main.js", import.meta.url).href);
