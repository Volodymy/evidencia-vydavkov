# Журнал evidencia-vydavkov

Лише дописувати, один рядок на подію: "- YYYY-MM-DD HH:MM · <агент> · <гілка> · done|decision|problem|dropped: ...". Команда: `python3 .claude/hooks/agents-os/state.py add "done: ..."`.

- 2026-12-13 23:07 · claude · claude/token-optimization · done: підключено agents-os (STATE.md, HISTORY.md, хуки в .claude/hooks/agents-os)
- 2026-12-21 21:48 · claude · main · done: register guard — bulk pay won't move already-paid invoices without confirm; chkAll selects only unpaid; DB check of batches pending (Supabase connector points to FAT org)
