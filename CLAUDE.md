# CLAUDE.md

## Стиль роботи
- Відповідай коротко, українською, без зайвих пояснень і повторів.
- Не переказуй код і вивід команд, якщо не просять. Давай лише висновок.

## Економія токенів
- `index.html` великий (~80 KB): не читай його цілком. Шукай потрібне через grep і читай лише потрібні рядки.
- Не читай `vendor/` (мініфіковані бібліотеки supabase.js, exceljs).
- Не запускай субагентів без прямого прохання.
- Не перечитуй файл після редагування.

## Проєкт
Evidencia výdavkov: сканування фактур → облік витрат (prevádzky Slnečnice, Nivy, Nitra) і register platieb.
- Frontend: один файл `index.html` (GitHub Pages з гілки `main`), без збірки і без тестів.
- Backend: Supabase (база, storage, edge function `supabase/functions/inv-extract`).
- Міграції БД: `supabase/migrations/*.sql` (виконуються вручну в Supabase → SQL Editor).
- Інтерфейс і тексти для користувача: словацькою/українською, як у наявному коді.

## Стан і журнал (agents-os)
- Що зараз — `STATE.md` (до 40 рядків, правити лише точково через Edit). Зроблене — рядком у `HISTORY.md`: `python3 .claude/hooks/agents-os/state.py add "done: ..."`.
