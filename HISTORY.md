# Журнал evidencia-vydavkov

Лише дописувати, один рядок на подію: "- YYYY-MM-DD HH:MM · <агент> · <гілка> · done|decision|problem|dropped: ...". Команда: `python3 .claude/hooks/agents-os/state.py add "done: ..."`.

- 2026-12-13 23:07 · claude · claude/token-optimization · done: підключено agents-os (STATE.md, HISTORY.md, хуки в .claude/hooks/agents-os)
- 2026-12-21 21:48 · claude · main · done: register guard — bulk pay won't move already-paid invoices without confirm; chkAll selects only unpaid; DB check of batches pending (Supabase connector points to FAT org)
- 2026-12-21 21:55 · claude · main · done: register — 15.12 invoices (due<=19.12) moved to payment 16.12 (38 FA), deleted Bidfood dobropis -35; single save asks before saving negative invoice
- 2026-12-21 22:02 · claude · main · done: payment 23.12 block; new invoices now default to next Wednesday payment on save (note if due later than that Saturday)
- 2026-12-21 22:09 · claude · main · done: Add tab has 'Platba (streda)' picker — new invoices go to chosen Wednesday (remembered, snapped to Wednesday)
- 2026-12-21 22:14 · claude · main · done: payment Wednesday now from due date (Sun–Sat week: due 20–26.12→23.12, 27.12–2.1→30.12; overdue/none→nearest); picker removed; EU Poultry 262016112 moved to 30.12
- 2026-12-22 17:42 · claude · main · done: docs/copilot-prompt.md — standalone prompt for MS Copilot replicating CRM rules (prevádzka, tables, Wednesday payment, notes, Excel layout)
- 2026-12-22 17:44 · claude · main · done: export/S7_CRM_Copilot_2026-12-22.zip — code + DB data (xlsx/json, 1295 FA) + Copilot start instructions; export/ gitignored (business data)
- 2026-12-22 17:50 · claude · main · done: Copilot package as separate files (docx instructions+rules, xlsx data, txt code) instead of zip
- 2026-12-23 20:41 · claude · main · done: Inventúra module — tables inv_stock_sheets/lines (migration 20261223_inventura.sql applied), tab with edit/new sheet (copies items)/Excel export; Frango Nivy 30.09.2026 sheet transcribed from photos (174 rows)
- 2026-12-23 20:46 · claude · main · done: Inventúra moved into Table tab (catTabs «📦 Inventúra»), nav button opens it; fixed missing GRANTs on inv_stock_* (sheet was invisible)
- 2026-12-23 20:55 · claude · main · done: Inventúra — folders per prevádzka (Slnečnice/Nivy/Nitra CK/Nitra P) and «📷 Сканувати лист» via new edge function stock-extract (v1, Opus 5.5 effort medium, multi-page, uncertain rows ⚠ yellow)
- 2026-12-23 21:10 · claude · main · done: removed top nav «Inventúra» button; inventory only in Таблиця → 📦 Inventúra
- 2026-12-23 21:24 · claude · main · done: stock-extract v2 — scan each page as separate parallel request (4 pages in one call hit 150s limit, 546); sections continue across pages client-side
- 2026-12-23 21:41 · claude · main · done: security audit — RLS ok on all inv_* (member-only), buckets private, functions JWT+member check; removed API-key prefix from inv-extract error (v9)
- 2026-12-23 22:27 · claude · main · done: Supabase Auth hardened by user — min password length 8, secure password change on (leaked-password check needs Pro, not enabled)
