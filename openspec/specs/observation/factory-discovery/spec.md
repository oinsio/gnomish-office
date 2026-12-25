# factory-discovery Specification

## Purpose

Описывает, какие фабрики приложение находит на компьютере и как узнаёт об изменениях. Человек видит свои фабрики без настройки.

## Requirements

### Requirement: Что считается фабрикой
Приложение должно (MUST) считать фабрикой каждую папку `projects/<проект>/serve/<имя экземпляра>` в каждом месте поиска. Фабрики с разной папкой фабрик, проектом или именем экземпляра должны (MUST) считаться разными. Файлы и папки, имя которых начинается с точки, фабриками не считаются. Скрытая фабрика и фабрика скрытого проекта найденными считаться не должны (MUST NOT).

**Implements**: FR6, BR3 of launch-app; BR1, BR2 of pipeline-and-hiding

#### Scenario: Три проекта с фабриками
- **GIVEN** в папке фабрик есть папка `projects/bakery/serve/default`
- **AND** в папке фабрик есть папка `projects/gnomish-factory/serve/default`
- **AND** в папке фабрик есть папка `projects/weather/serve/default`
- **WHEN** приложение ищет фабрики
- **THEN** найдена фабрика `default` проекта `bakery`
- **AND** найдена фабрика `default` проекта `gnomish-factory`
- **AND** найдена фабрика `default` проекта `weather`
- **AND** других фабрик не найдено

#### Scenario: Две фабрики одного проекта
- **GIVEN** в папке фабрик есть папка `projects/bakery/serve/default`
- **AND** в папке фабрик есть папка `projects/bakery/serve/second`
- **WHEN** приложение ищет фабрики
- **THEN** найдена фабрика `default` проекта `bakery`
- **AND** найдена фабрика `second` проекта `bakery`
- **AND** других фабрик не найдено

#### Scenario: Одинаковые имена в разных папках
- **GIVEN** среди мест поиска есть `/Users/anna/.gnomish` и `/Volumes/work/gnomish`
- **AND** в папке `/Users/anna/.gnomish` есть папка `projects/bakery/serve/default`
- **AND** в папке `/Volumes/work/gnomish` есть папка `projects/bakery/serve/default`
- **WHEN** приложение ищет фабрики
- **THEN** найдена фабрика `default` проекта `bakery` из папки `/Users/anna/.gnomish`
- **AND** найдена фабрика `default` проекта `bakery` из папки `/Volumes/work/gnomish`
- **AND** других фабрик не найдено

#### Scenario: Посторонние файлы
- **GIVEN** в папке фабрик есть папка `projects/bakery/serve/default`
- **AND** в папке фабрик есть файл `projects/bakery/serve/notes.txt`
- **AND** в папке фабрик есть папка `projects/bakery/serve/.cache`
- **WHEN** приложение ищет фабрики
- **THEN** найдена фабрика `default` проекта `bakery`
- **AND** других фабрик не найдено

#### Scenario: Скрытая фабрика не найдена
- **GIVEN** в папке фабрик есть папка `projects/bakery/serve/default`
- **AND** в папке фабрик есть папка `projects/old-shop/serve/default`
- **AND** человек раньше скрыл фабрику `old-shop`
- **WHEN** приложение ищет фабрики
- **THEN** найдена фабрика `default` проекта `bakery`
- **AND** других фабрик не найдено

#### Scenario: Скрыта фабрика только в одной папке фабрик
- **GIVEN** среди мест поиска есть `/Users/anna/.gnomish` и `/Volumes/work/gnomish`
- **AND** в папке `/Users/anna/.gnomish` есть папка `projects/bakery/serve/default`
- **AND** в папке `/Volumes/work/gnomish` есть папка `projects/bakery/serve/default`
- **AND** человек раньше скрыл фабрику `default` проекта `bakery` из папки `/Volumes/work/gnomish`
- **WHEN** приложение ищет фабрики
- **THEN** найдена фабрика `default` проекта `bakery` из папки `/Users/anna/.gnomish`
- **AND** других фабрик не найдено

### Requirement: Незапускавшийся проект
Если в папке проекта есть файл `project.yaml`, но нет ни одной фабрики, приложение должно (MUST) сообщать о проекте как о незапускавшемся. О скрытом проекте приложение так сообщать не должно (MUST NOT).

**Implements**: FR10 of launch-app; BR2 of pipeline-and-hiding

#### Scenario: Проект настроен, но фабрику не запускали
- **GIVEN** в папке фабрик есть файл `projects/new-shop/project.yaml`
- **AND** в папке фабрик нет папки `projects/new-shop/serve`
- **WHEN** приложение ищет фабрики
- **THEN** проект `new-shop` назван незапускавшимся
- **AND** фабрика проекта `new-shop` не найдена

#### Scenario: Фабрику проекта запустили впервые
- **GIVEN** проект `new-shop` назван незапускавшимся
- **WHEN** в папке фабрик появляется папка `projects/new-shop/serve/default`
- **THEN** найдена фабрика `default` проекта `new-shop`
- **AND** проект `new-shop` больше не назван незапускавшимся

#### Scenario: Скрытый проект не назван незапускавшимся
- **GIVEN** в папке фабрик есть файл `projects/new-shop/project.yaml`
- **AND** в папке фабрик нет папки `projects/new-shop/serve`
- **AND** человек раньше скрыл проект `new-shop`
- **WHEN** приложение ищет фабрики
- **THEN** проект `new-shop` больше не назван незапускавшимся
- **AND** фабрика проекта `new-shop` не найдена

### Requirement: Свежесть списка
Когда в месте поиска появилась или исчезла фабрика, открытая страница должна (MUST) показать это не позже чем через 2 секунды, без обновления страницы.

**Implements**: FR7, NFR-PE2 of launch-app

#### Scenario: Фабрика появилась при открытой странице
- **GIVEN** в списке фабрик есть `bakery`
- **WHEN** в папке фабрик появляется папка `projects/weather/serve/default`
- **THEN** не позже чем через 2 секунды в списке фабрик есть `bakery` и `weather`

#### Scenario: Фабрика исчезла при открытой странице
- **GIVEN** в списке фабрик есть `bakery` и `weather`
- **WHEN** из папки фабрик удаляют папку `projects/weather`
- **THEN** не позже чем через 2 секунды в списке фабрик есть только `bakery`

### Requirement: Недоступное место
Если место поиска нельзя прочитать, приложение должно (MUST) показать фабрики из остальных мест и назвать недоступное место вместе с причиной. Место, которое не ответило за 1 секунду, тоже считается недоступным.

**Implements**: NFR-RE1 of launch-app

#### Scenario: Внешний диск отключён
- **GIVEN** среди мест поиска есть `/Users/anna/.gnomish` и `/Volumes/work/gnomish`
- **AND** в папке `/Users/anna/.gnomish` есть фабрика `bakery`
- **WHEN** диск `/Volumes/work` отключают
- **THEN** в списке фабрик есть `bakery`
- **AND** рядом с местом `/Volumes/work/gnomish` написано, что папка не найдена

#### Scenario: Нет прав на чтение
- **GIVEN** среди мест поиска есть `/Users/anna/.gnomish` и `/Volumes/work/gnomish`
- **AND** в папке `/Users/anna/.gnomish` есть фабрика `bakery`
- **AND** папку `/Volumes/work/gnomish` запрещено читать
- **WHEN** приложение ищет фабрики
- **THEN** рядом с местом `/Volumes/work/gnomish` написано, что нет прав на чтение
- **AND** в списке фабрик есть `bakery`

#### Scenario: Диск не отвечает
- **GIVEN** среди мест поиска есть `/Users/anna/.gnomish` и `/Volumes/net/gnomish`
- **AND** в папке `/Users/anna/.gnomish` есть фабрика `bakery`
- **WHEN** диск `/Volumes/net` 1 секунду не отвечает на чтение
- **THEN** в списке фабрик есть `bakery`
- **AND** рядом с местом `/Volumes/net/gnomish` написано, что папка не отвечает

#### Scenario: Одна папка проекта не читается
- **GIVEN** в папке `/Users/anna/.gnomish` есть фабрика `bakery`
- **AND** папку `/Users/anna/.gnomish/projects/closed` запрещено читать
- **WHEN** приложение ищет фабрики
- **THEN** в списке фабрик есть `bakery`
- **AND** страница говорит, что папку `/Users/anna/.gnomish/projects/closed` не удалось прочитать

### Requirement: Папка фабрик остаётся нетронутой
Приложение не должно (MUST NOT) создавать, менять и удалять что-либо в местах поиска.

**Implements**: BR4 of launch-app

#### Scenario: Поиск ничего не меняет
- **GIVEN** найдены фабрики `bakery`, `gnomish-factory` и `weather`
- **AND** в папке `/Volumes/work/gnomish` есть папка `projects`
- **WHEN** человек выбирает фабрику `bakery`
- **AND** человек вводит путь `/Volumes/work/gnomish`
- **AND** человек убирает место `/Volumes/work/gnomish`
- **THEN** состав, содержимое и время изменения файлов и папок в папке фабрик прежние
