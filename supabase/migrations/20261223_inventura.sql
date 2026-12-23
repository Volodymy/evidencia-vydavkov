-- Inventúra (inventúrne hárky prevádzok)
create table if not exists public.inv_stock_sheets (
  id bigserial primary key,
  prevadzka text not null,
  datum date not null,
  title text,
  poznamka text,
  created_at timestamptz not null default now()
);
create table if not exists public.inv_stock_lines (
  id bigserial primary key,
  sheet_id bigint not null references public.inv_stock_sheets(id) on delete cascade,
  sort int not null default 0,
  section text not null,
  name text not null default '',
  unit text,
  qty numeric,          -- číslo (ak sa dá určiť)
  raw text,             -- ako je napísané na hárku (napr. "198+106=304", "84 ks", "—")
  note text
);
create index if not exists inv_stock_lines_sheet on public.inv_stock_lines(sheet_id, sort);
alter table public.inv_stock_sheets enable row level security;
alter table public.inv_stock_lines enable row level security;
drop policy if exists inv_stock_sheets_all on public.inv_stock_sheets;
create policy inv_stock_sheets_all on public.inv_stock_sheets for all to authenticated using (public.inv_is_member()) with check (public.inv_is_member());
drop policy if exists inv_stock_lines_all on public.inv_stock_lines;
create policy inv_stock_lines_all on public.inv_stock_lines for all to authenticated using (public.inv_is_member()) with check (public.inv_is_member());

grant select, insert, update, delete on public.inv_stock_sheets, public.inv_stock_lines to authenticated;
grant usage, select on sequence public.inv_stock_sheets_id_seq, public.inv_stock_lines_id_seq to authenticated;
