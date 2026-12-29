# law-reading Specification

## Purpose

Описывает, какие тексты закона приложение читает из Git клона для окна этапа, когда оно это делает и что происходит, если текст прочитать не удалось. Сам конвейер читает возможность `observation/pipeline-reading`.

## Requirements

### Requirement: Какие тексты закона читаются
Для этапа приложение должно (MUST) читать инструкцию работника, критерии каждой оценки и правила арбитра из тех файлов, которые называет файл этапа. Путь к файлу должен (MUST) считаться от папки закона `.gnomish`. Тексты должны (MUST) читаться из Git клона, из того же коммита, из которого прочитан конвейер. Файлы рабочей папки клона на тексты влиять не должны (MUST NOT).

**Implements**: FR7, BR1, NFR-FN1 of stage-instructions

#### Scenario: Тексты закона одного этапа
- **GIVEN** найдена фабрика `bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md` с текстом `Пиши тесты первыми`
- **AND** у этапа `implement` проекта `bakery` есть проверка вида `judge` с комментарием `Код соответствует спецификации` и критериями в файле `stages/implement/acceptance.md` с текстом `Каждое требование покрыто тестом`
- **AND** у этапа `implement` проекта `bakery` назначен арбитр с правилами в файле `stages/implement/decision-rules.md` с текстом `Выбирай самый простой вариант`
- **AND** открыт цех фабрики `bakery`
- **WHEN** человек открывает окно этапа `implement`
- **THEN** инструкция работника этапа `implement` фабрики `bakery` равна `Пиши тесты первыми`
- **AND** критерии оценки `Код соответствует спецификации` этапа `implement` фабрики `bakery` равны `Каждое требование покрыто тестом`
- **AND** правила арбитра этапа `implement` фабрики `bakery` равны `Выбирай самый простой вариант`

#### Scenario: Правка инструкции в рабочей папке без коммита
- **GIVEN** найдена фабрика `bakery`
- **AND** у проекта `bakery` зарегистрирован клон `/Users/anna/code/bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md` с текстом `Пиши тесты первыми`
- **AND** в рабочей папке клона `/Users/anna/code/bakery` файл `.gnomish/stages/implement/instructions.md` заменён текстом `Тесты не нужны`
- **AND** открыт цех фабрики `bakery`
- **WHEN** человек открывает окно этапа `implement`
- **THEN** инструкция работника этапа `implement` фабрики `bakery` равна `Пиши тесты первыми`

#### Scenario: Тексты из того же коммита, что и конвейер
- **GIVEN** найдена фабрика `bakery`
- **AND** у проекта `bakery` зарегистрирован клон `/Users/anna/code/bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md` с текстом `Пиши тесты первыми`
- **AND** открыт цех фабрики `bakery`
- **WHEN** человек открывает окно этапа `implement`
- **THEN** коммит закона в окне этапа совпадает с коммитом конвейера фабрики `bakery`

### Requirement: Закон читается, пока открыто окно
Приложение должно (MUST) читать тексты закона этапа только после того, как человек открыл окно этого этапа. Пока ни одно окно этапа не открыто, приложение не должно (MUST NOT) запускать Git ради текстов закона. Текст одного файла из одного коммита приложение должно (MUST) читать не больше одного раза, пока окно открыто.

**Implements**: FR7, NFR-CS1 of stage-instructions

#### Scenario: Окно закрыто
- **GIVEN** найдена фабрика `bakery`
- **AND** у проекта `bakery` зарегистрирован клон `/Users/anna/code/bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md` с текстом `Пиши тесты первыми`
- **WHEN** человек входит в цех фабрики `bakery`
- **THEN** приложение не читало из клона `/Users/anna/code/bakery` файл `.gnomish/stages/implement/instructions.md`

#### Scenario: Раздел развернули дважды
- **GIVEN** найдена фабрика `bakery`
- **AND** у проекта `bakery` зарегистрирован клон `/Users/anna/code/bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md` с текстом `Пиши тесты первыми`
- **AND** открыт цех фабрики `bakery`
- **AND** открыто окно этапа `implement`
- **WHEN** человек разворачивает раздел «Гном-работник»
- **AND** человек сворачивает раздел «Гном-работник»
- **AND** человек разворачивает раздел «Гном-работник»
- **THEN** приложение прочитало из клона `/Users/anna/code/bakery` файл `.gnomish/stages/implement/instructions.md` один раз

### Requirement: Текст закона не прочитан
Если текст закона прочитать не удалось, он должен (MUST) быть неизвестен, и приложение должно (MUST) назвать причину: файл этапа текст не называет, файла нет в коммите, путь выходит из папки закона, файл не является текстом, файл больше 1 000 000 байт или Git отказал. Отказ при чтении одного текста не должен (MUST NOT) мешать читать остальные тексты этапа.

**Implements**: FR13, BR2, NFR-RE1 of stage-instructions

#### Scenario: Причина, по которой текста нет
- **GIVEN** найдена фабрика `bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** <что не так с инструкцией работника этапа `implement` проекта `bakery`>
- **AND** открыт цех фабрики `bakery`
- **WHEN** человек открывает окно этапа `implement`
- **THEN** инструкция работника этапа `implement` фабрики `bakery` неизвестна по причине «<причина>»

| что не так с инструкцией работника этапа `implement` проекта `bakery` | причина |
|---|---|
| файл этапа `implement` проекта `bakery` не называет инструкцию работника | файл не назван |
| инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md`, которого нет в коммите | файла нет |
| инструкция работника этапа `implement` проекта `bakery` записана в файле `../README.md` | путь выходит из папки закона |
| инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/picture.png` с содержимым картинки | файл не текст |
| инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md` размером `1000001` байт | файл слишком велик |

#### Scenario: Один текст не мешает другим
- **GIVEN** найдена фабрика `bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md`, которого нет в коммите
- **AND** у этапа `implement` проекта `bakery` есть проверка вида `judge` с комментарием `Код соответствует спецификации` и критериями в файле `stages/implement/acceptance.md` с текстом `Каждое требование покрыто тестом`
- **AND** открыт цех фабрики `bakery`
- **WHEN** человек открывает окно этапа `implement`
- **THEN** инструкция работника этапа `implement` фабрики `bakery` неизвестна по причине «файла нет»
- **AND** критерии оценки `Код соответствует спецификации` этапа `implement` фабрики `bakery` равны `Каждое требование покрыто тестом`

#### Scenario: Git отказал при чтении текстов
- **GIVEN** найдена фабрика `bakery`
- **AND** у проекта `bakery` зарегистрирован клон `/Users/anna/code/bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md` с текстом `Пиши тесты первыми`
- **AND** открыт цех фабрики `bakery`
- **AND** Git в клоне `/Users/anna/code/bakery` завершается с ошибкой `fatal: bad object HEAD`
- **WHEN** человек открывает окно этапа `implement`
- **THEN** инструкция работника этапа `implement` фабрики `bakery` неизвестна по причине «Git отказал»
- **AND** в цехе по порядку стоят участки `specify`, `implement` и `deliver`

#### Scenario: Файл ровно на границе размера
- **GIVEN** найдена фабрика `bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md` размером `1000000` байт
- **AND** открыт цех фабрики `bakery`
- **WHEN** человек открывает окно этапа `implement`
- **THEN** инструкция работника этапа `implement` фабрики `bakery` известна

### Requirement: Какие пути в тексте ведут к файлу
В тексте закона приложение должно (MUST) находить пути к файлам проекта. Путём должен (MUST) считаться текст в обратных кавычках или адрес ссылки Markdown, в котором нет пробелов и по которому в коммите закона лежит файл, если считать путь от корня проекта. Знаки `./` в начале пути значения не имеют. Текст, по которому файла в коммите нет, путём считаться не должен (MUST NOT).

**Implements**: FR11, BR5 of stage-instructions

#### Scenario: Что считается путём
- **GIVEN** найдена фабрика `bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** в коммите закона проекта `bakery` есть файл `.claude/rules/tdd.md` с текстом `Сначала упавший тест`
- **AND** инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md` с текстом из файла `tests/fixtures/law/instructions-with-paths.md`
- **AND** открыт цех фабрики `bakery`
- **WHEN** человек открывает окно этапа `implement`
- **THEN** в инструкции работника этапа `implement` фабрики `bakery` текст `<текст>` <путь или нет>

| текст | путь или нет |
|---|---|
| .claude/rules/tdd.md | ведёт к файлу `.claude/rules/tdd.md` |
| ./.claude/rules/tdd.md | ведёт к файлу `.claude/rules/tdd.md` |
| tasks.md | к файлу не ведёт |
| pnpm test | к файлу не ведёт |
| ../../etc/passwd | к файлу не ведёт |

### Requirement: Файл по ссылке
Когда человек открыл файл по пути из текста закона, приложение должно (MUST) прочитать этот файл из того же коммита закона. О файле должно (MUST) быть известно, лежит ли он в папке закона. Файл, которого нет в коммите, который не является текстом или больше 1 000 000 байт, должен (MUST) быть неизвестен с причиной. Файлы рабочей папки клона и файлы вне клона приложение читать не должно (MUST NOT).

**Implements**: FR11, FR13, BR3, NFR-SE2 of stage-instructions

#### Scenario: Файл вне папки закона
- **GIVEN** найдена фабрика `bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** в коммите закона проекта `bakery` есть файл `.claude/rules/tdd.md` с текстом `Сначала упавший тест`
- **AND** инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md` с текстом из файла `tests/fixtures/law/instructions-with-paths.md`
- **AND** открыт цех фабрики `bakery`
- **AND** открыто окно этапа `implement`
- **WHEN** человек открывает файл `.claude/rules/tdd.md` из инструкции работника
- **THEN** текст файла `.claude/rules/tdd.md` в окне этапа равен `Сначала упавший тест`
- **AND** файл `.claude/rules/tdd.md` в окне этапа не входит в закон

#### Scenario: Файл в папке закона
- **GIVEN** найдена фабрика `bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** в коммите закона проекта `bakery` есть файл `.gnomish/stages/specify/handoff.md` с текстом `Что фабрика не может сделать сама`
- **AND** инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md` с текстом из файла `tests/fixtures/law/instructions-with-paths.md`
- **AND** открыт цех фабрики `bakery`
- **AND** открыто окно этапа `implement`
- **WHEN** человек открывает файл `.gnomish/stages/specify/handoff.md` из инструкции работника
- **THEN** текст файла `.gnomish/stages/specify/handoff.md` в окне этапа равен `Что фабрика не может сделать сама`
- **AND** файл `.gnomish/stages/specify/handoff.md` в окне этапа входит в закон

#### Scenario: Запрос файла, которого нет в коммите
- **GIVEN** найдена фабрика `bakery`
- **AND** у проекта `bakery` зарегистрирован клон `/Users/anna/code/bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** в рабочей папке клона `/Users/anna/code/bakery` есть файл `notes.md`, которого нет в коммите
- **WHEN** страница просит у приложения файл `notes.md` закона фабрики `bakery`
- **THEN** приложение отвечает, что файла нет
- **AND** приложение не читало файл `/Users/anna/code/bakery/notes.md`

#### Scenario: Запрос файла вне клона
- **GIVEN** найдена фабрика `bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **WHEN** страница просит у приложения файл `<путь>` закона фабрики `bakery`
- **THEN** приложение отвечает, что файла нет

| путь |
|---|
| ../secret.txt |
| /etc/passwd |
| .git/config |

### Requirement: Чтение закона не меняет клон
Чтение текстов закона и файлов по ссылке не должно (MUST NOT) ничего менять в клоне и не должно (MUST NOT) обращаться к сети.

**Implements**: NFR-SE2 of stage-instructions

#### Scenario: Клон после чтения закона
- **GIVEN** найдена фабрика `bakery`
- **AND** у проекта `bakery` зарегистрирован клон `/Users/anna/code/bakery`
- **AND** конвейер проекта `bakery` состоит из этапов `specify`, `implement` и `deliver`
- **AND** инструкция работника этапа `implement` проекта `bakery` записана в файле `stages/implement/instructions.md` с текстом `Пиши тесты первыми`
- **AND** открыт цех фабрики `bakery`
- **WHEN** человек открывает окно этапа `implement`
- **THEN** инструкция работника этапа `implement` фабрики `bakery` равна `Пиши тесты первыми`
- **AND** состав, содержимое и время изменения файлов и папок в клоне `/Users/anna/code/bakery` прежние
- **AND** Git в клоне фабрики `bakery` запускался только с командами, которые читают хранилище
- **AND** Git в клоне фабрики `bakery` не обращался к сети
