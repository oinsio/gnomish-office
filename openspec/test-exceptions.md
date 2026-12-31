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
