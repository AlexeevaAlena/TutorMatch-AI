# Архитектура
```mermaid
flowchart TD
 A[On form submission] --> B[Prepare] --> C[Payment] --> D[If]
 D -->|true| E[Database] --> F[Filter Database] --> G[Rank Candidates] --> H[Compact Data] --> I[Basic LLM Chain] --> J[Report] --> K[Results]
 D -->|false| L[Cancel]
 M[Groq Chat Model] -.-> I
```
13 узлов. Prepare валидирует анкету и цену услуги. Database содержит снимок Excel. Filter Database фильтрует класс/экзамен, проверяет упоминания предметов и рассчитывает пакетные цены Сотки/PARTA. Rank Candidates сортирует по ценовым категориям и мягким критериям (+1 за совпадение), оставляет до пяти школ по одному тарифу. Compact Data сокращает вход. Basic LLM Chain формирует шесть разделов. Report экранирует HTML и преобразует Markdown, Results показывает результат. Cancel завершает отказ. Ранжирование — техническое решение для лимита Groq, не исходное требование проекта.
