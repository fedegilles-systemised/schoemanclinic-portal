-- A child, or a patient someone looks after, is registered by a guardian who can act for them (clinic,
-- 3 December 2026). The same form, once per patient, kept the same way, and it records who completed it.

alter table public.patient_registrations add column completed_by text check (char_length(completed_by) <= 200);
comment on column public.patient_registrations.completed_by is 'The guardian who completed the form for the patient, as name and relationship. Empty when the patient completed it.';

-- The form for one patient: the signed-in person's own when no patient is named.
drop function public.my_registration();
drop function private.my_registration();
-- Who may fill in a patient's form: the patient, or a guardian who can act when the patient is a child
-- or has no account of their own. An adult with an account completes their own.
create function private.may_complete_registration(_patient uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_act_for(_patient) and exists (
    select 1 from public.patient_profiles p
    where p.id = _patient
      and (private.is_own_patient(p.id) or p.user_id is null or p.date_of_birth > (current_date - interval '18 years')::date)
  );
$$;

create function private.my_registration(_patient uuid default null)
returns table (patient_id uuid, needed boolean, first_name text, last_name text, date_of_birth date, email text, phone text, sex text, gender text, country text, address_line1 text, address_line2 text, city text, postcode text, may_complete boolean, is_own boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id,
    p.registration_required and not exists (select 1 from public.patient_registrations r where r.patient_id = p.id),
    p.first_name, p.last_name, p.date_of_birth, (select u.email from public.profiles u where u.id = p.user_id),
    p.contact_phone, p.sex, p.gender_identity, p.country, p.address_line1, p.address_line2, p.city, p.postcode,
    private.may_complete_registration(p.id), private.is_own_patient(p.id)
  from public.patient_profiles p
  where p.archived_at is null
    and case when _patient is null then p.user_id = (select auth.uid()) else p.id = _patient and private.can_act_for(p.id) end;
$$;
create function public.my_registration(_patient uuid default null)
returns table (patient_id uuid, needed boolean, first_name text, last_name text, date_of_birth date, email text, phone text, sex text, gender text, country text, address_line1 text, address_line2 text, city text, postcode text, may_complete boolean, is_own boolean)
language sql stable security invoker set search_path = '' as $$ select * from private.my_registration(_patient); $$;

-- May the signed-in person add a photo ID to this patient's folder: theirs, or someone they act for,
-- while that patient's form is still to do.
create function private.may_add_identity(_folder text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.patient_profiles p
    where p.id = private.try_uuid(_folder) and p.archived_at is null and p.registration_required
      and private.may_complete_registration(p.id)
      and not exists (select 1 from public.patient_registrations r where r.patient_id = p.id)
  );
$$;

drop policy "Patients upload their own identity document" on storage.objects;
create policy "Patients and guardians who can act upload an identity document" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'identity'
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png)$'
    and private.may_add_identity((storage.foldername(name))[1])
  );

create or replace function private.submit_registration(_d jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.patient_profiles;
  reg uuid;
  who uuid := (select auth.uid());
  path text := btrim(coalesce(_d ->> 'identity_path', ''));
  sex_given text := nullif(btrim(coalesce(_d ->> 'sex', '')), '');
  email_line text;
  answers jsonb;
  address_text text;
  target uuid;
  for_other boolean;
  completed text;
begin
  target := private.try_uuid(_d ->> 'patient_id');
  if target is null then
    select * into p from public.patient_profiles where user_id = who and archived_at is null for update;
  else
    select * into p from public.patient_profiles where id = target and archived_at is null and private.may_complete_registration(id) for update;
  end if;
  if p.id is null and target is null then
    raise exception 'Only a patient can complete this form for themselves.' using errcode = '42501';
  elsif p.id is null then
    raise exception 'Only a patient, or a guardian who can act for them, can complete this form.' using errcode = '42501';
  end if;
  for_other := p.user_id is distinct from who;
  if for_other then
    select left(coalesce(nullif(btrim(u.full_name), ''), u.email), 120) || ', ' || replace(g.relationship::text, '_', ' ')
    into completed
    from public.patient_guardians g join public.profiles u on u.id = g.guardian_user_id
    where g.patient_id = p.id and g.guardian_user_id = who;
  end if;
  if not p.registration_required then
    raise exception 'You do not need to complete this form.' using errcode = '22023';
  end if;
  if exists (select 1 from public.patient_registrations r where r.patient_id = p.id) then
    raise exception 'This form is already complete.' using errcode = '22023';
  end if;
  if coalesce((_d ->> 'agreed')::boolean, false) is not true then
    raise exception 'Confirm your details and agree to continue.' using errcode = '22023';
  end if;
  if sex_given is null or sex_given not in ('F', 'M') then
    raise exception 'Choose your sex at birth.' using errcode = '22023';
  end if;
  if path !~ ('^' || p.id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png)$')
    or not exists (select 1 from storage.objects o where o.bucket_id = 'identity' and o.name = path) then
    raise exception 'Upload a copy of your photo ID.' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(array['next_of_kin_name', 'next_of_kin_relationship', 'next_of_kin_phone', 'gp_name', 'gp_practice', 'occupation', 'main_reason', 'concern_duration', 'already_tried', 'health_goals']) k
    where nullif(btrim(coalesce(_d ->> k, '')), '') is null
  ) then
    raise exception 'Answer every question marked as needed.' using errcode = '22023';
  end if;

  insert into public.patient_registrations (
    patient_id, submitted_by, version, title, address_line1, address_line2, town, postcode, country,
    next_of_kin_name, next_of_kin_relationship, next_of_kin_phone, gp_name, gp_practice, occupation,
    main_reason, concern_duration, already_tried, health_goals, identity_path, news_opt_out, whatsapp_consent, completed_by
  ) values (
    p.id, who, coalesce(nullif(btrim(_d ->> 'version'), ''), 'unversioned'),
    nullif(btrim(coalesce(_d ->> 'title', '')), ''), nullif(btrim(coalesce(_d ->> 'address_line1', '')), ''),
    nullif(btrim(coalesce(_d ->> 'address_line2', '')), ''), nullif(btrim(coalesce(_d ->> 'town', '')), ''),
    nullif(btrim(coalesce(_d ->> 'postcode', '')), ''), nullif(btrim(coalesce(_d ->> 'country', '')), ''),
    btrim(_d ->> 'next_of_kin_name'), btrim(_d ->> 'next_of_kin_relationship'), btrim(_d ->> 'next_of_kin_phone'),
    btrim(_d ->> 'gp_name'), btrim(_d ->> 'gp_practice'), btrim(_d ->> 'occupation'),
    btrim(_d ->> 'main_reason'), btrim(_d ->> 'concern_duration'), btrim(_d ->> 'already_tried'), btrim(_d ->> 'health_goals'),
    path, coalesce((_d ->> 'news_opt_out')::boolean, false), coalesce((_d ->> 'whatsapp_consent')::boolean, false), completed
  ) returning id into reg;

  -- What the record still lacks is filled in from the form; what is already there is never overwritten.
  update public.patient_profiles
  set sex = coalesce(sex, sex_given),
      gender_identity = coalesce(gender_identity, nullif(btrim(coalesce(_d ->> 'gender', '')), '')),
      contact_phone = coalesce(contact_phone, nullif(btrim(coalesce(_d ->> 'phone', '')), '')),
      country = coalesce(country, nullif(btrim(coalesce(_d ->> 'country', '')), '')),
      address_line1 = coalesce(address_line1, nullif(btrim(coalesce(_d ->> 'address_line1', '')), '')),
      address_line2 = coalesce(address_line2, nullif(btrim(coalesce(_d ->> 'address_line2', '')), '')),
      city = coalesce(city, nullif(btrim(coalesce(_d ->> 'town', '')), '')),
      postcode = coalesce(postcode, nullif(btrim(coalesce(_d ->> 'postcode', '')), ''))
  where id = p.id;

  -- WhatsApp: consent turns on WhatsApp for the four kinds of message; no consent leaves it as it was.
  -- A guardian's own notification choices are theirs: only a patient's own consent changes theirs.
  if not for_other and coalesce((_d ->> 'whatsapp_consent')::boolean, false) then
    insert into public.notification_preferences (user_id, topic, channel, enabled)
    select who, t.topic, 'whatsapp', true from unnest(enum_range(null::public.notification_topic)) as t(topic)
    on conflict (user_id, topic, channel) do update set enabled = true;
  end if;

  select u.email into email_line from public.profiles u where u.id = p.user_id;
  address_text := nullif(btrim(concat_ws(', ', nullif(btrim(coalesce(_d ->> 'address_line1', '')), ''), nullif(btrim(coalesce(_d ->> 'address_line2', '')), ''),
    nullif(btrim(coalesce(_d ->> 'town', '')), ''), nullif(btrim(coalesce(_d ->> 'postcode', '')), ''), nullif(btrim(coalesce(_d ->> 'country', '')), ''))), '');
  -- A permanent copy of the form as asked and answered; a question with no answer is left out.
  select coalesce(jsonb_agg(jsonb_build_object('question', q.question, 'answer', q.answer) order by q.ord), '[]'::jsonb) into answers
  from (values
    (0, 'Completed on their behalf by', completed),
    (1, 'Title', nullif(btrim(coalesce(_d ->> 'title', '')), '')),
    (2, 'First name', p.first_name),
    (3, 'Last name', p.last_name),
    (4, 'Date of birth', to_char(p.date_of_birth, 'DD Mon YYYY')),
    (5, 'Email', email_line),
    (6, 'Address', address_text),
    (7, 'Gender', nullif(btrim(coalesce(_d ->> 'gender', '')), '')),
    (8, 'Phone number', nullif(btrim(coalesce(_d ->> 'phone', '')), '')),
    (9, 'Next of kin, name', btrim(_d ->> 'next_of_kin_name')),
    (10, 'Next of kin, relationship to you', btrim(_d ->> 'next_of_kin_relationship')),
    (11, 'Next of kin, telephone', btrim(_d ->> 'next_of_kin_phone')),
    (12, 'GP name', btrim(_d ->> 'gp_name')),
    (13, 'GP practice name and address', btrim(_d ->> 'gp_practice')),
    (14, 'Sex at birth', case sex_given when 'F' then 'Female' else 'Male' end),
    (15, 'Occupation', btrim(_d ->> 'occupation')),
    (16, 'What is the main reason for your visit today?', btrim(_d ->> 'main_reason')),
    (17, 'How long have you had this concern?', btrim(_d ->> 'concern_duration')),
    (18, 'What have you already tried (treatments, diets, supplements, practitioners)?', btrim(_d ->> 'already_tried')),
    (19, 'What are your top three health goals for the next 12 months?', btrim(_d ->> 'health_goals')),
    (20, 'Photo ID (passport or driving licence)', 'Uploaded'),
    (21, case when for_other then 'I confirm these details are accurate and, for the patient, I agree to the Privacy Notice and the Terms of Treatment and Fees'
      else 'I confirm my details are accurate and I agree to the Privacy Notice and the Terms of Treatment and Fees' end, 'Agreed'),
    (22, 'I would prefer not to receive news and insights from the doctors', case when coalesce((_d ->> 'news_opt_out')::boolean, false) then 'Yes' else 'No' end),
    (23, case when for_other then 'I consent to receiving WhatsApp messages about their care' else 'I consent to receiving WhatsApp messages about my care' end, case when coalesce((_d ->> 'whatsapp_consent')::boolean, false) then 'Yes' else 'No' end)
  ) as q(ord, question, answer)
  where q.answer is not null;
  insert into public.form_submissions (patient_id, kind, title, answers, source_id, submitted_by)
  values (p.id, 'registration', 'Registration form', answers, reg, who);
  return reg;
end;
$$;
comment on function private.submit_registration(jsonb) is 'The registration form, once per patient: completed by the patient, or by a guardian who can act for them.';

revoke all on function private.may_complete_registration(uuid), private.my_registration(uuid), public.my_registration(uuid), private.may_add_identity(text) from public, anon, authenticated;
grant execute on function private.my_registration(uuid), public.my_registration(uuid), private.may_add_identity(text) to authenticated;
