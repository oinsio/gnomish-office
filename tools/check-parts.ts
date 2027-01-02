import { describeParts, readParts } from "./browser-results/part-results.ts";
import { describeBrowserRun } from "./describe-browser-run.ts";

const results = readParts();
const { passed, text } = describeParts(results);
process.stdout.write(text + describeBrowserRun(results.tests));
if (!passed) process.exitCode = 1;
