# Поиск фабрик

## MODIFIED Requirements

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
