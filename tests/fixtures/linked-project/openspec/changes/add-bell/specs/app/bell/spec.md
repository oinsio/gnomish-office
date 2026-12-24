# Колокольчик

## ADDED Requirements

### Requirement: Звонок о готовой задаче
Гном должен (MUST) позвонить один раз, когда задача готова.

**Implements**: FR1, BR1 of add-bell

#### Scenario: Гном звонит в колокольчик
- **WHEN** задача готова
- **THEN** гном звонит

### Requirement: Громкость звонка
Человек должен (MUST) менять громкость звонка.

**Implements**: FR2 of add-bell

#### Scenario: Тихий звонок
- **WHEN** человек убавляет громкость
- **THEN** гном звонит тише
