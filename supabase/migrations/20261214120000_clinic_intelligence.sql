-- Clinic intelligence (Dr Schoeman, 5 December 2026): the clinic's own library, an AI assistant that
-- answers from the record with its sources, outcomes from patients who agreed to anonymised research,
-- and environmental data for the area each consenting patient lives in.
--
--   1. The library: the clinic's protocols, guides, example letters and research notes. The whole team
--      reads it; doctors and admins keep it. Archived, never deleted.
--   2. A log of every use of the AI assistant: who, for which patient (if one), what kind. Never the
--      question or the answer.
--   3. Lookups across patients for the assistant: only patients the person can open.
--   4. Research outcomes: only patients whose latest choice on "Anonymised research" is yes, with no
--      names, and no figure shown for fewer than five patients.
--   5. Environmental data: a new consent, and daily readings stored by postcode area (the first half
--      of the postcode), so nobody's address leaves Clinic Hub.

-- 1. The library ---------------------------------------------------------------------------------------

create table public.library_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  kind text not null default 'protocol' check (kind in ('protocol', 'guide', 'example_letter', 'research', 'other')),
  body text not null check (char_length(btrim(body)) between 1 and 200000),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  source text check (char_length(source) <= 500),
  use_for_ai boolean not null default true,
  added_by uuid not null references public.staff_profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
comment on table public.library_documents is 'The clinic''s own knowledge: protocols, guides, example letters (with patient details removed) and research notes. The AI assistant draws on those marked use_for_ai.';
comment on column public.library_documents.source is 'Where it comes from: a paper''s reference or link, or who wrote it.';
create index library_documents_added_by_idx on public.library_documents (added_by);
create trigger library_documents_set_updated_at before update on public.library_documents
  for each row execute function private.set_updated_at();
create trigger library_documents_write_audit_log after insert or update or delete on public.library_documents
  for each row execute function private.write_audit_log();

alter table public.library_documents enable row level security;
alter table public.library_documents force row level security;
revoke all on table public.library_documents from public, anon, authenticated, service_role;
grant select on public.library_documents to authenticated;
grant insert (title, kind, body, tags, source, use_for_ai, added_by) on public.library_documents to authenticated;
grant update (title, kind, body, tags, source, use_for_ai, archived_at) on public.library_documents to authenticated;

create policy "The team reads the library" on public.library_documents
  for select to authenticated
  using (private.my_staff_id() is not null);
create policy "Doctors and admins add to the library" on public.library_documents
  for insert to authenticated
  with check (
    ((select private.has_role('doctor')) or (select private.has_role('admin')))
    and added_by = (select private.my_staff_id())
  );
create policy "Doctors and admins change or archive library documents" on public.library_documents
  for update to authenticated
  using ((select private.has_role('doctor')) or (select private.has_role('admin')))
  with check ((select private.has_role('doctor')) or (select private.has_role('admin')));

-- 2. Every use of the assistant, logged ---------------------------------------------------------------

create function private.log_ai_use(_kind text, _patient uuid, _model text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  role_held public.app_role;
begin
  if actor is null or private.my_staff_id() is null then
    raise exception 'Only the clinic team uses the assistant.' using errcode = '42501';
  end if;
  if _kind not in ('ask_record', 'ask_panel', 'ask_library', 'suggest_follow_up') then
    raise exception 'That is not a use of the assistant.' using errcode = '22023';
  end if;
  if _kind <> 'ask_library' and not private.is_clinician() then
    raise exception 'Only doctors, nurses and longevity coaches ask about patients.' using errcode = '42501';
  end if;
  if _patient is not null and not private.in_scope(_patient) then
    raise exception 'You cannot open this record.' using errcode = '42501';
  end if;
  select r.role into role_held from public.user_roles r
  where r.user_id = actor and r.role in ('doctor', 'nurse', 'pa', 'health_coach', 'admin')
  order by array_position(array['doctor', 'nurse', 'pa', 'health_coach', 'admin']::public.app_role[], r.role) limit 1;
  insert into public.audit_log (actor_id, actor_role, action, entity, entity_id, metadata)
  values (actor, role_held, 'asked_assistant', case when _patient is null then 'clinic' else 'patient_profiles' end, _patient,
    jsonb_build_object('kind', _kind, 'service', 'anthropic', 'model', left(coalesce(_model, ''), 60)));
end;
$$;
create function public.log_ai_use(_kind text, _patient uuid, _model text)
returns void language sql security invoker set search_path = ''
as $$ select private.log_ai_use(_kind, _patient, _model); $$;


-- A search term taken literally: % and _ match themselves, and at least two characters.
create function private.like_term(_term text)
returns text
language sql
immutable
set search_path = ''
as $$ select replace(replace(replace(btrim(coalesce(_term, '')), '\', '\\'), '%', '\%'), '_', '\_'); $$;

-- The clinicians who use the assistant on records: doctors, nurses and longevity coaches.
create function private.is_clinician()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select private.my_staff_id() is not null and ((select private.has_role('doctor')) or (select private.has_role('nurse')) or (select private.has_role('health_coach'))); $$;

-- Each lookup across patients is logged: who, which lookup. Never the term.
create function private.log_panel_lookup(_lookup text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_log (actor_id, action, entity, metadata)
  values ((select auth.uid()), 'looked_across_patients', 'clinic', jsonb_build_object('lookup', _lookup));
$$;

-- 3. Lookups across patients, for the assistant --------------------------------------------------------

-- The latest numeric result for a marker (by name or code), within a range, for each patient this
-- person can open.
create function private.panel_latest_marker(_marker text, _min numeric, _max numeric)
returns table (patient_id uuid, patient_name text, clinic_ref text, marker text, value numeric, unit text, sampled_on date)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not private.is_clinician() then
    raise exception 'Only doctors, nurses and longevity coaches look across patients.' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(_marker, ''))) < 2 then
    raise exception 'Name the marker.' using errcode = '22023';
  end if;
  perform private.log_panel_lookup('marker');
  return query
  select x.patient_id, x.patient_name, x.clinic_ref, x.marker, x.value, x.unit, x.sampled_on
  from (
    select distinct on (r.patient_id) r.patient_id, p.first_name || ' ' || p.last_name as patient_name, p.clinic_ref,
      m.name as marker, r.value_numeric as value, coalesce(r.unit, m.unit) as unit,
      coalesce(l.sample_date, l.received_at::date) as sampled_on
    from public.results r
    join public.markers m on m.id = r.marker_id
    join public.lab_reports l on l.id = r.lab_report_id
    join public.patient_profiles p on p.id = r.patient_id and p.archived_at is null
    where (m.name ilike '%' || private.like_term(_marker) || '%' or m.code ilike private.like_term(_marker))
      and r.value_numeric is not null
      and private.in_scope(r.patient_id)
    order by r.patient_id, coalesce(l.sample_date, l.received_at::date) desc
  ) x
  where (_min is null or x.value >= _min) and (_max is null or x.value <= _max)
  order by x.sampled_on desc
  limit 200;
end;
$$;

-- Patients taking a medicine or supplement now, by name.
create function private.panel_on_medicine(_name text)
returns table (patient_id uuid, patient_name text, clinic_ref text, medicine text, dose text, kind text, started_on date)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_clinician() then
    raise exception 'Only doctors, nurses and longevity coaches look across patients.' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(_name, ''))) < 2 then
    raise exception 'Name the medicine.' using errcode = '22023';
  end if;
  perform private.log_panel_lookup('medicine');
  return query
  select p.id, p.first_name || ' ' || p.last_name, p.clinic_ref, md.name, md.dose, md.kind::text, md.start_date
  from public.medications md
  join public.patient_profiles p on p.id = md.patient_id and p.archived_at is null
  where md.name ilike '%' || private.like_term(_name) || '%' and md.status = 'active' and md.archived_at is null
    and private.in_scope(md.patient_id)
  order by md.start_date desc
  limit 200;
end;
$$;

-- Patients with a diagnosis, by its label or ICD-10 code.
create function private.panel_with_diagnosis(_label text)
returns table (patient_id uuid, patient_name text, clinic_ref text, diagnosis text, status text, diagnosed_on date)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_clinician() then
    raise exception 'Only doctors, nurses and longevity coaches look across patients.' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(_label, ''))) < 2 then
    raise exception 'Name the diagnosis.' using errcode = '22023';
  end if;
  perform private.log_panel_lookup('diagnosis');
  return query
  select p.id, p.first_name || ' ' || p.last_name, p.clinic_ref, d.label, d.status::text, d.diagnosed_on
  from public.diagnoses d
  join public.patient_profiles p on p.id = d.patient_id and p.archived_at is null
  where (d.label ilike '%' || private.like_term(_label) || '%' or d.icd10_code ilike private.like_term(_label) || '%') and d.archived_at is null
    and private.in_scope(d.patient_id)
  order by d.diagnosed_on desc nulls last
  limit 200;
end;
$$;

create function public.panel_latest_marker(_marker text, _min numeric, _max numeric)
returns table (patient_id uuid, patient_name text, clinic_ref text, marker text, value numeric, unit text, sampled_on date)
language sql stable security invoker set search_path = ''
as $$ select * from private.panel_latest_marker(_marker, _min, _max); $$;
create function public.panel_on_medicine(_name text)
returns table (patient_id uuid, patient_name text, clinic_ref text, medicine text, dose text, kind text, started_on date)
language sql stable security invoker set search_path = ''
as $$ select * from private.panel_on_medicine(_name); $$;
create function public.panel_with_diagnosis(_label text)
returns table (patient_id uuid, patient_name text, clinic_ref text, diagnosis text, status text, diagnosed_on date)
language sql stable security invoker set search_path = ''
as $$ select * from private.panel_with_diagnosis(_label); $$;

-- 4. Research outcomes ---------------------------------------------------------------------------------

-- The patient's latest choice on anonymised research.
create function private.has_research_consent(_patient uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select c.granted from public.consents c
    where c.patient_id = _patient and c.consent_type::text = 'research'
    order by c.changed_at desc, c.created_at desc limit 1
  ), false);
$$;

-- For doctors and admins: how a marker moved after patients started a medicine or supplement. For each
-- consenting patient, the start is their first record of it; the baseline is their latest result in
-- the six months before; the follow-ups are the results nearest three and six months after. Averages
-- only, no patient named, and no figure for fewer than five patients.
create function private.research_outcomes(_medicine text, _marker text)
returns table (timepoint text, patients integer, average_value numeric, average_change numeric, unit text)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not ((select private.has_role('doctor')) or (select private.has_role('admin'))) or private.my_staff_id() is null then
    raise exception 'Only doctors and admins see research outcomes.' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(_medicine, ''))) < 3 or char_length(btrim(coalesce(_marker, ''))) < 2 then
    raise exception 'Name a medicine and a marker.' using errcode = '22023';
  end if;
  perform private.log_panel_lookup('research');
  return query
  with starts as (
    select md.patient_id, min(md.start_date) as started
    from public.medications md
    join public.patient_profiles pp on pp.id = md.patient_id and pp.archived_at is null
    where md.name ilike '%' || private.like_term(_medicine) || '%' and md.archived_at is null
      and private.has_research_consent(md.patient_id) and private.in_scope(md.patient_id)
    group by md.patient_id
  ),
  readings as (
    select r.patient_id, r.value_numeric as value, coalesce(r.unit, m.unit) as unit,
      coalesce(l.sample_date, l.received_at::date) as on_day
    from public.results r
    join public.markers m on m.id = r.marker_id
    join public.lab_reports l on l.id = r.lab_report_id
    where (m.name ilike '%' || private.like_term(_marker) || '%' or m.code ilike private.like_term(_marker)) and r.value_numeric is not null
      -- Only results a doctor has signed off.
      and l.status in ('reviewed', 'released')
  ),
  base as (
    select distinct on (s.patient_id) s.patient_id, s.started, rd.value, rd.unit
    from starts s join readings rd on rd.patient_id = s.patient_id
    where rd.on_day between s.started - 180 and s.started
    order by s.patient_id, rd.on_day desc
  ),
  points as (
    select 'Before'::text as timepoint, b.patient_id, b.value, 0::numeric as change, b.unit from base b
    union all
    select x.timepoint, x.patient_id, x.value, x.value - x.base_value, x.unit from (
      select distinct on (b.patient_id, t.label) t.label as timepoint, b.patient_id, rd.value, b.value as base_value, rd.unit
      from base b
      cross join (values ('About 3 months', 45, 135, 90), ('About 6 months', 136, 270, 180)) as t(label, lo, hi, target)
      join readings rd on rd.patient_id = b.patient_id and rd.on_day between b.started + t.lo and b.started + t.hi
      order by b.patient_id, t.label, abs((rd.on_day - b.started) - t.target)
    ) x
  )
  -- Fewer than five patients: no count and no figure, even to someone calling this directly.
  select p.timepoint, case when count(*) >= 5 then count(*)::integer end,
    case when count(*) >= 5 then round(avg(p.value), 2) end,
    case when count(*) >= 5 and p.timepoint <> 'Before' then round(avg(p.change), 2) end,
    max(p.unit)
  from points p
  group by p.timepoint
  order by case p.timepoint when 'Before' then 0 when 'About 3 months' then 1 else 2 end;
end;
$$;

-- How many patients have agreed to anonymised research, for the research page.
create function private.research_consent_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when (select private.has_role('doctor')) or (select private.has_role('admin')) then
    (select count(*)::integer from public.patient_profiles p where p.archived_at is null and private.has_research_consent(p.id))
  else 0 end;
$$;

create function public.research_outcomes(_medicine text, _marker text)
returns table (timepoint text, patients integer, average_value numeric, average_change numeric, unit text)
language sql stable security invoker set search_path = ''
as $$ select * from private.research_outcomes(_medicine, _marker); $$;
create function public.research_consent_count()
returns integer language sql stable security invoker set search_path = ''
as $$ select private.research_consent_count(); $$;

-- 5. Environmental data ---------------------------------------------------------------------------------

alter type public.consent_type add value if not exists 'environment';

create function private.has_environment_consent(_patient uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select c.granted from public.consents c
    where c.patient_id = _patient and c.consent_type::text = 'environment'
    order by c.changed_at desc, c.created_at desc limit 1
  ), false);
$$;

-- A postcode area (the outward half, such as SW19) and its centre. Not personal: shared by everyone there.
create table public.environment_areas (
  id uuid primary key default gen_random_uuid(),
  outcode text not null unique check (outcode ~ '^[A-Z]{1,2}[0-9][A-Z0-9]?$'),
  latitude numeric(8, 5) not null check (latitude between -90 and 90),
  longitude numeric(8, 5) not null check (longitude between -180 and 180),
  created_at timestamptz not null default now()
);
comment on table public.environment_areas is 'Postcode areas with patients who agreed to environmental data, and where each is.';

-- One day's environment in an area: air quality, pollen, UV and temperature.
create table public.environment_readings (
  id uuid primary key default gen_random_uuid(),
  area_id uuid not null references public.environment_areas (id) on delete restrict,
  day date not null,
  pm2_5 numeric(7, 2),
  pm10 numeric(7, 2),
  no2 numeric(7, 2),
  ozone numeric(7, 2),
  grass_pollen numeric(8, 2),
  birch_pollen numeric(8, 2),
  uv_max numeric(5, 2),
  temp_max numeric(5, 2),
  temp_min numeric(5, 2),
  created_at timestamptz not null default now(),
  constraint environment_readings_one_day unique (area_id, day)
);
comment on table public.environment_readings is 'Daily averages for a postcode area from Open-Meteo (Copernicus air quality and pollen): micrograms per cubic metre, pollen grains per cubic metre, UV index, degrees Celsius.';

alter table public.environment_areas enable row level security;
alter table public.environment_areas force row level security;
alter table public.environment_readings enable row level security;
alter table public.environment_readings force row level security;
revoke all on table public.environment_areas, public.environment_readings from public, anon, authenticated, service_role;
grant select on public.environment_areas, public.environment_readings to authenticated, service_role;
create policy "The team reads environment areas" on public.environment_areas
  for select to authenticated using (private.my_staff_id() is not null);
create policy "The team reads environment readings" on public.environment_readings
  for select to authenticated using (private.my_staff_id() is not null);

-- Server: the areas that need readings (patients who agree, with a UK postcode), and storing them.
create function private.environment_outcodes()
returns table (outcode text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct upper(split_part(btrim(p.postcode), ' ', 1))
  from public.patient_profiles p
  where p.archived_at is null and p.postcode is not null and private.has_environment_consent(p.id)
    and upper(split_part(btrim(p.postcode), ' ', 1)) ~ '^[A-Z]{1,2}[0-9][A-Z0-9]?$';
$$;

create function private.save_environment_area(_outcode text, _latitude numeric, _longitude numeric)
returns uuid
language sql
security definer
set search_path = ''
as $$
  insert into public.environment_areas (outcode, latitude, longitude) values (upper(_outcode), _latitude, _longitude)
  on conflict (outcode) do update set latitude = excluded.latitude, longitude = excluded.longitude
  returning id;
$$;

create function private.save_environment_reading(_area uuid, _day date, _values jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.environment_readings (area_id, day, pm2_5, pm10, no2, ozone, grass_pollen, birch_pollen, uv_max, temp_max, temp_min)
  values (_area, _day, (_values ->> 'pm2_5')::numeric, (_values ->> 'pm10')::numeric, (_values ->> 'no2')::numeric, (_values ->> 'ozone')::numeric,
    (_values ->> 'grass_pollen')::numeric, (_values ->> 'birch_pollen')::numeric, (_values ->> 'uv_max')::numeric,
    (_values ->> 'temp_max')::numeric, (_values ->> 'temp_min')::numeric)
  on conflict (area_id, day) do update set
    pm2_5 = excluded.pm2_5, pm10 = excluded.pm10, no2 = excluded.no2, ozone = excluded.ozone,
    grass_pollen = excluded.grass_pollen, birch_pollen = excluded.birch_pollen, uv_max = excluded.uv_max,
    temp_max = excluded.temp_max, temp_min = excluded.temp_min;
$$;

-- For the team: a patient's area readings, only while the patient agrees.
create function private.patient_environment(_patient uuid, _days integer)
returns table (day date, pm2_5 numeric, pm10 numeric, no2 numeric, ozone numeric, grass_pollen numeric, birch_pollen numeric, uv_max numeric, temp_max numeric, temp_min numeric, outcode text)
language sql
stable
security definer
set search_path = ''
as $$
  select e.day, e.pm2_5, e.pm10, e.no2, e.ozone, e.grass_pollen, e.birch_pollen, e.uv_max, e.temp_max, e.temp_min, a.outcode
  from public.patient_profiles p
  join public.environment_areas a on a.outcode = upper(split_part(btrim(p.postcode), ' ', 1))
  join public.environment_readings e on e.area_id = a.id
  where p.id = _patient and private.in_scope(_patient) and private.has_environment_consent(_patient)
    and e.day > current_date - least(greatest(coalesce(_days, 14), 1), 400)
  order by e.day desc;
$$;

create function public.environment_outcodes()
returns table (outcode text) language sql stable security invoker set search_path = ''
as $$ select * from private.environment_outcodes(); $$;
create function public.save_environment_area(_outcode text, _latitude numeric, _longitude numeric)
returns uuid language sql security invoker set search_path = ''
as $$ select private.save_environment_area(_outcode, _latitude, _longitude); $$;
create function public.save_environment_reading(_area uuid, _day date, _values jsonb)
returns void language sql security invoker set search_path = ''
as $$ select private.save_environment_reading(_area, _day, _values); $$;
create function public.patient_environment(_patient uuid, _days integer)
returns table (day date, pm2_5 numeric, pm10 numeric, no2 numeric, ozone numeric, grass_pollen numeric, birch_pollen numeric, uv_max numeric, temp_max numeric, temp_min numeric, outcode text)
language sql stable security invoker set search_path = ''
as $$ select * from private.patient_environment(_patient, _days); $$;

-- Grants --------------------------------------------------------------------------------------------------

revoke all on function private.like_term(text), private.is_clinician(), private.log_panel_lookup(text) from public, anon, authenticated;
grant execute on function private.like_term(text), private.is_clinician(), private.log_panel_lookup(text) to authenticated;

revoke all on function
  private.log_ai_use(text, uuid, text), public.log_ai_use(text, uuid, text),
  private.panel_latest_marker(text, numeric, numeric), public.panel_latest_marker(text, numeric, numeric),
  private.panel_on_medicine(text), public.panel_on_medicine(text),
  private.panel_with_diagnosis(text), public.panel_with_diagnosis(text),
  private.has_research_consent(uuid),
  private.research_outcomes(text, text), public.research_outcomes(text, text),
  private.research_consent_count(), public.research_consent_count(),
  private.has_environment_consent(uuid),
  private.environment_outcodes(), public.environment_outcodes(),
  private.save_environment_area(text, numeric, numeric), public.save_environment_area(text, numeric, numeric),
  private.save_environment_reading(uuid, date, jsonb), public.save_environment_reading(uuid, date, jsonb),
  private.patient_environment(uuid, integer), public.patient_environment(uuid, integer)
  from public, anon, authenticated;
grant execute on function
  private.log_ai_use(text, uuid, text), public.log_ai_use(text, uuid, text),
  private.panel_latest_marker(text, numeric, numeric), public.panel_latest_marker(text, numeric, numeric),
  private.panel_on_medicine(text), public.panel_on_medicine(text),
  private.panel_with_diagnosis(text), public.panel_with_diagnosis(text),
  private.research_outcomes(text, text), public.research_outcomes(text, text),
  private.research_consent_count(), public.research_consent_count(),
  private.patient_environment(uuid, integer), public.patient_environment(uuid, integer)
  to authenticated;
grant execute on function
  private.environment_outcodes(), public.environment_outcodes(),
  private.save_environment_area(text, numeric, numeric), public.save_environment_area(text, numeric, numeric),
  private.save_environment_reading(uuid, date, jsonb), public.save_environment_reading(uuid, date, jsonb)
  to service_role;
