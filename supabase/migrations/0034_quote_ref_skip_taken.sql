-- 0034: P0 fix found during Stage 1 testing (2026-11-22). Function replacement only — no row is changed.
-- Problem: quote_ref_counters.counter was 42 while TSA-2026-0043 … 0119 had already been inserted with
-- explicit references by ops scripts. Every public quote request (homepage booking form, recovery form →
-- request_quotation RPC) got TSA-2026-0043, hit the unique index and failed with
-- "Could not save your request". The trigger now advances past any reference that already exists.
-- Explicitly supplied references (ops scripts) are still respected unchanged.
create or replace function public.generate_quote_reference()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year int := extract(year from now())::int;
  v_counter int;
  v_ref text;
  v_tries int := 0;
begin
  if new.quote_reference is null or new.quote_reference = '' then
    loop
      insert into public.quote_ref_counters (year, counter)
      values (v_year, 1)
      on conflict (year) do update set counter = quote_ref_counters.counter + 1
      returning counter into v_counter;
      v_ref := 'TSA-' || v_year || '-' || lpad(v_counter::text, 4, '0');
      exit when not exists (select 1 from public.quotations where quote_reference = v_ref);
      v_tries := v_tries + 1;
      if v_tries > 10000 then
        raise exception 'generate_quote_reference: no free reference found';
      end if;
    end loop;
    new.quote_reference := v_ref;
  end if;
  return new;
end $$;

-- Move the counter past the highest reference already used this year so new public references continue
-- after the existing ones (0120+) instead of re-using gaps that may already appear on PDFs/folders.
-- Only the counter row changes; GREATEST() means it can never move backwards.
update public.quote_ref_counters c
   set counter = greatest(c.counter, m.mx)
  from (select max(substring(quote_reference from '^TSA-2026-(\d+)$')::int) mx
          from public.quotations where quote_reference ~ '^TSA-2026-\d+$') m
 where c.year = 2026 and m.mx is not null;
