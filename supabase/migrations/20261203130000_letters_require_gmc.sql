-- A letter carries the doctor's GMC number and cannot be corrected once signed, so signing needs one
-- (3 December 2026). An admin adds it under Team and settings.

create or replace function private.sign_letter(_letter uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  staff uuid := private.my_staff_id();
  l public.letters;
begin
  select * into l from public.letters where id = _letter for update;
  if not found or staff is null or l.author_id <> staff or not private.in_scope(l.patient_id)
    or not private.has_role('doctor') then
    raise exception 'You cannot sign this letter.' using errcode = '42501';
  end if;
  if l.status = 'signed' then
    raise exception 'This letter is already signed.' using errcode = '23505';
  end if;
  if l.archived_at is not null then
    raise exception 'This draft was archived.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.staff_profiles s where s.id = staff and btrim(coalesce(s.gmc_number, '')) <> ''
  ) then
    raise exception 'Your GMC number is missing. Ask an admin to add it under Team and settings, then sign.' using errcode = '22023';
  end if;
  -- Only a part that is printed counts: the keys of lib/letters/sections.ts, as text.
  if not exists (
    select 1 from jsonb_each(l.content) part
    where part.key in ('summary', 'concerns', 'blood_results', 'explanations', 'test_results', 'treatment_plan',
        'supplements', 'repeat_prescriptions', 'lifestyle', 'next_steps', 'follow_up')
      and jsonb_typeof(part.value) = 'string' and btrim(part.value #>> '{}', E' \t\r\n') <> ''
  ) then
    raise exception 'Write the letter before signing it.' using errcode = '22023';
  end if;
  update public.letters x
  set status = 'signed',
    signed_at = now(),
    signed_by = staff,
    recipient_name = p.first_name || ' ' || p.last_name,
    recipient_address = nullif(concat_ws(E'\n', nullif(btrim(p.address_line1), ''), nullif(btrim(p.address_line2), ''),
      nullif(btrim(p.city), ''), nullif(btrim(p.postcode), ''), nullif(btrim(p.country), '')), ''),
    signer_name = u.full_name,
    signer_job_title = s.job_title,
    signer_gmc_number = s.gmc_number
  from public.patient_profiles p, public.staff_profiles s
  join public.profiles u on u.id = s.user_id
  where x.id = _letter and p.id = x.patient_id and s.id = staff;
end;
$$;
comment on function private.sign_letter(uuid) is 'Signs a draft letter. Its author, who must be a doctor with a GMC number. After this the letter is locked.';
