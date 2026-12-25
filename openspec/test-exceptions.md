# Сценарии, которые Cucumber не выполняет

Здесь записаны сценарии, которым нужна другая проверка. Как вести этот список, сказано в `.claude/rules/requirement-ids.md`.

Запуск из GitHub скачивает и собирает приложение целиком, а это занимает минуты. Поэтому его проверяет отдельная команда `npm run check:package` на GitHub.

- app/run-from-github / Первый запуск из GitHub => tests/package/run-from-github.test.ts
- app/run-from-github / Ключ при запуске из GitHub => tests/package/run-from-github.test.ts
- app/run-from-github / Вышла новая версия => tests/package/run-from-github.test.ts
- app/run-from-github / Старая версия Node.js => tests/package/run-from-github.test.ts

Настоящий диск нельзя заставить молчать по команде. Поэтому тест подменяет чтение папки.

- observation/factory-discovery / Диск не отвечает => src/observation/discovery.test.ts
- observation/search-places / Добавляют папку на зависшем диске => src/observation/silent-disk.test.ts
- observation/search-places / Другое место добавляют после отказа => src/observation/silent-disk.test.ts
- observation/search-places / Папку на зависшем диске открывают в выборе папки => src/observation/silent-disk.test.ts

Расписание запросов к исполняемому файлу фабрики измеряется десятками секунд и минутами. Настоящего времени тест ждать не должен, поэтому он подменяет часы.

- observation/awaiting-tasks / Открытую фабрику спрашивают раз в минуту => src/observation/awaiting-tasks/asking-schedule.test.ts
- observation/awaiting-tasks / Остальные фабрики спрашивают раз в 5 минут => src/observation/awaiting-tasks/asking-schedule.test.ts
- observation/awaiting-tasks / Человек открыл другую фабрику => src/observation/awaiting-tasks/asking-schedule.test.ts
- observation/awaiting-tasks / Открытых страниц нет => src/observation/awaiting-tasks/asking-schedule.test.ts
- observation/awaiting-tasks / Пять фабрик открыты на пяти страницах => src/observation/awaiting-tasks/asking-schedule.test.ts
- observation/awaiting-tasks / Событие фабрики не ждёт очереди => src/observation/awaiting-tasks/asking-schedule.test.ts
- observation/awaiting-tasks / Исполняемый файл не отвечает => src/observation/awaiting-tasks/awaiting-watch.test.ts

Сверка коммита конвейера идёт раз в промежуток от 10 секунд до часа, а зависший Git считается отказавшим через 30 секунд. Настоящего времени тест ждать не должен, поэтому он подменяет часы.

- observation/pipeline-reading / Git не отвечает => src/observation/pipeline-reading/pipeline-watch.test.ts
- observation/pipeline-reading / В ветку пришёл новый коммит => src/observation/pipeline-reading/pipeline-watch.test.ts
- observation/pipeline-reading / Конвейер перестал читаться => src/observation/pipeline-reading/pipeline-watch.test.ts
- observation/pipeline-reading / Открытых страниц нет, и Git не запускается => src/observation/pipeline-reading/pipeline-watch.test.ts
- observation/pipeline-reading / Git заработал после отказа => src/observation/pipeline-reading/pipeline-watch.test.ts
- observation/pipeline-reading / Git отказывает раз за разом => src/observation/pipeline-reading/pipeline-watch.test.ts
- observation/pipeline-reading / Клон появился по своему пути => src/observation/pipeline-reading/pipeline-watch.test.ts
- observation/pipeline-reading / Git молчит дольше промежутка сверки => src/observation/pipeline-reading/pipeline-watch.test.ts
- observation/pipeline-reading / До конца промежутка приложение не сверяет => src/observation/pipeline-reading/pipeline-watch.test.ts
- observation/pipeline-reading / Новый конвейер виден после заданного промежутка => src/observation/pipeline-reading/pipeline-watch.test.ts
- observation/pipeline-reading / Промежуток сверки уменьшили => src/observation/pipeline-reading/pipeline-watch.test.ts
- ui/factory-pipeline / Развёрнутый список обновляется сам => src/ui/factory-pipeline/factory-pipeline.test.tsx

Правила плана цеха и времени суток являются расчётом, которому браузер ничего не добавляет. В таблицах этих сценариев 45 строк, и в браузере они не уложились бы в минуту, отведённую проверке перед коммитом. Поэтому их проверяют быстрые тесты, а соединение со страницей проверяют соседние сценарии.

- scene/floor-plan / Верстаки по пределу и числу этапов => src/scene/plan/floor-plan.test.ts
- scene/floor-plan / Места по пределу => src/scene/plan/floor-plan.test.ts
- scene/floor-plan / Самый маленький и самый большой цех => src/scene/plan/floor-plan.test.ts
- scene/daytime / Границы по часам => src/scene/plan/daytime.test.ts
- scene/daytime / Солнце в средней полосе => src/scene/plan/daytime.test.ts
- scene/camera / Какие стены скрыты => src/scene/plan/hidden-walls.test.ts
