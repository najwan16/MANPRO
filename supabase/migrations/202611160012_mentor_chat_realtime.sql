-- Enable Supabase Realtime for mentor conversation updates.
do $$
begin
  if not exists (
    select 1
    from pg_publication_rel pr
    join pg_publication p on p.oid=pr.prpubid
    join pg_class c on c.oid=pr.prrelid
    join pg_namespace n on n.oid=c.relnamespace
    where p.pubname='supabase_realtime'
      and n.nspname='public'
      and c.relname='mentoring_messages'
  ) then
    alter publication supabase_realtime add table public.mentoring_messages;
  end if;
  if not exists (
    select 1
    from pg_publication_rel pr
    join pg_publication p on p.oid=pr.prpubid
    join pg_class c on c.oid=pr.prrelid
    join pg_namespace n on n.oid=c.relnamespace
    where p.pubname='supabase_realtime'
      and n.nspname='public'
      and c.relname='mentoring_requests'
  ) then
    alter publication supabase_realtime add table public.mentoring_requests;
  end if;
end $$;

alter table public.mentoring_messages replica identity full;
alter table public.mentoring_requests replica identity full;
