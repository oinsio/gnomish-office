import { readBranchEdit } from "../change-selection/changed-files.ts";
import { chooseByChange } from "../change-selection/choose-by-change.ts";
import { describeMissed } from "../change-selection/describe-missed.ts";
import { type BrowserTest, findFailed } from "./browser-results.ts";
import { describeStop } from "./describe-stop.ts";
import { describeTime } from "./describe-time.ts";

/** Всё, что стоит сказать о тестах в браузере, которые выполнились целиком или по частям. */
export const describeRun = (tests: BrowserTest[]): string =>
  describeMissed(findFailed(tests), () => chooseByChange(readBranchEdit)) +
  describeStop(tests) +
  describeTime(tests);
