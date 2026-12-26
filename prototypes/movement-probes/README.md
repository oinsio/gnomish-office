# Пробы движения в цехе

Это одноразовые пробы для изменения `tasks-and-workers`. Они отвечают на два открытых вопроса: держит ли сцена 30 кадров в секунду с 50 гномами и 100 кубами (вопрос Q1) и доходят ли гномы до мест по правилу уступания (вопрос Q2). Тестов здесь нет. Код в приложение не переносится.

План цеха строит настоящая функция `buildFloorPlan`. Мест работника, мест на полу, мест подхода, мест ожидания, двери и размеров предметов в плане ещё нет, поэтому `probe-plan.ts` придумывает их сам.

## Скорость рисования

Сначала запусти сервер, он отдаёт файлы и план:

```sh
node prototypes/movement-probes/server.ts
```

Страница `http://127.0.0.1:5199/prototypes/movement-probes/fps.html?gnomes=50&shadows=static&anim=all` строит цех 10 этапов на 100 задач и показывает числа после 12 секунд. Параметры описаны в начале `fps.js`.

Все варианты подряд меряет Chromium из Playwright:

```sh
node prototypes/movement-probes/measure-fps.ts <папка для отчёта> [unlimited] [dpr1]
```

Ключ `unlimited` снимает предел кадров частотой экрана, а `dpr1` рисует без Retina.

## Правило уступания

Симуляция идёт без браузера:

```sh
node prototypes/movement-probes/run-walk.ts <папка для отчёта> runs=30 sweep trace
```

Она пишет `walk-report.json` с числами и `walk-traces.json` с записями трёх трудных прогонов. Записи показывает страница `walk-view.html`. Для неё сервер запускают с папкой отчёта:

```sh
PROBE_DATA=<папка для отчёта> node prototypes/movement-probes/server.ts
```

Потом открой `http://127.0.0.1:5199/prototypes/movement-probes/walk-view.html?play=1`. Пробел останавливает и запускает показ. Кадры из этих записей снимает `node prototypes/movement-probes/snap-walk.ts <папка>`.
