import { commitChecks, runInOrder } from "./run-checks.ts";

await runInOrder(commitChecks);
