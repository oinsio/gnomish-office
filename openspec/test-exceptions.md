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

Движение гномов и кубов происходит на холсте во времени. Словесное описание цеха его не содержит, а ждать настоящие секунды тест не должен. Поэтому эти сценарии проверяют быстрые тесты сцены с заданным временем и случаем.

- scene/task-moves / Гном встаёт с дивана к новой задаче => src/scene/movement/task-moves.test.ts
- scene/task-moves / К задаче идёт ближайший из отдыхающих => src/scene/movement/task-moves.test.ts
- scene/task-moves / Гном несёт куб на следующий участок => src/scene/movement/task-moves.test.ts
- scene/task-moves / Куб вносят через дверь на третий участок => src/scene/movement/task-moves.test.ts
- scene/task-moves / Гном уносит куб в зону ожидания => src/scene/movement/task-moves.test.ts
- scene/task-moves / Чужой куб вносят в зону ожидания => src/scene/movement/task-moves.test.ts
- scene/task-moves / Свой куб несёт гном, который ждал => src/scene/movement/task-moves.test.ts
- scene/task-moves / За чужим кубом идёт отдыхающий гном => src/scene/movement/task-moves.test.ts
- scene/task-moves / Чужой куб уносят за дверь => src/scene/movement/task-moves.test.ts
- scene/task-moves / Свою задачу взяла другая фабрика => src/scene/movement/task-moves.test.ts
- scene/task-moves / Гном выносит готовый куб => src/scene/movement/task-moves.test.ts
- scene/task-moves / Мест для задач стало больше => src/scene/movement/task-moves.test.ts
- scene/task-moves / Мест для задач стало меньше => src/scene/movement/task-moves.test.ts
- scene/task-moves / К новой задаче некому встать => src/scene/movement/task-moves.test.ts
- scene/task-moves / Свободному гному негде сесть => src/scene/movement/task-moves.test.ts
- scene/walking / Гном обходит верстак => src/scene/movement/floor/floor-path.test.ts
- scene/walking / Путь по открытому месту прямой => src/scene/movement/floor/floor-path.test.ts
- scene/walking / Гном входит через дверь => src/scene/movement/floor/floor-path.test.ts
- scene/walking / Гном сидит на диване и идёт к верстаку => src/scene/movement/crew.test.ts
- scene/walking / Гном с кубом идёт первым => src/scene/movement/walking.test.ts
- scene/walking / Оба без куба => src/scene/movement/walking.test.ts
- scene/walking / Уступающий гном отходит в сторону => src/scene/movement/walking.test.ts
- scene/walking / Встречные гномы не сближаются => src/scene/movement/walking.test.ts
- scene/walking / Гном обходит стоящего => src/scene/movement/walking.test.ts
- scene/walking / Ждущий гном находит другой путь => src/scene/movement/walking.test.ts
- scene/walking / Гном застрял => src/scene/movement/walking.test.ts
- scene/walking / Все доходят в любом зале => src/scene/movement/walking.test.ts
- scene/walking / Задача перешла дальше, пока гном нёс куб => src/scene/movement/catching-up.test.ts
- scene/walking / Гном отстал на три перехода => src/scene/movement/catching-up.test.ts
- scene/walking / Страницу снова открыли => src/scene/movement/catching-up.test.ts
- scene/walking / Пришли те же сведения => src/scene/movement/catching-up.test.ts
- scene/task-cubes / Знак по причине остановки => src/scene/movement/staging.test.ts
- scene/task-cubes / У неизвестной причины знака нет => src/scene/movement/staging.test.ts
- scene/task-cubes / У задачи в работе знака нет => src/scene/movement/staging.test.ts
- scene/task-cubes / Знак повёрнут к человеку => src/scene/drawing/task-drawing.test.ts
- scene/task-cubes / Цвет по номеру задачи => src/scene/look/cube-color.test.ts
- scene/task-cubes / Цвет не меняется при переносе => src/scene/drawing/task-drawing.test.ts
- scene/workers / Цех открыли посреди работы => src/scene/movement/crew.test.ts
- scene/workers / Зал перестроился => src/scene/movement/crew.test.ts
- scene/model-actions / Инструмент виден только во время работы => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / Гном меняет инструмент => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / У действия одно движение => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / У модели нет движения для работы на полу => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / У модели нет ни одного движения => src/scene/catalog/motion-choice.test.ts
- scene/floor-plan / Проход к каждому месту в любом зале => src/scene/plan/gnome-places.test.ts
- scene/floor-plan / Места у одного верстака => src/scene/plan/gnome-places.test.ts
- scene/floor-plan / Один конвейер даёт одни и те же места => src/scene/plan/gnome-places.test.ts
