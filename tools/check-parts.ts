import { describeRun } from "./browser-results/describe-run.ts";
import { describeParts, readParts } from "./browser-results/part-results.ts";

const results = readParts();
const { passed, text } = describeParts(results);
process.stdout.write(text + describeRun(results.tests));
if (!passed) process.exitCode = 1;
