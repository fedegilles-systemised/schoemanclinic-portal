-- Signing off and releasing results are two steps (Dr Schoeman, 2 and 3 December 2026): only a doctor
-- releases, and results are normally released after the patient has been seen. Signing off records
-- action or no action and leaves the report hidden from the patient; releasing shows it to them and
-- tells them. Any doctor who can open the record may release what another signed; who released is
-- kept beside who signed. release_report still signs and releases at once when it is given a sign-off,
-- for the rare result that goes out straight away and so nothing breaks between this change and the
-- new screens being deployed.

alter table public.lab_reports add column released_by uuid references public.staff_profiles (id) on delete restrict;
create index lab_reports_released_by_idx on public.lab_reports (released_by);
comment on column public.lab_reports.released_by is 'The doctor who released the report. reviewed_by is who signed it off.';
update public.lab_reports set released_by = reviewed_by where released_at is not null;

-- Locks the report and checks that the caller is a doctor who can open the record.
create function private.report_for_doctor(_report uuid)
returns public.lab_reports
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.lab_reports;
begin
  select * into r from public.lab_reports x where x.id = _report for update;
  if not found or private.my_staff_id() is null or not (select private.has_role('doctor')) or not private.in_scope(r.patient_id) then
    raise exception 'You cannot sign off or release this report.' using errcode = '42501';
  end if;
  if r.released_at is not null then
    raise exception 'This report has already been released.' using errcode = '23505';
  end if;
  return r;
end;
$$;

create function private.sign_report(_report uuid, _outcome text, _action_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.lab_reports := private.report_for_doctor(_report);
  staff uuid := private.my_staff_id();
  orderer uuid;
begin
  if exists (select 1 from public.lab_report_signoffs s where s.report_id = _report) then
    raise exception 'This report has already been signed off.' using errcode = '23505';
  end if;
  if _outcome is null or _outcome not in ('action', 'no_action') then
    raise exception 'Sign the report off: action or no action.' using errcode = '22023';
  end if;
  if _outcome = 'action' and (nullif(btrim(_action_note), '') is null or char_length(btrim(_action_note)) > 2000) then
    raise exception 'Describe the action, in up to 2,000 characters.' using errcode = '22023';
  end if;
  if r.lab_order_id is not null then
    select o.ordered_by into orderer from public.lab_orders o where o.id = r.lab_order_id;
  end if;

  update public.lab_reports set status = 'reviewed', reviewed_by = staff, reviewed_at = now() where id = _report;
  insert into public.lab_report_signoffs (report_id, id, patient_id, outcome, action_note, signed_by, ordered_by)
  values (_report, _report, r.patient_id, _outcome, case when _outcome = 'action' then btrim(_action_note) end, staff, orderer);
end;
$$;
comment on function private.sign_report(uuid, text, text) is 'A doctor in scope signs a report off. The patient does not see it yet.';

create or replace function private.release_report(_report uuid, _comment text default null, _outcome text default null, _action_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.lab_reports := private.report_for_doctor(_report);
  signed boolean := exists (select 1 from public.lab_report_signoffs s where s.report_id = _report);
  patient_user uuid;
begin
  if _comment is not null and char_length(_comment) > 2000 then
    raise exception 'Use 2,000 characters or fewer for the comment.' using errcode = '22023';
  end if;
  if not signed then
    perform private.sign_report(_report, _outcome, _action_note);
  elsif _outcome is not null then
    raise exception 'This report has already been signed off.' using errcode = '23505';
  end if;

  update public.lab_reports
  set status = 'released', released_at = now(), released_by = private.my_staff_id(), patient_comment = nullif(btrim(_comment), '')
  where id = _report;

  if r.lab_order_id is not null then
    update public.lab_orders set status = 'reviewed' where id = r.lab_order_id and status = 'results_in';
  end if;

  select p.user_id into patient_user from public.patient_profiles p where p.id = r.patient_id;
  if patient_user is not null then
    insert into public.notifications (user_id, topic, title, body, link)
    values (patient_user, 'results', 'Your results are ready', 'A doctor has reviewed them and added them to your account.', '/portal/results');
  end if;
end;
$$;
comment on function private.release_report(uuid, text, text, text) is 'A doctor in scope releases a signed report to the patient; given a sign-off, signs and releases at once.';

create function public.sign_report(_report uuid, _outcome text, _action_note text default null)
returns void language sql security invoker set search_path = ''
as $$ select private.sign_report(_report, _outcome, _action_note); $$;

revoke all on function private.report_for_doctor(uuid), private.sign_report(uuid, text, text), public.sign_report(uuid, text, text) from public, anon, authenticated;
grant execute on function private.sign_report(uuid, text, text), public.sign_report(uuid, text, text) to authenticated;

-- A comment on a marker is part of what was signed and then shown. After the sign-off only the doctor
-- who signed may change one; after release nobody may.
create function private.result_comment_gate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.doctor_comment is not distinct from old.doctor_comment or (select auth.uid()) is null then
    return new;
  end if;
  if exists (select 1 from public.lab_reports r where r.id = old.lab_report_id and r.released_at is not null) then
    raise exception 'This report has been released, so its comments are final.' using errcode = '22023';
  end if;
  if exists (select 1 from public.lab_report_signoffs s where s.report_id = old.lab_report_id and s.signed_by is distinct from private.my_staff_id()) then
    raise exception 'This report is signed off. Only the doctor who signed it can change a comment before release.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger results_comment_gate before update on public.results
  for each row execute function private.result_comment_gate();
revoke all on function private.result_comment_gate() from public, anon, authenticated;
