# Кубы задач

## ADDED Requirements

### Requirement: Слова о сработавшем переходе
В строке для программы чтения с экрана о задаче в работе, которая пришла на свой этап по правилу перехода, последними должны (MUST) стоять слова «пришла по сигналу <имя сигнала>». На английском это «came by signal <имя сигнала>». Имя сигнала не переводится. У задачи, сработавший переход которой неизвестен, и у ждущей задачи таких слов быть не должно (MUST NOT).

**Implements**: UX12, NFR-AC2, NFR-LO2 of conveyor-belt

#### Scenario: Слова о переходе после слов о ходе этапа
- **GIVEN** найдена фабрика `bakery`
- **AND** снимок фабрики `bakery` записан 10 секунд назад с состоянием `running`
- **AND** конвейер проекта `bakery` состоит из этапов `plan`, `implement` и `review`
- **AND** у проекта `bakery` есть боковой этап `revise-plan` с выходом на `implement`
- **AND** у этапа `implement` проекта `bakery` есть правило перехода `plan-invalid` на этап `revise-plan` от `stage`
- **AND** фабрика `bakery` ведёт задачу `github:anna/bakery#170` на этапе `revise-plan`
- **AND** в текстовом журнале фабрики `bakery` записано, что задача `github:anna/bakery#170` перешла с этапа `implement` на этап `revise-plan` по сигналу `plan-invalid` от `stage`
- **AND** открыта фабрика `bakery`
- **WHEN** человек входит в цех
- **THEN** программа чтения с экрана находит в цехе текст «Задача 170: боковой участок revise-plan, гном работает у верстака, пришла по сигналу plan-invalid»

#### Scenario: Задача ушла с этапа, на который пришла по сигналу
- **GIVEN** найдена фабрика `bakery`
- **AND** снимок фабрики `bakery` записан 10 секунд назад с состоянием `running`
- **AND** конвейер проекта `bakery` состоит из этапов `plan`, `implement` и `review`
- **AND** у этапа `review` проекта `bakery` есть правило перехода `needs-revision` на этап `implement` от `stage`
- **AND** фабрика `bakery` ведёт задачу `github:anna/bakery#170` на этапе `review`
- **AND** в текстовом журнале фабрики `bakery` записано, что задача `github:anna/bakery#170` перешла с этапа `review` на этап `implement` по сигналу `needs-revision` от `stage`
- **AND** открыта фабрика `bakery`
- **WHEN** человек входит в цех
- **THEN** программа чтения с экрана находит в цехе текст «Задача 170: участок 3. review, гном работает у верстака»
- **AND** программа чтения с экрана не находит в цехе текст «пришла по сигналу»

#### Scenario: Слова о переходе на английском
- **GIVEN** найдена фабрика `bakery`
- **AND** снимок фабрики `bakery` записан 10 секунд назад с состоянием `running`
- **AND** конвейер проекта `bakery` состоит из этапов `plan`, `implement` и `review`
- **AND** у этапа `review` проекта `bakery` есть правило перехода `needs-revision` на этап `implement` от `stage`
- **AND** фабрика `bakery` ведёт задачу `github:anna/bakery#170` на этапе `implement`
- **AND** в текстовом журнале фабрики `bakery` записано, что задача `github:anna/bakery#170` перешла с этапа `review` на этап `implement` по сигналу `needs-revision` от `stage`
- **AND** интерфейс на языке `en`
- **AND** открыта фабрика `bakery`
- **WHEN** человек входит в цех
- **THEN** программа чтения с экрана находит в цехе текст «came by signal needs-revision»
