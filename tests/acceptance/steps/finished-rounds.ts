import { type CheckedWork, Given, When, type WorkAtStage } from "../scenario-test.ts";

const inAttempt = (work: WorkAtStage, attempt = "0") => ({ ...work, attempt: Number(attempt) });

Given(
  "в журнале фабрики {value} записано, что закончился круг работы над задачей {workAtStage}",
  ({ ledgers }, name: string, work: WorkAtStage) => ledgers.finishWork(name, inAttempt(work)),
);

Given(
  "в журнале фабрики {value} записано, что закончился круг работы над задачей {workAtStage} в попытке {value}",
  ({ ledgers }, name: string, work: WorkAtStage, attempt: string) =>
    ledgers.finishWork(name, inAttempt(work, attempt)),
);

Given(
  "в журнале фабрики {value} в формате {value} записано, что закончился круг работы над задачей {workAtStage}",
  ({ ledgers }, name: string, version: string, work: WorkAtStage) =>
    ledgers.finishWork(name, inAttempt(work), { version: Number(version) }),
);

Given(
  "в журнале фабрики {value} записано, что закончился круг работы над задачей {value} без названия этапа",
  ({ ledgers }, name: string, taskId: string) =>
    ledgers.finishWork(name, inAttempt({ taskId, stage: "" }), { stage: null }),
);

Given(
  "в журнале фабрики {value} записан круг работы над задачей {workAtStage} с итогом {value}",
  ({ ledgers }, name: string, work: WorkAtStage, status: string) =>
    ledgers.finishWork(name, inAttempt(work), { status }),
);

Given(
  "в журнале фабрики {value} записано, что закончилась проверка номер {checkedWork}",
  ({ ledgers }, name: string, { check, ...work }: CheckedWork) =>
    ledgers.finishCheck(name, inAttempt(work), Number(check)),
);

Given(
  "в журнале фабрики {value} записано, что закончилась проверка номер {checkedWork} в попытке {value}",
  ({ ledgers }, name: string, { check, ...work }: CheckedWork, attempt: string) =>
    ledgers.finishCheck(name, inAttempt(work, attempt), Number(check)),
);

When(
  "фабрика {value} дописывает в журнал, что закончился круг работы над задачей {workAtStage}",
  ({ ledgers }, name: string, work: WorkAtStage) => ledgers.finishWork(name, inAttempt(work)),
);
