-- Repair migration for projects where 202610200006 was recorded as applied
-- before its parent simulation existed. The frontend can use its canonical
-- local task definitions when normalized task rows are absent, but the parent
-- catalog row is required for Supabase catalog hydration and foreign keys.
insert into public.simulation_companies (id, name, definition, updated_at)
values (
  'nusa',
  'PT Nusa Digital Solusi',
  '{"id":"nusa","name":"PT Nusa Digital Solusi","initials":"ND","desc":"Perusahaan teknologi ilustratif untuk studi kasus System Analyst.","color":"#e7efff"}'::jsonb,
  now()
)
on conflict (id) do nothing;

insert into public.simulations (id, company_id, role_name, title, price_idr, status, definition, updated_at)
values (
  'system-analyst',
  'nusa',
  'System Analyst',
  'Requirement Analysis & Validation',
  19000,
  'ready',
  '{"id":"system-analyst","company":"nusa","category":"Teknologi Informasi","role":"System Analyst","title":"Requirement Analysis & Validation","projectType":"individual","certificateScoreThreshold":70}'::jsonb,
  now()
)
on conflict (id) do update set
  company_id = excluded.company_id,
  role_name = excluded.role_name,
  title = excluded.title,
  price_idr = excluded.price_idr,
  status = excluded.status,
  definition = public.simulations.definition || excluded.definition,
  updated_at = now();
