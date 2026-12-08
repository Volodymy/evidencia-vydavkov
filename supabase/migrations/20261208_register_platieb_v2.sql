-- Register platieb v2: stĺpce J/K ako text, import histórie z Excelu, pamäť dodávateľov podľa názvu
alter table public.inv_invoices
  add column if not exists druh_platby text,
  add column if not exists polozka text,
  add column if not exists zdroj text;           -- 'import' = riadok z pôvodného Excelu

alter table public.inv_suppliers
  add column if not exists druh_platby text,
  add column if not exists polozka text;
alter table public.inv_suppliers alter column ico drop not null;   -- história z registra nemá IČO

create index if not exists inv_invoices_uhrada_idx on public.inv_invoices (uhrada);
create index if not exists inv_invoices_cislo_idx on public.inv_invoices (cislo_dokladu);
create index if not exists inv_invoices_vs_idx on public.inv_invoices (vs);

notify pgrst, 'reload schema';
