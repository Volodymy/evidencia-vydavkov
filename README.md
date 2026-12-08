# Evidencia výdavkov

Skenovanie faktúr → evidencia (Slnečnice, Nivy, Nitra) a register platieb.

- Frontend: `index.html` (GitHub Pages)
- Backend: Supabase (databáza, storage, edge function `supabase/functions/inv-extract`)

## Оновлення 08.12.2026 — реєстр за логікою «S7 s.r.o. register platieb 2026»

Перед першим запуском нової версії виконайте в Supabase → SQL Editor файл
`supabase/migrations/20261208_register_platieb_v2.sql`.

- Реєстр складається з щотижневих блоків платб «S7 s.r.o. d.m.yyyy». Дата платби стоїть у колонці Data першого рядка блоку.
- Excel вивантажується у вашому форматі: аркуш з назвою дати останньої платби, колонки A–N, кольори prevádzok і аркуш Directory.
- Prevádzky: Slnečnice, Nivy, Nitra/Promenáda, Nitra, Nivy/Slnečnice (спільні витрати), Admin.
- Druh platby та Item зберігаються текстом, як у вашій таблиці.
- Імпорт історії: «Налаштування» → «Імпортувати Excel». Постачальники запам'ятовуються за IČO або за назвою.
