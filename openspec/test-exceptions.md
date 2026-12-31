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
- scene/task-moves / Мест для задач стало больше => src/scene/movement/free-characters.test.ts
- scene/task-moves / Мест для задач стало меньше => src/scene/movement/free-characters.test.ts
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

Проверяющие, арбитры и окрасы котят движутся и выбираются на холсте во времени и по случаю. Словесное описание цеха этого не содержит, а ждать настоящие секунды тест не должен. Поэтому эти сценарии проверяют быстрые тесты сцены с заданным временем и случаем. Текстовый журнал в 6 мегабайт сценарий в браузере писал бы слишком долго, поэтому предел чтения тоже проверяет быстрый тест.

- observation/factory-log / Начало проверки осталось за пределом => src/observation/factory-log/log-reading.test.ts
- observation/factory-log / Журнал меньше предела читается целиком => src/observation/factory-log/log-reading.test.ts
- scene/checkers / Котёнок и судья идут к кубу => src/scene/movement/checkers.test.ts
- scene/checkers / Этапу нужен только котёнок => src/scene/movement/checkers.test.ts
- scene/checkers / Куб стоит на полу => src/scene/movement/checkers.test.ts
- scene/checkers / Котёнок запрыгивает на верстак => src/scene/movement/checkers.test.ts
- scene/checkers / Котёнок спрыгивает с верстака => src/scene/movement/checkers.test.ts
- scene/checkers / Проверки кончились, пока котёнок шёл => src/scene/movement/checkers.test.ts
- scene/checkers / Пачка проверок показана один раз => src/scene/movement/checkers.test.ts
- scene/checkers / Долгая проверка показана всё время, пока идёт => src/scene/movement/checkers.test.ts
- scene/checkers / Котёнок проверяет и одобряет => src/scene/movement/checkers.test.ts
- scene/checkers / Судья отказывает => src/scene/movement/checkers.test.ts
- scene/checkers / Исход неизвестен => src/scene/movement/checkers.test.ts
- scene/checkers / Котёнок отказал, и судья уходит молча => src/scene/movement/checkers.test.ts
- scene/checkers / Судья одобряет после каждой долгой оценки => src/scene/movement/checkers.test.ts
- scene/checkers / Быстрые проверки склеены в одно одобрение => src/scene/movement/checkers.test.ts
- scene/checkers / Короткая проверка после долгой получает своё одобрение => src/scene/movement/checkers.test.ts
- scene/checkers / Котёнок возвращается на лежанку => src/scene/movement/checkers.test.ts
- scene/checkers / Гном вернулся к работе => src/scene/movement/checkers.test.ts
- scene/checkers / Арбитр выбирает и решает => src/scene/movement/checkers.test.ts
- scene/checkers / Итог арбитра => src/scene/movement/checkers.test.ts
- scene/checkers / Об арбитре узнали только по итогу => src/scene/movement/checkers.test.ts
- scene/checkers / Задача перешла дальше во время показа => src/scene/movement/checkers.test.ts
- scene/checkers / Показ отстал больше чем на 90 секунд => src/scene/movement/checkers.test.ts
- scene/checkers / Страницу снова открыли посреди проверки => src/scene/movement/checkers.test.ts
- scene/checkers / Цех открыли посреди проверки => src/scene/movement/checkers.test.ts
- scene/checkers / Проверка закончилась до входа => src/scene/movement/checkers.test.ts
- scene/checkers / Никто не занят => src/scene/movement/checkers.test.ts
- scene/checkers / Котёнок обходит верстак => src/scene/movement/walking.test.ts
- scene/checkers / Котёнок уступает гному с кубом => src/scene/movement/walking.test.ts
- scene/checkers / Все проверяющие доходят в любом зале => src/scene/movement/walking.test.ts
- scene/kitten-coats / Котята приходят по очереди => src/scene/movement/kitten-coats.test.ts
- scene/kitten-coats / Очередь короче, чем котят => src/scene/movement/kitten-coats.test.ts
- scene/kitten-coats / Очереди нет => src/scene/movement/kitten-coats.test.ts
- scene/kitten-coats / Котёнок из двери получает свободный окрас => src/scene/movement/kitten-coats.test.ts
- scene/kitten-coats / Окрасы кончились => src/scene/movement/kitten-coats.test.ts
- scene/kitten-coats / В наборе один окрас => src/scene/movement/kitten-coats.test.ts
- scene/kitten-coats / В очереди окрас другого набора => src/scene/movement/kitten-coats.test.ts
- scene/workers / Гном стоит, пока его работу проверяют => src/scene/movement/crew.test.ts
- scene/workers / Гном на полу стоит, пока арбитр выбирает => src/scene/movement/crew.test.ts
- scene/task-moves / Третий котёнок входит в дверь => src/scene/movement/free-characters.test.ts
- scene/task-moves / Котёнок разворачивается по дороге к лежанке => src/scene/movement/free-characters.test.ts
- scene/task-moves / Лишний котёнок уходит за дверь => src/scene/movement/free-characters.test.ts
- scene/task-moves / Судья и арбитр занимают свои места => src/scene/movement/free-characters.test.ts
- scene/floor-plan / План ставит места по названному штату => src/scene/plan/gnome-places.test.ts
- scene/floor-plan / Места котёнка и гостя => src/scene/plan/gnome-places.test.ts
- scene/floor-plan / Место на верстаке рядом с кубом => src/scene/plan/gnome-places.test.ts
- scene/floor-plan / Места подхода в зоне проверяющих => src/scene/plan/gnome-places.test.ts
- scene/model-actions / Модель не умеет одобрять => src/scene/catalog/motion-choice.test.ts
- scene/model-sets / Окрасы двух наборов => src/scene/catalog/model-set.test.ts
- ui/look-settings / Первым приходит котёнок из очереди => src/scene/movement/kitten-coats.test.ts

Правила пути задачи, ссылки на трекер и названия ветки задачи не зависят от страницы, поэтому их проверяют быстрые тесты.

- workshop/task-journey / Три этапа по порядку => src/workshop/task-journey.test.ts
- workshop/task-journey / Задача вернулась на этап => src/workshop/task-journey.test.ts
- workshop/task-journey / Попыток нет => src/workshop/task-journey.test.ts
- workshop/task-journey / Попытка записана дважды => src/workshop/task-journey.test.ts
- workshop/task-journey / Тот же номер попытки после возврата на этап => src/workshop/task-journey.test.ts
- workshop/task-journey / Название по месту в списке проверок => src/workshop/task-journey.test.ts
- workshop/task-journey / Этапа нет в конвейере => src/workshop/task-journey.test.ts
- workshop/task-journey / Есть ли отчёт => src/workshop/task-journey.test.ts
- workshop/task-journey / Подробности по виду остановки => src/workshop/task-journey.test.ts
- workshop/task-journey / Незнакомый вид остановки => src/workshop/task-journey.test.ts
- tracker/task-link / Ссылка на задачу в GitHub => src/tracker/task-link.test.ts
- tracker/task-link / Ссылки нет => src/tracker/task-link.test.ts
- observation/task-documents / Название ветки по идентификатору => src/observation/task-documents/task-branch.test.ts
- observation/task-documents / Из идентификатора не получается название ветки => src/observation/task-documents/task-branch.test.ts

Какой куб выбран и какой обведён, сценарий в браузере видит только через настоящую мышь над трёхмерной сценой. Точное место указателя и кубы друг за другом надёжно задаёт только тест сцены.

- scene/cube-choice / Граница между щелчком и осмотром => src/scene/cube-choice.test.ts
- scene/cube-choice / Обводка под указателем => src/scene/cube-choice.test.ts
- scene/cube-choice / Мышь и клавиатура указывают на разные кубы => src/scene/cube-choice.test.ts
- scene/cube-choice / Указатель ушёл с куба => src/scene/cube-choice.test.ts
- scene/cube-choice / Обведённый куб унесли => src/scene/cube-choice.test.ts
- scene/cube-choice / При открытой карточке обводки нет => src/scene/cube-choice.test.ts
- scene/cube-choice / У задачи без куба обводки нет => src/scene/cube-choice.test.ts
- scene/cube-choice / Ближний из двух кубов => src/scene/drawing/cube-picking.test.ts
- scene/cube-choice / Куб в руках у гнома => src/scene/drawing/cube-picking.test.ts
- scene/cube-choice / Гном заслоняет куб => src/scene/drawing/cube-picking.test.ts
- scene/cube-choice / Куб в стопке ждущих задач => src/scene/drawing/cube-picking.test.ts

Какая подпись участка выбрана и какая обведена, сценарий в браузере видит только через настоящую мышь над трёхмерной сценой. Точное место указателя, куб на подписи и сторону обзора надёжно задаёт только тест сцены.

- scene/station-choice / Граница между щелчком по подписи и осмотром => src/scene/station-choice.test.ts
- scene/station-choice / Обводка подписи под указателем => src/scene/station-choice.test.ts
- scene/station-choice / Указатель перешёл с подписи на куб => src/scene/station-choice.test.ts
- scene/station-choice / Указатель ушёл с подписи => src/scene/station-choice.test.ts
- scene/station-choice / Обводки нет, пока открыто окно этапа => src/scene/station-choice.test.ts
- scene/station-choice / Обводки нет, пока открыта карточка => src/scene/station-choice.test.ts
- scene/station-choice / Куб стоит на подписи => src/scene/drawing/station-picking.test.ts
- scene/station-choice / Гном стоит на подписи => src/scene/drawing/station-picking.test.ts
- scene/workshop-hall / Подпись повёрнута к человеку => src/scene/drawing/station-label.test.ts

Оформленный текст описан правилами разбора разметки, которые не зависят от окна. Их проверяет тест компонента. Безопасность на настоящей странице проверяют сценарии `ui/stage-window` с враждебным текстом.

- ui/formatted-text / Заголовки, списки и таблица => src/ui/formatted-text/formatted-text.test.tsx
- ui/formatted-text / Блок кода сохраняет строки => src/ui/formatted-text/formatted-text.test.tsx
- ui/formatted-text / Заголовок текста ниже заголовка раздела => src/ui/formatted-text/formatted-text.test.tsx
- ui/formatted-text / Код и разметка HTML в тексте => src/ui/formatted-text/formatted-text.test.tsx
- ui/formatted-text / Картинка с другого сервера => src/ui/formatted-text/formatted-text.test.tsx
- ui/formatted-text / Ссылка на сайт => src/ui/formatted-text/formatted-text.test.tsx
- ui/formatted-text / Ссылка с опасным началом адреса => src/ui/formatted-text/formatted-text.test.tsx

Где в пути задачи стоит смена закона, решает правило «Цеха» по готовым попыткам и подходам. Ему не нужны ни страница, ни Git.

- workshop/task-journey / Закон сменился между подходами => src/workshop/task-journey/law-changes.test.ts
- workshop/task-journey / Что стоит перед первой попыткой подхода => src/workshop/task-journey/law-changes.test.ts
- workshop/task-journey / Подход без попыток => src/workshop/task-journey/law-changes.test.ts
- workshop/task-journey / Попытка без времени начала => src/workshop/task-journey/law-changes.test.ts
- workshop/task-journey / Подходы неизвестны => src/workshop/task-journey/law-changes.test.ts

Настоящее сжатие модель не портит, поэтому испортить её может только тест, который подменяет сжатие.

- models/lossless-packing / Сжатие испортило модель => models/build/packing.test.ts

Облик гнома, краска волос и шерсти, сменные части и движение прядей видны только на холсте, а облик ещё и выбирается по случаю. Словесное описание цеха этого не содержит. Поэтому эти сценарии проверяют быстрые тесты сцены с заданным случаем и заданным временем.

- scene/gnome-appearance / Гномы двух наборов => src/scene/catalog/repository-sets.test.ts
- scene/gnome-appearance / Значения черт набора гномов => src/scene/catalog/repository-sets.test.ts
- scene/gnome-appearance / Причёску добавили данными => src/scene/catalog/gnome-crew.test.ts
- scene/gnome-appearance / Вещи каждой роли => src/scene/catalog/repository-sets.test.ts
- scene/gnome-appearance / Работнику жилет не положен => src/scene/catalog/repository-sets.test.ts
- scene/gnome-appearance / Причёски модели => src/scene/catalog/repository-sets.test.ts
- scene/gnome-appearance / Судья в жилете и коротком фартуке => src/scene/drawing/gnome-dress.test.ts
- scene/gnome-appearance / Вещи сшиты на фигуру модели => src/scene/drawing/gnome-dress.test.ts
- scene/gnome-appearance / Гнома переодели => src/scene/drawing/gnome-dress.test.ts
- scene/gnome-appearance / Краска сохраняет светотень => src/scene/drawing/hair-dye.test.ts
- scene/gnome-appearance / Борода остаётся белой => src/scene/drawing/hair-dye.test.ts
- scene/gnome-appearance / Причёска красится вместе с бровями => src/scene/drawing/gnome-dress.test.ts
- scene/gnome-appearance / Гном без краски => src/scene/drawing/gnome-dress.test.ts
- scene/gnome-appearance / Где видны глаза => src/scene/drawing/gnome-dress.test.ts
- scene/gnome-appearance / Арбитр сел и снял тубус => src/scene/drawing/gnome-dress.test.ts
- scene/crew-variety / Семь гномов семи моделей => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / Восьмой гном повторяет модель => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / Судья занял модель для работника => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / Гном из двери получает самую редкую модель => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / Новый гном получает свободные ботинки => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / Роль важнее редкости => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / Причёска подходит модели => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / Каждый гном одет по своей роли => src/scene/crew-appearance.test.ts
- scene/crew-variety / Первый гном модели носит свой цвет => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / Второй гном той же модели получает краску => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / Свой цвет освободился => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / В наборе нет красок => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / Совпавший облик заменён свободным => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / Облики кончились => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / Цвет стёкол без очков не считается => src/scene/movement/gnome-appearances.test.ts
- scene/crew-variety / Восемнадцать гномов без повторов => src/scene/crew-appearance.test.ts
- scene/crew-variety / Набор без черт => src/scene/crew-appearance.test.ts
- scene/crew-variety / Зал перестроился, облики прежние => src/scene/movement/crew.test.ts
- scene/crew-variety / Облик ушедшего гнома свободен => src/scene/movement/crew.test.ts
- scene/crew-variety / Гном отнёс куб и вернулся на диван => src/scene/movement/crew.test.ts
- scene/living-hair / Коса висит вниз => src/scene/drawing/living-hair.test.ts
- scene/living-hair / Хвост идёт за головой => src/scene/drawing/living-hair.test.ts
- scene/living-hair / Короткая причёска не считается => src/scene/drawing/living-hair.test.ts
- scene/living-hair / Локон лежит на груди => src/scene/drawing/living-hair.test.ts
- scene/living-hair / Рука отодвигает косу => src/scene/drawing/living-hair.test.ts
- scene/living-hair / Гном сразу оказался на месте => src/scene/drawing/living-hair.test.ts
- scene/living-hair / Страницу снова открыли => src/scene/drawing/living-hair.test.ts
- scene/model-actions / Ладони меняются вместе с движением => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / Движение не назвало группу => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / У модели нет частей группы => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / Движения ролей => src/scene/catalog/repository-sets.test.ts
- scene/model-actions / Правая ладонь у каждого инструмента своя => src/scene/catalog/repository-sets.test.ts
- scene/model-actions / Движения котёнка => src/scene/catalog/repository-sets.test.ts
- scene/model-sets / Набор берёт готовую модель проекта => src/scene/catalog/repository-sets.test.ts
- scene/model-sets / Лицензию готовой модели называет опись => src/scene/catalog/repository-sets.test.ts
- scene/model-sets / Все окрасы заданы краской => src/scene/catalog/repository-sets.test.ts
- scene/kitten-coats / Шерсть и полоски => src/scene/drawing/kitten-paint.test.ts
- scene/kitten-coats / Одноцветный котёнок => src/scene/drawing/kitten-paint.test.ts
- scene/kitten-coats / Цвет глаз => src/scene/drawing/kitten-paint.test.ts
- scene/kitten-coats / Краска не назвала цвет глаз => src/scene/drawing/kitten-paint.test.ts
- scene/kitten-coats / Тень остаётся тенью => src/scene/drawing/kitten-paint.test.ts
- scene/kitten-coats / Сколько белого => src/scene/drawing/kitten-paint.test.ts
- scene/kitten-coats / Что видно у кёрла и у обычного котёнка => src/scene/drawing/kitten-paint.test.ts
- scene/kitten-coats / Кёрл рядом с обычным котёнком => src/scene/drawing/kitten-paint.test.ts
- scene/kitten-coats / Белое идёт от грудки к животу => src/scene/drawing/kitten-paint.test.ts

Сценарии этого изменения, которые Cucumber выполнить не может, делятся на две части.

Вид работы этапа является правилом «Цеха», которому страница ничего не добавляет. Предметы в руках, поза на полу, порядок движений, расстояние до куба, бег, скорость и прыжки видны только на холсте и идут во времени, а круг движений начинается по случаю. Словесное описание цеха этого не содержит. Поэтому эти сценарии проверяют быстрые тесты с заданным случаем и заданным временем.

Записи о виде, умения рисования, движение частей и перекраска видны только на холсте, и словесное описание цеха их не содержит. Поэтому эти сценарии проверяют быстрые тесты сцены на маленьких моделях, собранных в самом тесте. Сценарии о том, как выглядит умение и совпадает ли готовый предмет с построенным, проверяют тесты в браузере: они сравнивают две картинки, нарисованные в одном запуске.

- workshop/work-kind / Слова и виды работы => src/workshop/work-kind.test.ts
- workshop/work-kind / Названия этапов настоящих конвейеров => src/workshop/work-kind.test.ts
- workshop/work-kind / Знаки и регистр в названии => src/workshop/work-kind.test.ts
- workshop/work-kind / Вид работы не определён => src/workshop/work-kind.test.ts
- workshop/work-kind / Обстановка называет виды работы => src/workshop/workshop-situation.test.ts
- workshop/work-kind / Конвейер изменился => src/workshop/workshop-situation.test.ts
- scene/held-items / Предмет добавили данными => src/scene/catalog/held-items.test.ts
- scene/held-items / Планшет и карандаш у судьи => src/scene/catalog/motion-choice.test.ts
- scene/held-items / Движение без предметов => src/scene/catalog/motion-choice.test.ts
- scene/held-items / Один планшет в трёх местах => src/scene/catalog/motion-choice.test.ts
- scene/held-items / Предмет появляется после доли движения => src/scene/catalog/motion-choice.test.ts
- scene/held-items / Насколько раскрыт свиток => src/scene/drawing/scroll-unroll.test.ts
- scene/held-items / Что держат гномы => src/scene/catalog/repository-sets.test.ts
- scene/held-items / Фигуры вместо предметов => src/scene/catalog/repository-sets.test.ts
- scene/held-items / Фигура держит брусок без движения => src/scene/catalog/motion-choice.test.ts
- scene/held-items / Те же действия с предметами в двух наборах => src/scene/catalog/repository-sets.test.ts
- scene/model-actions / Гном меняет инструменты по кругу => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / Модель не умеет ковать => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / Гном вернулся к действию и взял следующее движение => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / Два гнома начинают с разных движений => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / Гном куёт сидя на полу => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / У движения нет позы на полу => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / У верстака поза на полу не нужна => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / Движение играется один раз или по кругу => src/scene/drawing/actor-drawing.test.ts
- scene/workers / Гном показывает вид работы своего этапа => src/scene/movement/crew.test.ts
- scene/workers / Гном на полу показывает вид работы сидя => src/scene/movement/crew.test.ts
- scene/workers / Гном зовёт арбитра и думает => src/scene/movement/crew.test.ts
- scene/workers / Гном на полу думает стоя, пока арбитр выбирает => src/scene/movement/crew.test.ts
- scene/checkers / Арбитр прибегает и выбирает, а гном зовёт и думает => src/scene/movement/checkers.test.ts
- scene/workers / Гном показывает все виды работы по кругу => src/scene/movement/work-show.test.ts
- scene/workers / В каждый круг гном берёт следующий инструмент => src/scene/movement/work-show.test.ts
- scene/workers / У этапа с известным видом круга нет => src/scene/movement/work-show.test.ts
- scene/workers / Где стоит гном => src/scene/movement/work-show.test.ts
- scene/workers / Гном отступает, когда берёт чертёж => src/scene/movement/work-show.test.ts
- scene/workers / Гном подходит, когда берёт молоток => src/scene/movement/work-show.test.ts
- scene/workers / Гном на полу не отступает => src/scene/movement/work-show.test.ts
- scene/workers / Гном не отходит, пока ждёт проверки => src/scene/movement/work-show.test.ts
- scene/task-moves / Гном тянется к кубу на верстаке => src/scene/movement/cube-handling.test.ts
- scene/task-moves / Гном подходит к кубу, от которого отступил => src/scene/movement/cube-handling.test.ts
- scene/task-moves / Куб не на верстаке берут сразу => src/scene/movement/cube-handling.test.ts
- scene/task-moves / Гном ставит куб на верстак => src/scene/movement/cube-handling.test.ts
- scene/task-moves / Куб не на верстак ставят сразу => src/scene/movement/cube-handling.test.ts
- scene/task-moves / Сцена догоняет данные без лишних действий => src/scene/movement/catching-up.test.ts
- scene/task-moves / Гном поднимает куб у верстака => src/scene/movement/cube-handling.test.ts
- scene/task-moves / К месту ожидания куб несут низко => src/scene/movement/cube-handling.test.ts
- scene/task-moves / Гном поднимает куб перед мебелью => src/scene/movement/cube-handling.test.ts
- scene/walking / Кто бежит к кубу => src/scene/movement/running.test.ts
- scene/walking / Работник бежит издалека => src/scene/movement/running.test.ts
- scene/walking / Обратно никто не бежит => src/scene/movement/running.test.ts
- scene/walking / Сколько проходит персонаж за секунду => src/scene/movement/walking.test.ts
- scene/walking / Гном запрыгивает на диван => src/scene/movement/rest-jump.test.ts
- scene/walking / Гном спрыгивает с дивана к новой задаче => src/scene/movement/rest-jump.test.ts
- scene/walking / Судья и арбитр прыгают в свои кресла => src/scene/movement/rest-jump.test.ts
- scene/walking / При входе в цех никто не прыгает => src/scene/movement/rest-jump.test.ts
- scene/drawing-skills / Стеклянная часть загружена как записано => src/scene/drawing/look-records.test.ts
- scene/drawing-skills / Невидимая часть остаётся невидимой => src/scene/drawing/look-records.test.ts
- scene/drawing-skills / Модель без записей о виде => src/scene/drawing/look-records.test.ts
- scene/drawing-skills / Паспорт включил все умения фонаря => src/scene/drawing/drawing-skills.test.ts
- scene/drawing-skills / Паспорт включил не все умения => src/scene/drawing/drawing-skills.test.ts
- scene/drawing-skills / Ореол не закрывает и не затеняет => src/scene/drawing/drawing-skills.test.ts
- scene/drawing-skills / Пятен больше при большей доле => tests/browser/drawing-skills.spec.ts
- scene/drawing-skills / Пятна переезжают вместе с предметом => tests/browser/drawing-skills.spec.ts
- scene/drawing-skills / Середина и край трубки => tests/browser/drawing-skills.spec.ts
- scene/drawing-skills / Ореол гаснет к краю => tests/browser/drawing-skills.spec.ts
- scene/drawing-skills / Фонарь из файла выглядит как фонарь из описания => tests/browser/built-prop-look.spec.ts
- scene/drawing-skills / Потерянная запись о виде заметна => tests/browser/built-prop-look.spec.ts
- scene/moving-parts / Сцена находит движение и часть по назначению => src/scene/catalog/moving-parts.test.ts
- scene/moving-parts / Назначения нет в паспорте => src/scene/catalog/moving-parts.test.ts
- scene/moving-parts / Люк открыт наполовину => src/scene/drawing/moving-parts.test.ts
- scene/moving-parts / Доля за пределами => src/scene/drawing/moving-parts.test.ts
- scene/moving-parts / Два люка двигаются порознь => src/scene/drawing/moving-parts.test.ts
- scene/moving-parts / Штурвал повернули по имени => src/scene/drawing/moving-parts.test.ts
- scene/moving-parts / Вложенная часть идёт вместе с подвижной => src/scene/drawing/moving-parts.test.ts
- scene/moving-parts / Часть сдвинули и вернули => src/scene/drawing/moving-parts.test.ts
- scene/themed-paints / Цвет темы по имени => src/scene/look/theme-colors.test.ts
- scene/themed-paints / Имя accent значит цвет акцента => src/scene/look/theme-colors.test.ts
- scene/themed-paints / Краска повторяет цвет темы => src/scene/drawing/themed-paints.test.ts
- scene/themed-paints / Тему сменили => src/scene/drawing/themed-paints.test.ts
- scene/themed-paints / Краска цвета акцента => src/scene/drawing/themed-paints.test.ts

Куски стен, вещи на стенах, лампы, цветы и потолок расставляет план цеха по размеру зала. Словесное описание цеха их не содержит, потому что о фабрике они ничего не говорят. Поэтому эти сценарии проверяют быстрые тесты плана на залах заданного размера.

- scene/workshop-room / Окна в зале двух размеров => src/scene/plan/walls.test.ts
- scene/workshop-room / Середина дальней стены глухая => src/scene/plan/walls.test.ts
- scene/workshop-room / Балки и лампы по размеру зала => src/scene/plan/ceiling.test.ts
- scene/wall-things / Вещи ближней стены от середины к углам => src/scene/plan/wall-things.test.ts
- scene/wall-things / Список начинается сначала => src/scene/plan/wall-things.test.ts
- scene/wall-things / На боковой стене первым идёт дальний кусок => src/scene/plan/wall-things.test.ts
- scene/wall-things / На окне и в двери вещей нет => src/scene/plan/wall-things.test.ts
- scene/wall-things / Первая вещь каждой стены => src/scene/plan/wall-things.test.ts
- scene/wall-things / Два куска у середины пустые => src/scene/plan/wall-things.test.ts
- scene/wall-things / В узком зале дальняя стена без вещей => src/scene/plan/wall-things.test.ts
- scene/wall-things / Сколько ламп в зале => src/scene/plan/wall-things.test.ts
- scene/wall-things / У доски ламп нет => src/scene/plan/wall-things.test.ts
- scene/wall-things / Цветы в зале двух размеров => src/scene/plan/wall-things.test.ts

Что скрыто вместе со стеной, зависит от места камеры. Правило проверяет быстрый тест рядом с правилом о скрытых стенах.

- scene/workshop-room / Столб скрыт вместе с двумя стенами => src/scene/plan/hidden-walls.test.ts
- scene/workshop-room / Одна скрытая стена столб не прячет => src/scene/plan/hidden-walls.test.ts
- scene/wall-things / Скрытая стена без вещей => src/scene/plan/hidden-walls.test.ts

Пол участка, створки двери, свет из окон, краски комнаты, ореол куба, лампы кубов и размер знака рисуются на холсте и зависят от времени и от места камеры. Их проверяют быстрые тесты рисования и оформления с заданным временем.

- scene/workshop-room / Пол участка размером с участок => src/scene/drawing/station-floor.test.ts
- scene/workshop-room / Соседние участки разного цвета => src/scene/drawing/station-floor.test.ts
- scene/workshop-room / Гном подошёл к двери => src/scene/drawing/door-leaves.test.ts
- scene/workshop-room / Гном далеко от двери => src/scene/drawing/door-leaves.test.ts
- scene/workshop-room / Дверь закрывается за гномом => src/scene/drawing/door-leaves.test.ts
- scene/workshop-room / Двое у двери => src/scene/drawing/door-leaves.test.ts
- scene/workshop-room / Свет падает от окна к светилу лицом => src/scene/drawing/window-light.test.ts
- scene/workshop-room / Ночью светит луна => src/scene/drawing/window-light.test.ts
- scene/workshop-room / Пятно не выходит за стены => src/scene/drawing/window-light.test.ts
- scene/workshop-room / Краски двух тем => src/scene/look/room-paints.test.ts
- scene/workshop-room / Время суток краску не меняет => src/scene/look/room-paints.test.ts
- scene/workshop-room / Тему сменили при открытом цехе => src/scene/drawing/room-painting.test.ts
- scene/workshop-room / В обзоре потолка нет => src/scene/drawing/overview.test.ts
- scene/wall-things / Вечером и ночью лампы ярче => src/scene/drawing/sconce-light.test.ts
- scene/wall-things / Ламп много, а источников света столько же => src/scene/drawing/sconce-light.test.ts
- scene/task-cubes / Шесть цветов оформления => src/scene/look/cube-color.test.ts
- scene/task-cubes / Номер на крышке и табличках => src/scene/drawing/task-drawing.test.ts
- scene/task-cubes / Куб стоит и светится => src/scene/drawing/cube-halo.test.ts
- scene/task-cubes / Куб несут => src/scene/drawing/cube-halo.test.ts
- scene/task-cubes / Щелчок по ореолу мимо куба => src/scene/drawing/cube-picking.test.ts
- scene/task-cubes / У куба без светящихся частей ореола нет => src/scene/drawing/cube-halo.test.ts
- scene/task-cubes / Шесть кубов и четыре лампы => src/scene/drawing/cube-lamps.test.ts
- scene/task-cubes / Кубов меньше четырёх => src/scene/drawing/cube-lamps.test.ts
- scene/task-cubes / Человек перевёл взгляд => src/scene/drawing/cube-lamps.test.ts
- scene/task-cubes / Знак издалека крупнее => src/scene/drawing/sign-size.test.ts
- scene/task-cubes / Знак качается в обе стороны => src/scene/drawing/task-drawing.test.ts
- scene/task-cubes / Шестерёнка висит спокойно => src/scene/drawing/task-drawing.test.ts

Что набор сказал о своих моделях, каталог отвечает коду, а не человеку на странице. Сценарии с пробным набором нельзя выполнить в настоящем приложении, потому что такого набора в репозитории нет.

- scene/model-sets / Сколько ролей у предметов => src/scene/catalog/repository-sets.test.ts
- scene/model-sets / Набор без красок комнаты годится => src/scene/catalog/model-set.test.ts
- scene/model-sets / Стены двух наборов красятся по теме => src/scene/catalog/repository-sets.test.ts
- scene/model-sets / Части простых фигур => src/scene/catalog/repository-sets.test.ts
- scene/task-cubes / Сколько мест у номера => src/scene/catalog/repository-sets.test.ts
- scene/task-cubes / Цвет свечения трёх знаков => src/scene/catalog/repository-sets.test.ts

- scene/model-sets / Роли предмета по списку => src/scene/catalog/repository-sets.test.ts

Вид верстака, вещи на нём, вид лежанки и курпешки, высота сидящего персонажа и сон гнома видны только на холсте, а часть из них зависит от случая и от времени. Словесное описание цеха этого не содержит. Поэтому эти сценарии проверяют быстрые тесты сцены с заданным случаем и заданным временем на данных пробного набора. То, что набор сказал о видах, нарядах и высоте сиденья, проверяют быстрые тесты каталога.

- scene/workbench-kinds / Последний этап получает верстак для отгрузки => src/scene/movement/hall-furnishing.test.ts
- scene/workbench-kinds / Конвейер из одного этапа => src/scene/movement/hall-furnishing.test.ts
- scene/workbench-kinds / Верстак по виду работы этапа => src/scene/movement/hall-furnishing.test.ts
- scene/workbench-kinds / Все верстаки участка одного вида => src/scene/movement/hall-furnishing.test.ts
- scene/workbench-kinds / Случай выбирает из трёх видов => src/scene/movement/hall-furnishing.test.ts
- scene/workbench-kinds / Выбор держится при перестройке зала => src/scene/movement/hall-furnishing.test.ts
- scene/workbench-kinds / Последний этап перестал быть последним => src/scene/movement/hall-furnishing.test.ts
- scene/workbench-kinds / Новый вход выбирает заново => src/scene/movement/hall-furnishing.test.ts
- scene/bench-things / Наряд из четырёх вещей => src/scene/drawing/bench-things.test.ts
- scene/bench-things / Наряд назвал не все вещи => src/scene/drawing/bench-things.test.ts
- scene/bench-things / Вещь стоит там, где сказал вид верстака => src/scene/drawing/bench-things.test.ts
- scene/bench-things / Пять верстаков и четыре наряда => src/scene/movement/hall-furnishing.test.ts
- scene/bench-things / Счёт идёт по всем верстакам зала => src/scene/movement/hall-furnishing.test.ts
- scene/bench-things / У вида верстака нет нарядов => src/scene/movement/hall-furnishing.test.ts
- scene/bench-things / Наряды четырёх верстаков => src/scene/catalog/repository-sets.test.ts
- scene/bench-things / На верстаке для отгрузки нет места прибора => src/scene/catalog/repository-sets.test.ts
- scene/rest-places / Гном на диване => src/scene/drawing/support-height.test.ts
- scene/rest-places / Паспорт не назвал глубину спинки => src/scene/drawing/support-height.test.ts
- scene/rest-places / Котёнок в лежанке => src/scene/drawing/support-height.test.ts
- scene/rest-places / Гном на курпешке => src/scene/drawing/support-height.test.ts
- scene/rest-places / Пять лежанок четырёх видов => src/scene/movement/hall-furnishing.test.ts
- scene/rest-places / Четыре курпешки трёх узоров => src/scene/movement/hall-furnishing.test.ts
- scene/rest-places / В наборе один вид лежанки => src/scene/movement/hall-furnishing.test.ts
- scene/gnome-naps / Гном просидел своё время => src/scene/movement/naps.test.ts
- scene/gnome-naps / Границы времени до сна => src/scene/movement/naps.test.ts
- scene/gnome-naps / Гном вернулся с работы и сел => src/scene/movement/naps.test.ts
- scene/gnome-naps / Свободный гном не идёт на курпешку => src/scene/movement/naps.test.ts
- scene/gnome-naps / Гном садится и ложится => src/scene/movement/naps.test.ts
- scene/gnome-naps / Место на диване освобождается сразу => src/scene/movement/naps.test.ts
- scene/gnome-naps / Двое идут спать одновременно => src/scene/movement/naps.test.ts
- scene/gnome-naps / Все курпешки заняты => src/scene/movement/naps.test.ts
- scene/gnome-naps / Курпешка освободилась => src/scene/movement/naps.test.ts
- scene/gnome-naps / К задаче идёт сидящий => src/scene/movement/naps.test.ts
- scene/gnome-naps / Свободны только спящие => src/scene/movement/naps.test.ts
- scene/gnome-naps / Гнома позвали по дороге к курпешке => src/scene/movement/naps.test.ts
- scene/gnome-naps / Мест для задач стало меньше => src/scene/movement/naps.test.ts
- scene/gnome-naps / Уйти должен спящий => src/scene/movement/naps.test.ts
- scene/gnome-naps / Каждый третий спит => src/scene/movement/naps.test.ts
- scene/gnome-naps / Курпешки кончились раньше мест отдыха => src/scene/movement/naps.test.ts
- scene/gnome-naps / Спящий остаётся на курпешке => src/scene/movement/naps.test.ts
- scene/gnome-naps / Курпешек стало меньше => src/scene/movement/naps.test.ts
- scene/gnome-naps / Отсчёт не начинается заново => src/scene/movement/naps.test.ts
- scene/gnome-naps / Судья сидит дольше работника => src/scene/movement/naps.test.ts
- scene/model-actions / Модель не умеет сидеть на полу => src/scene/catalog/motion-choice.test.ts
- scene/model-actions / Движения сна в паспорте работника => src/scene/catalog/repository-sets.test.ts
- scene/model-actions / Глаза закрыты только во сне => src/scene/drawing/actor-drawing.test.ts
- scene/model-actions / Судья и арбитр не спят => src/scene/catalog/repository-sets.test.ts
- scene/model-sets / Виды предметов двух наборов => src/scene/catalog/repository-sets.test.ts
- scene/model-sets / Вид лежанки добавили данными => src/scene/catalog/prop-kinds.test.ts
- scene/model-sets / Наряд добавили данными => src/scene/catalog/bench-outfits.test.ts
- scene/model-sets / Набор без нарядов годится => src/scene/catalog/bench-outfits.test.ts
- scene/model-sets / Высоты сиденья двух наборов => src/scene/catalog/repository-sets.test.ts
- scene/model-sets / Мебель взята из готовых моделей => src/scene/catalog/repository-sets.test.ts
- scene/model-sets / Размеры простых фигур => src/scene/catalog/repository-sets.test.ts
- scene/model-sets / У верстаков простых фигур одна модель => src/scene/catalog/repository-sets.test.ts
- scene/floor-plan / Новая мебель не мешает залу => src/scene/plan/floor-plan.test.ts
- scene/floor-plan / Место подхода к каждой курпешке => src/scene/plan/gnome-places.test.ts
- scene/floor-plan / Проход к курпешкам в любом зале => src/scene/plan/gnome-places.test.ts
- scene/floor-plan / Работник и гость у верстака => src/scene/plan/gnome-places.test.ts
- scene/floor-plan / Расстояния в любом зале => src/scene/plan/gnome-places.test.ts

План цеха с лентой, движение кубов по ленте, свет арок, поручения гномам и прыжок котёнка считаются без браузера и зависят от хода времени, которое тест задаёт сам. Словесное описание цеха не говорит, где сейчас едет куб и какой гном его снимает. Поэтому эти сценарии проверяют быстрые тесты плана и движения сцены.

- scene/conveyor-belt / Куб проезжает девять метров за пять секунд => src/scene/movement/belt-ride.test.ts
- scene/conveyor-belt / Куб едет через горку => src/scene/movement/belt-ride.test.ts
- scene/conveyor-belt / Второй куб встаёт в очередь => src/scene/movement/belt-ride.test.ts
- scene/conveyor-belt / Очередь трогается, когда куб сняли => src/scene/movement/belt-ride.test.ts
- scene/conveyor-belt / Три куба едут друг за другом => src/scene/movement/belt-ride.test.ts
- scene/conveyor-belt / Гном ждёт, пока мимо проедет куб => src/scene/movement/belt-ride.test.ts
- scene/conveyor-belt / Едущий куб останавливается перед занятой остановкой => src/scene/movement/belt-ride.test.ts
- scene/conveyor-belt / Цех открыли, пока куб должен был ехать => src/scene/movement/crew.test.ts
- scene/conveyor-belt / Зал перестроился, пока куб ехал => src/scene/movement/crew.test.ts
- scene/belt-gates / Куб подъезжает к арке => src/scene/movement/belt-gates.test.ts
- scene/belt-gates / Куб проехал арку => src/scene/movement/belt-gates.test.ts
- scene/belt-gates / Куб стоит в очереди под аркой => src/scene/movement/belt-gates.test.ts
- scene/belt-gates / На ленте нет кубов => src/scene/movement/belt-gates.test.ts
- scene/belt-gates / Лампы после проезда => src/scene/movement/belt-gates.test.ts
- scene/belt-gates / Два куба подряд => src/scene/movement/belt-gates.test.ts
- scene/belt-gates / Страницу снова открыли, и арки не светят => src/scene/movement/belt-gates.test.ts
- scene/floor-plan / Пять верстаков на одной линии => src/scene/plan/belt-plan.test.ts
- scene/floor-plan / Лента за спиной у каждого гнома => src/scene/plan/belt-plan.test.ts
- scene/floor-plan / Места у ленты одного участка => src/scene/plan/belt-plan.test.ts
- scene/floor-plan / Место у начала ленты => src/scene/plan/belt-plan.test.ts
- scene/floor-plan / Число рядов по конвейеру и пределу => src/scene/plan/station-rows.test.ts
- scene/floor-plan / Второй ряд идёт справа налево => src/scene/plan/station-rows.test.ts
- scene/floor-plan / Десять участков в трёх рядах => src/scene/plan/station-rows.test.ts
- scene/floor-plan / Горка между двумя рядами => src/scene/plan/belt-path.test.ts
- scene/floor-plan / Число горок => src/scene/plan/belt-path.test.ts
- scene/floor-plan / Площадки в плане трёх участков => src/scene/plan/station-rows.test.ts
- scene/floor-plan / Где лента начинается и кончается => src/scene/plan/belt-path.test.ts
- scene/floor-plan / Арок на одну меньше, чем участков => src/scene/plan/belt-plan.test.ts
- scene/floor-plan / Арка стоит перед поворотом => src/scene/plan/belt-plan.test.ts
- scene/floor-plan / Зоны не стоят между рядами => src/scene/plan/floor-plan.test.ts
- scene/floor-plan / Одна лента со всеми участками => src/scene/plan/belt-plan.test.ts
- scene/floor-plan / Остановки идут в порядке этапов => src/scene/plan/belt-plan.test.ts
- scene/floor-plan / Лента не пересекает участки и зоны => src/scene/plan/floor-plan.test.ts
- scene/floor-plan / Лента занимает пол, а проход под горкой свободен => src/scene/plan/belt-path.test.ts
- scene/floor-plan / К месту у ленты есть проход => src/scene/plan/gnome-places.test.ts
- scene/task-moves / Гном снимает куб и работает => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Куб доехал раньше гнома => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Гном бежит издалека => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Куб снимают на место на полу => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Зовут гнома этого участка, хотя другой ближе => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Новичок идёт раньше гнома с другого участка => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Среди равных идёт ближайший => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Гном, который ждёт куб у верстака, идёт к нему первым => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Гном ждёт куб, который проверяют на прошлом участке => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Ждать нечего => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Четырнадцать секунд прошли => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Гном первого участка не ждёт => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Короткий перерыв никого не гоняет => src/scene/movement/free-characters.test.ts
- scene/task-moves / Недостающий гном входит через шесть секунд => src/scene/movement/free-characters.test.ts
- scene/task-moves / Двое лишних уходят по одному => src/scene/movement/free-characters.test.ts
- scene/task-moves / Вместо гнома, который ждёт куб, нового не зовут => src/scene/movement/free-characters.test.ts
- scene/task-moves / Пока куб едет, отдыхающих положено столько же => src/scene/movement/free-characters.test.ts
- scene/task-moves / Гном ставит куб на ленту => src/scene/movement/task-moves.test.ts
- scene/task-moves / Куб проезжает участок, который задача пропустила => src/scene/movement/task-moves.test.ts
- scene/task-moves / На новом участке нет места => src/scene/movement/task-moves.test.ts
- scene/task-moves / Две новые задачи подряд => src/scene/movement/task-moves.test.ts
- scene/floor-plan / Передний край смотрит от ленты => src/scene/plan/station-rows.test.ts
- scene/floor-plan / Участок шире, чем нужно верстакам => src/scene/plan/station-rows.test.ts
- scene/floor-plan / Без дорожек шаг рядов прежний => src/scene/plan/station-rows.test.ts
- scene/floor-plan / Шаг ряда по коридору и боковому ряду => src/scene/plan/station-rows.test.ts
- scene/floor-plan / Лента не заходит в коридор и на боковой участок => src/scene/plan/floor-plan.test.ts
- scene/floor-plan / Обход идёт под горкой => src/scene/plan/belt-path.test.ts
- scene/floor-plan / Проход под горкой не уже коридора => src/scene/plan/belt-path.test.ts
- scene/floor-plan / У конца ряда без горки обход открыт => src/scene/plan/belt-path.test.ts
- scene/floor-plan / Где прыгать можно и где нельзя => src/scene/plan/leap-spots.test.ts
- scene/floor-plan / На горке и на повороте не прыгают => src/scene/plan/leap-spots.test.ts
- scene/floor-plan / Некуда приземлиться => src/scene/plan/leap-spots.test.ts
- scene/task-moves / Спящего гнома зовут последним => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Свободны только спящие гномы => src/scene/movement/belt-crew.test.ts
- scene/task-moves / Куб несут по дорожке возврата => src/scene/movement/trail-carry.test.ts
- scene/task-moves / Куб несут на боковой участок => src/scene/movement/trail-carry.test.ts
- scene/task-moves / Правило ведёт вперёд, а куб всё равно несут => src/scene/movement/trail-carry.test.ts
- scene/task-moves / На целевом участке нет места => src/scene/movement/trail-carry.test.ts
- scene/task-moves / Путь куба без известного правила => src/scene/movement/trail-carry.test.ts
- scene/task-moves / Куб несут по свободному полу и отдают гному участка => src/scene/movement/trail-carry.test.ts
- scene/walking / Котёнок прыгает, когда обход длинный => src/scene/movement/belt-leap.test.ts
- scene/walking / Обход ненамного длиннее => src/scene/movement/belt-leap.test.ts
- scene/walking / Мест прыжка на пути нет => src/scene/movement/belt-leap.test.ts
- scene/walking / Куб рядом с местом прыжка => src/scene/movement/belt-leap.test.ts
- scene/walking / Котёнок ждёт и прыгает => src/scene/movement/belt-leap.test.ts
- scene/walking / Куб остановится раньше => src/scene/movement/belt-leap.test.ts
- scene/walking / Гном занял остановку перед местом прыжка => src/scene/movement/belt-leap.test.ts
- scene/walking / Гном проходит под горкой => src/scene/movement/floor/floor-path.test.ts
- scene/walking / Судья обходит ленту => src/scene/movement/floor/floor-path.test.ts
- scene/walking / Задача перешла дальше, пока куб ехал => src/scene/movement/catching-up.test.ts
- scene/walking / Задача стала ждущей, пока куб ехал => src/scene/movement/catching-up.test.ts
- scene/walking / Задача перешла дальше, пока гном нёс куб к ленте => src/scene/movement/catching-up.test.ts
- scene/walking / Куб отстал на три перехода => src/scene/movement/catching-up.test.ts
- scene/task-moves / Гном встаёт с дивана и снимает куб новой задачи с ленты => src/scene/movement/task-moves.test.ts
- scene/task-moves / К месту у ленты идёт ближайший из отдыхающих => src/scene/movement/task-moves.test.ts
- scene/task-moves / Гном из двери снимает куб новой задачи с ленты => src/scene/movement/task-moves.test.ts
- scene/floor-plan / Место работника между верстаком и лентой => src/scene/plan/gnome-places.test.ts
- scene/checkers / После показа гном ставит куб на ленту => src/scene/movement/checkers.test.ts

Размеры ленты и арки набора и раскладка кусков по пути считаются без страницы. Поэтому их проверяют быстрые тесты каталога и рисования.

- scene/model-sets / Лента и арка двух наборов одного размера => src/scene/catalog/repository-sets.test.ts
- scene/model-sets / Лента короткого и длинного цеха => src/scene/drawing/belt-pieces.test.ts
- scene/model-sets / Тот же путь в другом наборе => src/scene/drawing/belt-pieces.test.ts

Вид перехода, действующий предел правила и подпись этапа это правила «Цеха». На экране они видны только через окно этапа и подписи, поэтому сами правила проверяют быстрые тесты.

- workshop/pipeline / Подписи этапов главной линии и бокового этапа => src/workshop/pipeline.test.ts
- workshop/pipeline / Боковые этапы не сдвигают номера => src/workshop/pipeline.test.ts
- workshop/pipeline / Вид по месту этапов => src/workshop/transition-rules.test.ts
- workshop/pipeline / Целевого этапа нет в конвейере => src/workshop/transition-rules.test.ts
- workshop/pipeline / Свой предел важнее общего => src/workshop/transition-rules.test.ts

Где стоит боковой участок и как лежат дорожки, считает план цеха. Словесное описание цеха называет переходы, но не называет координат. Полотно, стрелки и надпись на табличке видны только на холсте. Поэтому эти сценарии проверяют быстрые тесты плана и рисования.

- scene/transition-trails / Боковой участок с верстаками => src/scene/plan/side-stations.test.ts
- scene/transition-trails / Боковой участок напротив отправителя => src/scene/plan/side-stations.test.ts
- scene/transition-trails / На боковой участок отправляют два участка => src/scene/plan/side-stations.test.ts
- scene/transition-trails / Два боковых участка у одного якоря => src/scene/plan/side-stations.test.ts
- scene/transition-trails / Дорожки закона с возвратом и боковым этапом => src/scene/plan/transition-trails.test.ts
- scene/transition-trails / Два правила с одной целью => src/scene/plan/transition-trails.test.ts
- scene/transition-trails / Цели нет, и выход ведёт в конец => src/scene/plan/transition-trails.test.ts
- scene/transition-trails / Возврат на соседний участок => src/scene/plan/transition-trails.test.ts
- scene/transition-trails / Дорожка на боковой участок напротив => src/scene/plan/transition-trails.test.ts
- scene/transition-trails / Дорожка между рядами участков => src/scene/plan/transition-trails.test.ts
- scene/transition-trails / Два возврата с одного участка => src/scene/plan/transition-trails.test.ts
- scene/transition-trails / Дорожка на боковой участок пересекает возврат => src/scene/plan/transition-trails.test.ts
- scene/transition-trails / Самый большой закон => src/scene/plan/transition-trails.test.ts
- scene/transition-trails / Короткий возврат лежит ближе к участкам => src/scene/plan/transition-trails.test.ts
- scene/transition-trails / Табличка у начала дорожки => src/scene/plan/signal-plates.test.ts
- scene/transition-trails / У дорожки выхода таблички нет => src/scene/plan/signal-plates.test.ts
- scene/transition-trails / Стрелки по всей длине отрезка => src/scene/drawing/transition-trails.test.ts
- scene/transition-trails / Стрелки смотрят к целевому участку => src/scene/drawing/transition-trails.test.ts
- scene/transition-trails / Имя помещается или обрезается => src/scene/drawing/signal-plates.test.ts
- scene/transition-trails / Имя из 64 знаков обрезано => src/scene/drawing/signal-plates.test.ts
- scene/transition-trails / Та же дорожка в другом наборе => src/scene/drawing/transition-trails.test.ts

Какая дорожка занята, решает движение сцены, а насколько она ярче, видно только на холсте. Поэтому эти сценарии проверяют быстрые тесты движения и рисования.

- scene/transition-trails / Дорожка занята, пока несут куб => src/scene/movement/trail-carry.test.ts
- scene/transition-trails / По одной дорожке несут два куба => src/scene/movement/trail-carry.test.ts
- scene/transition-trails / Страницу снова открыли, пока несли куб => src/scene/movement/trail-carry.test.ts
- scene/transition-trails / Занятая дорожка ярче свободной => src/scene/drawing/transition-trails.test.ts

Какой переход привёл задачу на нынешний этап, как путь задачи делится на заходы и что он говорит о счётчиках и об остановленном переходе, это правила «Цеха». На экране они видны только через карточку и слова о задаче, поэтому сами правила проверяют быстрые тесты.

- workshop/task-positions / Последний переход ведёт на нынешний этап => src/workshop/fired-transition.test.ts
- workshop/task-positions / Переход другой задачи => src/workshop/fired-transition.test.ts
- workshop/task-journey / Этап повторили по сигналу => src/workshop/task-journey.test.ts
- workshop/task-journey / У части попыток заход неизвестен => src/workshop/task-journey.test.ts
- workshop/task-journey / Возврат по сигналу в пути => src/workshop/task-journey/transitions.test.ts
- workshop/task-journey / Заход продолжен после ответа человека => src/workshop/task-journey/transitions.test.ts
- workshop/task-journey / Сигнал человека в пути => src/workshop/task-journey/transitions.test.ts
- workshop/task-journey / Счётчики с пределами => src/workshop/task-journey/transitions.test.ts
- workshop/task-journey / Предел счётчика неизвестен => src/workshop/task-journey/transitions.test.ts
- workshop/task-journey / Счётчиков нет => src/workshop/task-journey/transitions.test.ts
- workshop/task-journey / Остановленный переход и сигнал у контрольной точки => src/workshop/task-journey.test.ts

Строки прежних сценариев стоят в списке на своих местах, пока код этого изменения не готов. Их нужно убрать, потому что их требования удалены: `scene/task-moves` / «Гном несёт куб на следующий участок», «Гном встаёт с дивана к новой задаче», «К задаче идёт ближайший из отдыхающих» и «К новой задаче некому встать», `scene/walking` / «Задача перешла дальше, пока гном нёс куб» и «Гном отстал на три перехода», `scene/floor-plan` / «Места у одного верстака» и `scene/checkers` / «Задача перешла дальше во время показа».

Остальные сценарии удалённых требований перешли в новые требования под прежними названиями, поэтому их строки остаются.

Особые места видны только на холсте: маяк, звон колокола, стрелки часов, образец в колбе, кубы на стеллаже, дверь и обводка сейфа. Что гном делает у доски, у сундука и у стеллажа, зависит от времени и от порядка событий. Словесное описание цеха этого не содержит. Поэтому эти сценарии проверяют быстрые тесты плана, движения и рисования с заданным временем.

- scene/special-places / Особые места в цехе из трёх этапов => src/scene/plan/special-places.test.ts
- scene/special-places / Третья корзина в широком зале => src/scene/plan/special-places.test.ts
- scene/special-places / Особые места не мешают проходам => src/scene/plan/special-places.test.ts
- scene/special-places / Сейфы стоят в одном месте в любом цехе => src/scene/plan/special-places.test.ts
- scene/special-places / Доска, часы, сундук и стеллаж на своих местах => src/scene/plan/special-places.test.ts
- scene/special-places / Размеры аналогов => src/scene/catalog/repository-sets.test.ts
- scene/special-places / У аналогов есть подвижные части => src/scene/catalog/repository-sets.test.ts
- scene/special-places / Образец в колбе поворачивается => src/scene/movement/hall-places.test.ts
- scene/special-places / Щелчок по образцу ничего не выбирает => src/scene/drawing/thing-pointing.test.ts
- scene/special-places / Колокол и машина стоят, маяк горит => src/scene/movement/hall-places.test.ts
- scene/special-places / Часы без секундной стрелки => src/scene/movement/clock-hands.test.ts
- scene/waiting-bell / Маяк загорается, когда куб поставили => src/scene/movement/hall-places.test.ts
- scene/waiting-bell / Маяк гаснет, когда унесли последний куб => src/scene/movement/hall-places.test.ts
- scene/waiting-bell / Маяк меняет цвет вместе с акцентом => src/scene/drawing/hall-places-drawing.test.ts
- scene/waiting-bell / Колокол звонит, когда гном поставил куб => src/scene/movement/hall-places.test.ts
- scene/waiting-bell / Чужой куб тоже вызывает звон => src/scene/movement/hall-places.test.ts
- scene/waiting-bell / Второй куб начинает звон заново => src/scene/movement/hall-places.test.ts
- scene/waiting-bell / При входе в цех колокол молчит => src/scene/movement/hall-places.test.ts
- scene/waiting-bell / Напоминание через минуту => src/scene/movement/hall-places.test.ts
- scene/waiting-bell / После последнего куба напоминаний нет => src/scene/movement/hall-places.test.ts
- scene/cube-chest / Кубы в сундуке тлеют => src/scene/drawing/hall-places-drawing.test.ts
- scene/cube-chest / Щелчок по кубу в сундуке ничего не выбирает => src/scene/drawing/thing-pointing.test.ts
- scene/cube-chest / Сколько гном стоит у доски и у сундука => src/scene/movement/task-moves.test.ts
- scene/cube-chest / Карточка появляется в руке у доски => src/scene/catalog/repository-sets.test.ts
- scene/cube-chest / В наборе нет карточки => src/scene/catalog/repository-sets.test.ts
- scene/cube-chest / Точки перед доской и сундуком по номеру задачи => src/scene/plan/special-places.test.ts
- scene/cube-chest / Номер задачи не число => src/scene/plan/special-places.test.ts
- scene/delivered-shelf / При входе доставленные задачи стоят на стеллаже => src/scene/movement/staging.test.ts
- scene/delivered-shelf / Доставленных задач больше девяти => src/scene/movement/staging.test.ts
- scene/delivered-shelf / Десятый куб встаёт на место самого давнего => src/scene/movement/staging.test.ts
- scene/delivered-shelf / Куб встаёт на освободившееся место => src/scene/movement/staging.test.ts
- scene/delivered-shelf / Гном радуется у стеллажа => src/scene/movement/task-moves.test.ts
- scene/delivered-shelf / Куб вынесли, а потом пришла запись о доставке => src/scene/movement/task-moves.test.ts
- scene/delivered-shelf / Доставленную задачу фабрика взяла снова => src/scene/movement/task-moves.test.ts
- scene/delivered-shelf / Щелчок по кубу на стеллаже => src/scene/drawing/cube-picking.test.ts
- scene/task-moves / Гном встаёт с дивана и несёт куб новой задачи от сундука => src/scene/movement/task-moves.test.ts
- scene/task-moves / К доске идёт ближайший из отдыхающих => src/scene/movement/task-moves.test.ts
- scene/task-moves / Новая задача при входе в цех уже на верстаке => src/scene/movement/task-moves.test.ts
- scene/task-moves / Гном ставит куб доставленной задачи на стеллаж => src/scene/movement/task-moves.test.ts
- scene/model-actions / Паспорт называет движения для новых действий => src/scene/catalog/repository-sets.test.ts
- scene/model-actions / Модель не умеет брать задачу => src/scene/catalog/motion-choice.test.ts
- scene/wall-clocks / Двое часов в один момент => src/scene/movement/clock-hands.test.ts
- scene/wall-clocks / Таблички на двух языках => src/scene/drawing/hall-places-drawing.test.ts
- scene/wall-clocks / Доска пустая => src/scene/drawing/hall-places-drawing.test.ts
- scene/wall-clocks / Щелчок по доске ничего не выбирает => src/scene/drawing/thing-pointing.test.ts
- scene/safes / Сначала замок, потом дверь => src/scene/movement/safe-doors.test.ts
- scene/safes / Через две секунды сейф открыт => src/scene/movement/safe-doors.test.ts
- scene/safes / Закрытие карточки закрывает сейф => src/scene/movement/safe-doors.test.ts
- scene/safes / После выхода из цеха сейфы закрыты => src/scene/movement/safe-doors.test.ts
- scene/safes / Крючки в открытом сейфе пустые => src/scene/drawing/hall-places-drawing.test.ts
- scene/safes / Сейфы двух фабрик одинаковые => src/scene/drawing/hall-places-drawing.test.ts
- scene/safes / Сейф под указателем обведён => src/scene/safe-choice.test.ts
- scene/safes / Куб перед сейфом важнее сейфа => src/scene/safe-choice.test.ts
- scene/safes / Указатель ушёл с сейфа => src/scene/safe-choice.test.ts
- scene/safes / Обводки сейфа нет, пока открыто окно => src/scene/safe-choice.test.ts
- scene/safes / Выбор с клавиатуры обводит небольшой сейф => src/scene/safe-choice.test.ts
- scene/station-choice / Указатель перешёл с подписи на сейф => src/scene/station-choice.test.ts
- scene/station-choice / Обводки подписи нет, пока открыта карточка секретов => src/scene/station-choice.test.ts

Пейзаж, двор, место светила, краски, дом снаружи, сурки, шаги и прыжки посетителя, опоры, подсказка, улица и рыбалка видны только на холсте. Словесное описание цеха называет пейзаж, место светила и цвет черепицы, но молчит о вершинах, скатах крыши, сурках, посетителе и рыбе. Движение дирижабля, смена времени суток, дела сурков и поклёвка идут секунды и минуты и зависят от случая, а дойти в настоящем приложении до куба или до озера сценарий не может без долгого ожидания. Поэтому эти сценарии проверяют быстрые тесты сцены и сборки с заданным временем, заданным случаем и заданным вводом. Сценарии о паспортах пейзажей проверяют пробные паспорта, которых в репозитории нет. Тексты подсказки и сообщения рыбалки проверяет тест страницы цеха, которому их дают готовыми.

- scene/landscapes / Где какая сторона => src/scene/plan/sides.test.ts
- scene/landscapes / Места одни и те же в трёх пейзажах => models/landscapes/land.test.ts
- scene/landscapes / Вершины Мынжилок по сторонам света => src/scene/catalog/repository-landscapes.test.ts
- scene/landscapes / Самая высокая вершина Мынжилок => src/scene/catalog/repository-landscapes.test.ts
- scene/landscapes / Вершины Алматы по сторонам света => src/scene/catalog/repository-landscapes.test.ts
- scene/landscapes / Самая высокая вершина Алматы => src/scene/catalog/repository-landscapes.test.ts
- scene/landscapes / Телебашня на Кок-Тобе => models/landscapes/land.test.ts
- scene/landscapes / В долине вершины не названы => src/scene/catalog/repository-landscapes.test.ts
- scene/landscapes / За озером горы ниже => models/landscapes/land.test.ts
- scene/landscapes / На поляне нет холмов и деревьев => models/landscapes/land.test.ts
- scene/landscapes / Просвет к озеру => models/landscapes/land.test.ts
- scene/landscapes / Пейзаж растянут под большой зал => src/scene/plan/outdoors.test.ts
- scene/landscapes / Небольшой зал пейзаж не растягивает => src/scene/plan/outdoors.test.ts
- scene/landscapes / Что растёт в каждом пейзаже => models/landscapes/land.test.ts
- scene/landscapes / Дереву досталось место на камнях => models/landscapes/planting.test.ts
- scene/landscapes / Дорожка от двери к деревне => src/scene/plan/yard.test.ts
- scene/landscapes / Двор не заходит в зал и на дорожку => src/scene/plan/yard.test.ts
- scene/landscapes / Двор перестроен под новый зал => src/scene/plan/yard.test.ts
- scene/landscapes / Круг дирижабля => src/scene/drawing/landscape-life.test.ts
- scene/landscapes / Оборот мельницы => src/scene/drawing/landscape-life.test.ts
- scene/landscapes / Высота земли на поляне и на холме => src/scene/landscape-ground.test.ts
- scene/landscapes / Бугор норки поднимает землю => src/scene/landscape-ground.test.ts
- scene/landscapes / Цветы и занятая земля двора => src/scene/landscape-ground.test.ts
- scene/landscape-passports / Пейзажи из репозитория годятся => src/scene/catalog/repository-landscapes.test.ts
- scene/landscape-passports / Новый пейзаж добавлен папкой => src/scene/catalog/landscape-passport.test.ts
- scene/landscape-passports / Вершины репозитория стоят по порядку => src/scene/catalog/repository-landscapes.test.ts
- scene/landscape-passports / Паспорт пейзажа испорчен => src/scene/catalog/landscape-passport.test.ts
- scene/landscape-passports / Названия на двух языках => src/scene/catalog/repository-landscapes.test.ts
- scene/landscape-passports / Названия нет на языке интерфейса => src/scene/catalog/landscape-passport.test.ts
- scene/daytime / Место светила по времени суток => src/scene/look/luminary.test.ts
- scene/daytime / Окна, фонари и звёзды => src/scene/look/outside-look.test.ts
- scene/daytime / Очертания не зависят от времени суток => src/scene/drawing/landscape-life.test.ts
- scene/daytime / Тема не меняет пейзаж => src/scene/look/outside-look.test.ts
- scene/daytime / День сменился вечером => src/scene/look/daytime-turn.test.ts
- scene/daytime / Вечер сменился утром => src/scene/look/daytime-turn.test.ts
- scene/daytime / Уменьшение движения => src/scene/look/daytime-turn.test.ts
- scene/workshop-exterior / Основание под залом => src/scene/plan/exterior.test.ts
- scene/workshop-exterior / Крыльцо у двери => src/scene/plan/exterior.test.ts
- scene/workshop-exterior / Наружная сторона трёх видов кусков => src/scene/catalog/repository-sets.test.ts
- scene/workshop-exterior / Углы закрыты обшивкой => src/scene/plan/exterior.test.ts
- scene/workshop-exterior / Крыша длинного зала => src/scene/plan/exterior.test.ts
- scene/workshop-exterior / Конёк идёт вдоль длинной стороны => src/scene/plan/exterior.test.ts
- scene/workshop-exterior / Крыша квадратного зала => src/scene/plan/exterior.test.ts
- scene/workshop-exterior / Крыша видна тому, кто стоит на земле => src/scene/plan/roof-visibility.test.ts
- scene/workshop-exterior / Какой цвет берётся => src/scene/look/roof-color.test.ts
- scene/workshop-exterior / Тема приглушает цвет => src/scene/look/roof-color.test.ts
- scene/workshop-exterior / Наружные краски по времени суток => src/scene/look/outdoor-paints.test.ts
- scene/workshop-exterior / Предметы дома в двух наборах => src/scene/catalog/repository-sets.test.ts
- scene/marmot-colony / Сурки по пейзажу и набору => src/scene/movement/marmots/colony.test.ts
- scene/marmot-colony / Пейзаж сменили и вошли в цех заново => src/scene/movement/marmots/colony.test.ts
- scene/marmot-colony / Сурков поселили в пробном пейзаже => src/scene/movement/marmots/colony.test.ts
- scene/marmot-colony / Двенадцать норок обычного зала => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / В семье двое взрослых и двое детёнышей => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / Задуманное место норки занято => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / Норке не нашлось места => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / Норка в склоне бугра => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / Норка на холме без бугра => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / Камень у каждой норки => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / Сколько мест на камне => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / Камню у норки не нашлось места => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / Полянки у норки => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / Большой луг засеян гуще => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / Цветы не растут на занятой земле => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / Тот же зал, тот же луг => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / Другой зал, другой луг => src/scene/movement/marmots/meadow.test.ts
- scene/marmot-colony / Взрослый и детёныш => src/scene/drawing/marmots.test.ts
- scene/marmot-colony / Цветок виден только за едой => src/scene/drawing/marmots.test.ts
- scene/marmot-colony / Сурок в норке не виден => src/scene/drawing/marmots.test.ts
- scene/marmot-colony / Поза по делу => src/scene/movement/marmots/pose.test.ts
- scene/marmot-colony / Камни и норки названы препятствиями => src/scene/movement/marmots/colony.test.ts
- scene/marmot-colony / Высота бугра => src/scene/movement/marmots/colony.test.ts
- scene/marmot-colony / Колонии нет => src/scene/movement/marmots/colony.test.ts
- scene/marmot-day / Сколько сурков наверху => src/scene/movement/marmots/schedule.test.ts
- scene/marmot-day / Кто остаётся наверху вечером => src/scene/movement/marmots/schedule.test.ts
- scene/marmot-day / Первый сурок семьи выходит => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Второй сурок смотрит меньше => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Сурок передумал => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Сурок уходит на полянку днём => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Далёкая полянка не подходит => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Вечером сурок держится у норки => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Место рядом с другим сурком занято => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Сурок греется на камне => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Двое на большом камне => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Камень далеко => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Сурок съел цветок => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Ночь застала сурка на полянке => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Ночь застала сурка на камне => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Вечером уходит часть сурков => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Утро наступило, пока сурок бежал спать => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Двое вернулись к одной норке => src/scene/movement/marmots/day.test.ts
- scene/marmot-day / Близкая цель шагом => src/scene/movement/marmots/route.test.ts
- scene/marmot-day / Далёкая цель рысцой с остановками => src/scene/movement/marmots/route.test.ts
- scene/marmot-day / Двое идут навстречу => src/scene/movement/marmots/route.test.ts
- scene/marmot-day / Кадр шёл минуту => src/scene/movement/marmots/route.test.ts
- scene/marmot-day / Куст на дороге => src/scene/movement/marmots/route.test.ts
- scene/marmot-day / Цех на дороге => src/scene/movement/marmots/route.test.ts
- scene/marmot-day / Дороги нет => src/scene/movement/marmots/route.test.ts
- scene/marmot-day / Вошли в цех днём => src/scene/movement/marmots/colony.test.ts
- scene/marmot-day / Сурок насторожился => src/scene/movement/marmots/alarm.test.ts
- scene/marmot-day / Сурок спрятался => src/scene/movement/marmots/alarm.test.ts
- scene/marmot-day / Кто тревогу не слышит => src/scene/movement/marmots/alarm.test.ts
- scene/marmot-day / Бежать некуда => src/scene/movement/marmots/alarm.test.ts
- scene/marmot-day / Просьбу повторили => src/scene/movement/marmots/alarm.test.ts
- scene/marmot-day / Сурки стоят на месте => src/scene/movement/marmots/colony.test.ts
- scene/marmot-day / Сменилось время суток при уменьшенном движении => src/scene/movement/marmots/colony.test.ts
- scene/marmot-day / Фабрика остановилась, сурки живут => src/scene/movement/marmots/colony.test.ts
- scene/marmot-day / Щелчок по сурку => src/scene/drawing/marmots.test.ts
- scene/marmot-day / Описание цеха о сурках молчит => src/scene/drawing/marmots.test.ts
- scene/visitor-walk / Где появляется посетитель => src/scene/movement/visitor/walk.test.ts
- scene/visitor-walk / Гном проходит сквозь посетителя => src/scene/visitor-walk.test.ts
- scene/visitor-walk / Расстановка одинакова с прогулкой и без неё => src/scene/visitor-walk.test.ts
- scene/visitor-walk / Карточка останавливает посетителя => src/scene/movement/visitor/walk.test.ts
- scene/visitor-walk / Что останавливает посетителя => src/scene/movement/visitor/walk.test.ts
- scene/visitor-walk / Зал стал больше во время прогулки => src/scene/movement/visitor/walk.test.ts
- scene/visitor-walk / Размеры зала прежние => src/scene/movement/visitor/walk.test.ts
- scene/visitor-walk / Покачивание взгляда => src/scene/movement/visitor/walk.test.ts
- scene/visitor-steps / Клавиши шага => src/scene/movement/visitor/steps.test.ts
- scene/visitor-steps / Быстрый шаг => src/scene/movement/visitor/steps.test.ts
- scene/visitor-steps / Шаг наискосок не быстрее прямого => src/scene/movement/visitor/steps.test.ts
- scene/visitor-steps / Клавиши поворота => src/scene/movement/visitor/steps.test.ts
- scene/visitor-steps / Мышь поворачивает взгляд => src/scene/movement/visitor/steps.test.ts
- scene/visitor-steps / Взгляд не запрокидывается => src/scene/movement/visitor/steps.test.ts
- scene/visitor-steps / Обе кнопки мыши ведут вперёд => src/scene/movement/visitor/steps.test.ts
- scene/visitor-steps / Колёсико включает ход => src/scene/movement/visitor/steps.test.ts
- scene/visitor-steps / Что выключает ход от колёсика => src/scene/movement/visitor/steps.test.ts
- scene/visitor-steps / Прыжок на месте => src/scene/movement/visitor/steps.test.ts
- scene/visitor-steps / Прыжок на ходу => src/scene/movement/visitor/steps.test.ts
- scene/visitor-ground / Шаг на предмет без прыжка => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Прыжок на предмет => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Посетитель сходит с края => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Проход между предметами => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Стена не пускает => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Проём пускает на улицу => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Посетитель проходит под предметом => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Растение и корзина => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Куб везёт посетителя => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Гном снял куб из-под посетителя => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Куб наехал на посетителя => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Высокий предмет появился на месте посетителя => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Посетитель не проваливается => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Долгий кадр => src/scene/movement/visitor/ground.test.ts
- scene/visitor-ground / Сиденье и спинка дивана => src/scene/drawing/relief.test.ts
- scene/visitor-ground / Один зал в двух наборах => src/scene/visitor-walk.test.ts
- scene/visitor-ground / Новый предмет набора => src/scene/drawing/relief.test.ts
- scene/visitor-hint / Дальность подсказки => src/scene/movement/visitor/hint.test.ts
- scene/visitor-hint / Подсказка только о том, что впереди => src/scene/movement/visitor/hint.test.ts
- scene/visitor-hint / Из двух кубов выбран тот, на который смотрят => src/scene/movement/visitor/hint.test.ts
- scene/visitor-hint / Через стену подсказки нет => src/scene/movement/visitor/hint.test.ts
- scene/visitor-hint / Занятое место не предлагают => src/scene/movement/visitor/hint.test.ts
- scene/visitor-hint / Что делает клавиша F => src/scene/visitor-walk.test.ts
- scene/visitor-hint / Клавиша F без подсказки => src/scene/visitor-walk.test.ts
- scene/visitor-hint / Посетитель садится на диван => src/scene/movement/visitor/hint.test.ts
- scene/visitor-hint / Что поднимает сидящего => src/scene/movement/visitor/hint.test.ts
- scene/visitor-hint / Гном занял место посетителя => src/scene/visitor-walk.test.ts
- scene/visitor-hint / Сидящий посетитель не уменьшает число мест => src/scene/visitor-walk.test.ts
- scene/visitor-hint / Тексты подсказки => src/ui/workshop/walk-hint.test.tsx
- scene/visitor-hint / Нажатие на подсказку открывает карточку => src/ui/workshop/walk-hint.test.tsx
- scene/visitor-outdoors / Посетитель подходит к двери => src/scene/visitor-walk.test.ts
- scene/visitor-outdoors / Без прогулки дверь перед камерой не открывается => src/scene/visitor-walk.test.ts
- scene/visitor-outdoors / Дверь набора не открывается => src/scene/movement/visitor/outdoors.test.ts
- scene/visitor-outdoors / Спуск с крыльца => src/scene/movement/visitor/outdoors.test.ts
- scene/visitor-outdoors / Посетитель идёт по холму => src/scene/movement/visitor/outdoors.test.ts
- scene/visitor-outdoors / Вода по колено => src/scene/movement/visitor/outdoors.test.ts
- scene/visitor-outdoors / Крутой склон => src/scene/movement/visitor/outdoors.test.ts
- scene/visitor-outdoors / Край пейзажа => src/scene/movement/visitor/outdoors.test.ts
- scene/visitor-outdoors / Предметы на улице => src/scene/movement/visitor/outdoors.test.ts
- scene/visitor-outdoors / Путь от крыльца => src/scene/movement/visitor/reach.test.ts
- scene/visitor-marmots / Сурок встаёт столбиком => src/scene/movement/marmots/guest.test.ts
- scene/visitor-marmots / Кто занят своим делом => src/scene/movement/marmots/guest.test.ts
- scene/visitor-marmots / Без прогулки сурок не отвечает на камеру => src/scene/movement/marmots/guest.test.ts
- scene/visitor-marmots / Сурок убегает => src/scene/movement/marmots/guest.test.ts
- scene/visitor-marmots / Испуг держится до четырёх с половиной метров => src/scene/movement/marmots/guest.test.ts
- scene/visitor-marmots / После испуга сурок уходит в норку => src/scene/movement/marmots/guest.test.ts
- scene/camera / На прогулке видны все стены => src/scene/plan/hidden-walls.test.ts
- scene/camera / Потолок виден только на прогулке => src/scene/plan/hidden-walls.test.ts
- scene/camera / Угол обзора на прогулке => src/scene/camera-view.test.ts
- scene/fishing / Заброс клавишей => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Куда падает поплавок => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Двойной щелчок выбирает место => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / До воды не добросить => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Кто не может забросить => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Другое дело важнее удочки => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Сколько ждать поклёвку => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Долго не клюёт => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Удочку перебросили => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Удочку смотали => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Тень рыбы перед поклёвкой => src/scene/drawing/fishing.test.ts
- scene/fishing / Подсечка вовремя => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Рыба ушла => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Щелчок по поплавку раньше времени => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Рыба поймана => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Когда рыба срывается => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Рыба сорвалась => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Рыбу отпустили => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Что на крючке => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Шестерёнку вытащили => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Кто водится в озере => src/scene/catalog/repository-landscapes.test.ts
- scene/fishing / Вес в пределах вида => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Лёгкие попадаются чаще => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Длина по весу => src/scene/drawing/fishing.test.ts
- scene/fishing / Озера нет => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Что сматывает удочку => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Посетитель ушёл с рыбой на леске => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Конец прогулки во время рыбалки => src/scene/visitor-walk.test.ts
- scene/fishing / Вторая рыба названа без счёта => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Шестерёнка никуда не попадает => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Цех во время рыбалки => src/scene/visitor-walk.test.ts
- scene/fishing / Тексты рыбалки => src/ui/workshop/fishing-note.test.tsx
- scene/fishing / Названия рыбы нет на языке интерфейса => src/ui/workshop/fishing-note.test.tsx
- scene/fishing / Программа чтения находит сообщение рыбалки => src/ui/workshop/fishing-note.test.tsx
- scene/fishing / Одинаковый случай даёт одинаковую рыбалку => src/scene/movement/fishing/fishing.test.ts
- scene/fishing / Поклёвка без дрожания => src/scene/drawing/fishing.test.ts
- scene/fishing / Подсечка без брызг => src/scene/drawing/fishing.test.ts
- scene/fishing / Предметы рыбалки в двух наборах => src/scene/catalog/repository-sets.test.ts
- scene/fishing / Улов в простых фигурах => src/scene/drawing/fishing.test.ts
