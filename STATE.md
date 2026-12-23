# Стан evidencia-vydavkov
Тут лише «зараз», не довше 40 рядків. Зроблене — рядком у журнал HISTORY.md: `python3 .claude/hooks/agents-os/state.py add "done: ..."`.

## Зараз
- Застосунок працює: сканування фактур (edge function `inv-extract`, Claude Opus 5.5) і register platieb для S7 s.r.o.
- Остання велика зміна: модуль Inventúra (міграція `20261223_inventura.sql`, вкладка «Inventúra»); перший hárok Frango Nivy 30.09.2026.

## Наступний крок
1. Немає запланованих задач.

## Рішення в силі
- `inv-extract` лишається на Opus 5.5 з effort low: при ~3 фактурах на місяць оптимізація моделі не окупається.
- Плагін token-optimizer у цьому проєкті вимкнено (ліцензія не покриває роботу для S7).

## Відкриті проблеми
- Немає.
