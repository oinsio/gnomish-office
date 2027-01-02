import { type BrowserTest, findFailed } from "./browser-results/browser-results.ts";
import { describeStop } from "./browser-results/describe-stop.ts";
import { describeTime } from "./browser-results/describe-time.ts";
import { readBranchChanges } from "./change-selection/changed-files.ts";
import { chooseByChange } from "./change-selection/choose-by-change.ts";
import { describeMissed } from "./change-selection/describe-missed.ts";

/** Всё, что стоит сказать о тестах в браузере, которые выполнились целиком или по частям. */
export const describeBrowserRun = (tests: BrowserTest[]): string =>
  describeMissed(findFailed(tests), () => chooseByChange(readBranchChanges)) +
  describeStop(tests) +
  describeTime(tests);
