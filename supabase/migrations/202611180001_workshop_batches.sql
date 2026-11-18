-- Workshop delivery layer. Partners are represented by simulation companies;
-- they do not receive accounts or write access to this schema.
create table if not exists public.workshop_batches (
  id text primary key,
  simulation_id text not null references public.simulations(id) on delete cascade,
  name text not null,
  start_date date not null,
  end_date date not null,
  capacity integer not null check (capacity > 0),
  group_required boolean not null default false,
  status text not null default 'open' check (status in ('draft','open','closed','completed')),
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table if not exists public.workshop_registrations (
  id uuid primary key default gen_random_uuid(),
  batch_id text not null references public.workshop_batches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'approved' check (status in ('pending','approved','rejected','cancelled')),
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  unique (batch_id, user_id)
);

create index if not exists workshop_batches_simulation_idx on public.workshop_batches(simulation_id, status, start_date);
create index if not exists workshop_registrations_user_idx on public.workshop_registrations(user_id, created_at desc);

alter table public.workshop_batches enable row level security;
alter table public.workshop_registrations enable row level security;
drop policy if exists "open batches are readable" on public.workshop_batches;
create policy "open batches are readable" on public.workshop_batches for select using (status = 'open');
drop policy if exists "users read own workshop registrations" on public.workshop_registrations;
create policy "users read own workshop registrations" on public.workshop_registrations for select using (auth.uid() = user_id);
revoke insert, update, delete on public.workshop_batches from anon, authenticated;
revoke insert, update, delete on public.workshop_registrations from anon, authenticated;
grant select on public.workshop_batches to anon, authenticated;
grant select on public.workshop_registrations to authenticated;

create or replace function public.register_for_workshop(p_simulation_id text, p_batch_id text)
returns public.workshop_registrations
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_batch public.workshop_batches;
  v_registration public.workshop_registrations;
  v_count integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select * into v_batch from public.workshop_batches
    where id = p_batch_id and simulation_id = p_simulation_id and status = 'open' for update;
  if not found then raise exception 'Batch tidak tersedia'; end if;
  if exists (select 1 from public.workshop_registrations where user_id = v_user_id and batch_id = p_batch_id and status in ('pending','approved')) then
    raise exception 'Kamu sudah mendaftar pada batch ini';
  end if;
  select count(*) into v_count from public.workshop_registrations where batch_id = p_batch_id and status in ('pending','approved');
  if v_count >= v_batch.capacity then raise exception 'Batch sudah penuh'; end if;
  insert into public.workshop_registrations(batch_id, user_id, status, approved_at)
    values (p_batch_id, v_user_id, 'approved', now()) returning * into v_registration;
  insert into public.simulation_entitlements(user_id, simulation_id, status)
    values (v_user_id, p_simulation_id, 'active')
    on conflict (user_id, simulation_id) do update set status = 'active';
  return v_registration;
end;
$$;
revoke execute on function public.register_for_workshop(text, text) from public, anon;
grant execute on function public.register_for_workshop(text, text) to authenticated;

-- Seed only batches whose simulation is already in the catalog.
insert into public.workshop_batches (id, simulation_id, name, start_date, end_date, capacity, group_required)
select v.id, v.simulation_id, v.name, v.start_date::date, v.end_date::date, v.capacity, v.group_required
from (values
  ('batch-frontend-01','frontend-developer','Frontend Developer · Batch 1','2027-01-05','2027-01-30',20,false),
  ('batch-frontend-02','frontend-developer','Frontend Developer · Batch 2','2027-02-05','2027-02-28',20,false),
  ('batch-backend-01','backend-api-team','Backend Engineer · Batch 1','2027-01-05','2027-01-30',3,true)
) as v(id, simulation_id, name, start_date, end_date, capacity, group_required)
where exists (select 1 from public.simulations s where s.id = v.simulation_id)
on conflict (id) do update set
  name = excluded.name, start_date = excluded.start_date, end_date = excluded.end_date,
  capacity = excluded.capacity, group_required = excluded.group_required;
