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
